import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { localStack } from "./supabase-local.mjs";

const env = {
  APP_ENV: "local",
  SUPABASE_URL: "http://127.0.0.1:54321",
  ORUVI_DISPOSABLE_PROJECT: "oruvi-disposable",
};

test("CT-001-006/019: refuse ambiguous input before any command", () => {
  for (const change of [
    { APP_ENV: "production" },
    { APP_ENV: undefined },
    ...[
      undefined,
      "",
      "https://example.invalid",
      "http://user@127.0.0.1:54321",
      "http://127.0.0.1:54322",
      "http://127.0.0.1:54321?db=remote",
    ].map((SUPABASE_URL) => ({ SUPABASE_URL })),
    { ORUVI_DISPOSABLE_PROJECT: undefined },
    { ORUVI_DISPOSABLE_PROJECT: "other" },
    { DATABASE_URL: "sentinel" },
    { PGHOST: "sentinel" },
    { SUPABASE_PROJECT_REF: "sentinel" },
    { DOCKER_HOST: "sentinel" },
    { DOCKER_CONTEXT: "sentinel" },
    { SUPABASE_CLI_BINARY_OVERRIDE: "sentinel" },
  ]) {
    assert.throws(
      () => localStack(["reset"], { ...env, ...change }, assert.fail),
      /Destino recusado/,
    );
  }
  for (const option of [
    "--linked",
    "--db-url",
    "--project-ref",
    "--local",
    "--workdir",
  ]) {
    assert.throws(
      () => localStack(["reset", option], env, assert.fail),
      /parâmetros extras/,
    );
  }
});

test("CT-001-016: Docker failure stops start before migrations", () => {
  const calls = [];
  assert.throws(
    () =>
      localStack(["start"], env, (program, args) => {
        calls.push([program, args[0]]);
        return { status: 1, stderr: "sentinel" };
      }),
    /inicie o Docker local/,
  );
  assert.deepEqual(calls, [["docker", "info"]]);
  const result = spawnSync(
    process.execPath,
    ["scripts/supabase-local.mjs", "start"],
    {
      env: {
        ...env,
        PATH: "",
        SystemRoot: process.env.SystemRoot,
        TEMP: process.env.TEMP,
      },
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /inicie o Docker local/);
});

const identity =
  'oruvi-disposable true [{"HostIp":"127.0.0.1","HostPort":"54322"}]';

test("verification rejects a missing fixture before injecting invalid SQL", () => {
  const commands = [];
  assert.throws(
    () =>
      localStack(["verify"], env, (program, args) => {
        if (program === "supabase") commands.push(args);
        if (args[0] === "inspect") return { status: 0, stdout: identity };
        return {
          status: 0,
          stdout:
            args[2] === "pg_dump" ? "CREATE TABLE oruvi_test.fixture" : "",
        };
      }),
    /carga divergente/,
  );
  assert.deepEqual(commands, [["db", "reset", "--local"]]);
});

test("CT-001-019: reject an unverified local instance", () => {
  for (const stdout of [
    "",
    identity.replace("oruvi-disposable", "other"),
    identity.replace("true", "false"),
    identity.replace("54322", "54323"),
  ]) {
    const calls = [];
    assert.throws(
      () =>
        localStack(["reset"], env, (program, args) => {
          calls.push([program, args[0]]);
          return { status: 0, stdout };
        }),
      /não confirmada/,
    );
    assert.deepEqual(calls, [
      ["docker", "info"],
      ["docker", "inspect"],
    ]);
  }
});

test("only fixed CLI arguments run in a clean temporary directory", () => {
  for (const action of ["start", "reset", "status", "stop"]) {
    const calls = [];
    let path;
    localStack([action], env, (program, args, cwd) => {
      if (program === "supabase") {
        calls.push(args);
        path = cwd;
        assert.ok(existsSync(join(cwd, "supabase", "seed.sql")));
        assert.ok(!existsSync(join(cwd, ".env")));
      }
      return { status: 0, stdout: args[0] === "inspect" ? identity : "" };
    });
    assert.deepEqual(calls, [
      action === "reset" ? ["db", "reset", "--local"] : [action],
    ]);
    assert.ok(!existsSync(path));
  }
});

test("CT-001-017: report only migration filename and stop on CLI failure", () => {
  const file = "20261228000100_create_test_fixture.sql";
  const commands = [];
  assert.throws(
    () =>
      localStack(["reset"], env, (program, args) => {
        if (program === "docker") return { status: 0, stdout: identity };
        commands.push(args);
        return {
          status: 1,
          stderr: "Applying migration " + file + "... sentinel",
        };
      }),
    { message: "Falha ao aplicar " + file },
  );
  assert.deepEqual(commands, [["db", "reset", "--local"]]);
});
