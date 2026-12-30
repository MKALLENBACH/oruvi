import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import console from "node:console";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { parse } from "yaml";
import { check, lineCoverage, report } from "./ci.mjs";

const source = readFileSync(".github/workflows/pr-checks.yml", "utf8");
const workflow = parse(source);
const { install, checks } = workflow.jobs;
const success = () => ({ ok: true });

function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), "oruvi-ci-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("CT-001-007 triggers on draft updates and independent pushes", () => {
  assert.deepEqual(workflow.on, {
    pull_request: { types: ["opened", "reopened", "synchronize"] },
    push: { branches: ["main"] },
  });
  assert.equal(
    workflow.concurrency["cancel-in-progress"],
    "${{ github.event_name == 'pull_request' }}",
  );
  assert.match(
    workflow.concurrency.group,
    /format\('pr-\{0\}', github.event.pull_request.number\).*format\('push-\{0\}', github.run_id\)/,
  );
  assert.equal(checks.needs, "install");
  assert.equal(checks.strategy["fail-fast"], false);
  assert.deepEqual(checks.strategy.matrix.suite, [
    "docs",
    "quality",
    "tests",
    "rebuild",
  ]);
  const commands = [];
  for (const job of ["install", ...checks.strategy.matrix.suite]) {
    const result = check(job, true, success);
    assert.equal(result.failed, false);
    assert.match(result.rows[0], /pnpm install --frozen-lockfile.*success/);
    commands.push(...result.rows.slice(1).map((row) => row.split("`")[1]));
  }
  assert.deepEqual(commands, [
    "python3 scripts/check_docs.py",
    "pnpm lint",
    "pnpm format:check",
    "pnpm typecheck",
    "pnpm test:workspace",
    "pnpm test:config",
    "pnpm test:supabase",
    "pnpm test:ci",
    "pnpm test:admin",
    "pnpm test:supabase:rebuild",
    "pnpm build:admin",
    "pnpm test:admin:integration",
    "pnpm test:admin:netlify",
  ]);
});

test("CT-001-021 uses exact counters and rejects missing or malformed metrics", (t) => {
  const error = t.mock.method(console, "error", () => {});
  const file = join(temporary(t), "coverage-summary.json");
  const measure = (covered, total) => {
    writeFileSync(
      file,
      JSON.stringify({ total: { lines: { covered, total } } }),
    );
    return lineCoverage(file);
  };
  assert.throws(() => lineCoverage(file));
  assert.throws(() => measure(0, 0));
  assert.throws(() => measure("sentinel", 1));
  assert.throws(() => measure(2, 1));
  assert.equal(measure(79999, 100000).valid, false);
  assert.deepEqual(measure(4, 5), { valid: true, metric: "4/5 (80.00%)" });
  const result = check("tests", true, (command, path) => {
    if (!path) return success();
    if (command === "pnpm test:config") throw new Error("sentinel");
    return { ok: true, coverage: measure(4, 5) };
  });
  assert.equal(result.failed, true);
  assert.match(result.rows[2], /failure.*missing/);
  assert.equal(error.mock.callCount(), 1);
  assert.match(result.rows[3], /success.*80.00%/);
});

test("CT-001-022 a failed installation blocks all dependent work", () => {
  const fail = () => ({ ok: false });
  assert.match(check("install", true, fail).rows[1], /rebuild.*skipped/);
  const run = check("quality", true, fail);
  assert.equal(run.failed, true);
  for (const row of run.rows.slice(1)) assert.match(row, /skipped/);
});

test("CT-001-023 style failure stays red while other checks complete", () => {
  const result = check("quality", true, (command) => ({
    ok: command !== "pnpm lint",
  }));
  assert.equal(result.failed, true);
  assert.match(result.rows[1], /lint.*failure/);
  assert.match(result.rows[2], /format:check.*success/);
  assert.match(result.rows[3], /typecheck.*success/);
});

test("CT-001-024 read-only workflow publishes one metrics file per job", () => {
  assert.deepEqual(workflow.permissions, { contents: "read" });
  assert.deepEqual(Object.keys(workflow.jobs), ["install", "checks"]);
  assert.deepEqual(install.steps, checks.steps);
  assert.doesNotMatch(
    source,
    /secrets|continue-on-error|pull_request_target|deploy|supabase:dev|supabase:preview|supabase:diagnose/i,
  );
  for (const job of [install, checks]) {
    assert.equal(job.permissions, undefined);
    assert.equal(job.if, undefined);
    for (const step of job.steps.filter((step) => step.uses)) {
      assert.match(
        step.uses,
        /^(actions\/(checkout|setup-python|setup-node|upload-artifact)|pnpm\/action-setup)@[0-9a-f]{40}$/,
      );
    }
    assert.equal(job.steps[0].with["persist-credentials"], false);
    const upload = job.steps.at(-1);
    assert.equal(upload.if, "${{ !cancelled() }}");
    assert.equal(upload.with["retention-days"], 30);
    assert.equal(
      upload.with.path,
      "${{ runner.temp }}/checks-${{ env.SUITE }}.md",
    );
  }
  const text = report(
    "docs",
    {
      GITHUB_EVENT_NAME: "pull_request",
      HEAD_SHA: "a".repeat(40),
      GITHUB_SHA: "sentinel",
      OTHER: "sentinel",
    },
    check("docs", true, success),
  );
  assert.doesNotMatch(text, /sentinel/);
  assert.match(text, /pull_request.*a{40}/);
  assert.match(text, /check_docs.py.*success.*\d+\.\d+ s/);
});

test("CT-001-024 setup failure writes safe evidence and returns nonzero", (t) => {
  const dir = temporary(t);
  const summary = join(dir, "summary.md");
  const run = spawnSync(
    process.execPath,
    ["scripts/ci.mjs", "install", "setup-failed"],
    {
      env: {
        ...process.env,
        RUNNER_TEMP: dir,
        GITHUB_STEP_SUMMARY: summary,
        OTHER: "sentinel",
      },
    },
  );
  assert.equal(run.status, 1);
  const content = readFileSync(summary, "utf8");
  assert.equal(content, readFileSync(join(dir, "checks-install.md"), "utf8"));
  assert.match(content, /failure[\s\S]*skipped/);
  assert.doesNotMatch(content, /sentinel/);
});
