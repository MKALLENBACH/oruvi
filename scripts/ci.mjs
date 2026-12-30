import { spawnSync } from "node:child_process";
import console from "node:console";
import { appendFileSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import process from "node:process";

const install = "pnpm install --frozen-lockfile";
const jobs = {
  install: [],
  docs: ["python3 scripts/check_docs.py"],
  quality: ["pnpm lint", "pnpm format:check", "pnpm typecheck"],
  tests: [
    "pnpm test:workspace",
    "pnpm test:config",
    "pnpm test:supabase",
    "pnpm test:ci",
    "pnpm test:admin",
  ],
  rebuild: [
    "pnpm test:supabase:rebuild",
    "pnpm build:admin",
    "pnpm test:admin:integration",
    "pnpm test:admin:netlify",
  ],
};
const coverageDirs = {
  "pnpm test:config": "packages/config/coverage",
  "pnpm test:supabase": "coverage/supabase",
  "pnpm test:ci": "coverage/ci",
  "pnpm test:admin": "apps/admin/coverage",
};

export function lineCoverage(file) {
  const { covered, total } = JSON.parse(readFileSync(file, "utf8")).total.lines;
  if (
    !Number.isSafeInteger(covered) ||
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    covered < 0 ||
    covered > total
  )
    throw new Error("Invalid coverage counters");
  return {
    valid: covered * 100 >= total * 80,
    metric: `${covered}/${total} (${((100 * covered) / total).toFixed(2)}%)`,
  };
}

function execute(command, file) {
  if (file) rmSync(file, { force: true });
  const [program, ...args] = command.split(" ");
  console.log(`> ${command}`);
  const result = spawnSync(program, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  const coverage = file ? lineCoverage(file) : null;
  return { ok: result.status === 0 && (coverage?.valid ?? true), coverage };
}

export function check(job, prepared, run = execute) {
  if (!Object.hasOwn(jobs, job)) throw new Error("Unknown job");
  const rows = [];
  let failed = !prepared;
  let enabled = prepared;
  for (const command of [install, ...jobs[job]]) {
    const started = performance.now();
    const dir = coverageDirs[command];
    let status = "skipped";
    let metric = dir ? "missing" : "—";
    if (enabled) {
      try {
        const { ok, coverage } = run(
          command,
          dir && join(dir, "coverage-summary.json"),
        );
        if (coverage) metric = coverage.metric;
        status = ok ? "success" : "failure";
      } catch {
        console.error(`Failed to run or verify ${command}`);
        status = "failure";
      }
      if (status === "failure") {
        failed = true;
        if (command === install) enabled = false;
      }
    }
    const seconds = ((performance.now() - started) / 1000).toFixed(2);
    rows.push(`| \`${command}\` | ${status} | ${seconds} s | ${metric} |`);
  }
  if (job === "install" && failed) {
    rows.push("| docs, quality, tests, rebuild | skipped | — | — |");
  }
  return { failed, rows };
}

export function report(job, env, result) {
  const sha = (value) => (/^[a-f0-9]{40}$/.test(value) ? value : "local");
  const event = ["push", "pull_request"].includes(env.GITHUB_EVENT_NAME)
    ? env.GITHUB_EVENT_NAME
    : "local";
  return [
    `### ${job} · ${result.failed ? "failure" : "success"}`,
    `${event} · HEAD ${sha(env.HEAD_SHA)} · checkout ${sha(env.GITHUB_SHA)}`,
    "",
    "| Command | Result | Duration | Lines |",
    "| --- | --- | --- | --- |",
    ...result.rows,
    "",
  ].join("\n");
}

if (import.meta.main) {
  const job = process.argv[2];
  const env = process.env;
  const result = check(job, process.argv[3] !== "setup-failed");
  const summary = report(job, env, result);
  console.log(summary);
  if (env.GITHUB_STEP_SUMMARY) {
    appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
    writeFileSync(join(env.RUNNER_TEMP, `checks-${job}.md`), summary, {
      flag: "wx",
    });
  }
  if (result.failed) process.exitCode = 1;
}
