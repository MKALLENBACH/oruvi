import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import { runDev } from "./supabase-dev.mjs";
import { withDatabase } from "./supabase-mcp.mjs";

const ref = "abcdefghijklmnopqrst";
const policy = {
  development: ref + ".supabase.co",
  developmentRef: ref,
  staging: "stage.example.invalid",
  production: "prod.example.invalid",
};
const env = {
  APP_ENV: "development",
  SUPABASE_URL: "https://" + policy.development,
  SUPABASE_PROJECT_REF: ref,
};
const migration = { version: "20261228000100" };
const adminMigration = { version: "20261229200017", name: "admin_auth" };
const accessMigration = { version: "20261231155104", name: "role_access" };
const status = {
  ok: 1,
  read_only: "on",
  version: 170012,
  schema_present: true,
  present: true,
};
const emptyStatus = { ...status, schema_present: false, present: false };
const access = { rls: true, anon: false, authenticated: false };
const fixture = [
  { id: "00000000-0000-4000-8000-000000000001", value: "alpha" },
  { id: "00000000-0000-4000-8000-000000000002", value: "beta" },
];

test("CT-001-006 refuses resets and extra arguments before any executor", async (t) => {
  const connect = t.mock.fn();
  for (const APP_ENV of ["development", "staging", "production", "local"]) {
    for (const args of [
      ["reset"],
      ["db", "reset"],
      ["verify", "--linked"],
      ["preview", "--db-url"],
      ["apply"],
    ]) {
      await assert.rejects(
        runDev(args, { ...env, APP_ENV }, policy, connect),
        /Operação inválida/,
      );
    }
  }
  assert.equal(connect.mock.callCount(), 0);
});

test("CT-001-019 rejects ambiguous input or overrides without connecting", async (t) => {
  const connect = t.mock.fn();
  const other = "tsrqponmlkjihgfedcba";
  for (const change of [
    { APP_ENV: undefined },
    { APP_ENV: "staging" },
    { APP_ENV: "production" },
    { APP_ENV: "local" },
    { SUPABASE_URL: undefined },
    { SUPABASE_URL: "https://" + policy.staging },
    { SUPABASE_URL: env.SUPABASE_URL + "?target=sentinel" },
    { SUPABASE_PROJECT_REF: undefined },
    { SUPABASE_PROJECT_REF: other },
    { SUPABASE_ACCESS_TOKEN: "sentinel" },
    { PGHOST: "sentinel" },
    { DATABASE_URL: "sentinel" },
    { CI: "true" },
    { GITHUB_ACTIONS: "true" },
  ]) {
    await assert.rejects(
      runDev(["verify"], { ...env, ...change }, policy, connect),
      (error) => !error.message.includes("sentinel"),
    );
  }
  for (const change of [
    { development: undefined },
    { developmentRef: undefined },
    { developmentRef: other },
    { staging: policy.development },
  ]) {
    await assert.rejects(
      runDev(["preview"], env, { ...policy, ...change }, connect),
    );
  }
  assert.equal(connect.mock.callCount(), 0);
});

function adapter({
  probe = status,
  probeRows = [probe],
  history = [migration, adminMigration, accessMigration],
  grants = access,
  rows = fixture,
} = {}) {
  return (project, inspect) => {
    assert.equal(project, ref);
    const results = [probeRows, [grants], rows];
    return inspect({
      history: async () => history,
      sql: async (query) => {
        assert.match(query, /^select /i);
        return results.shift();
      },
    });
  };
}

test("CT-001-005 preview rejects an orphan schema before the first migration", async () => {
  const probe = { ...status, schema_present: true, present: false };
  await assert.rejects(
    runDev(["preview"], env, policy, adapter({ probe, history: [] })),
    /Divergência entre histórico e esquema/,
  );
});

test("CT-001-005 rejects inconsistent schema, table and migration states", async () => {
  for (const input of [
    { probe: status, history: [] },
    { probe: { ...status, schema_present: false }, history: [] },
    { probe: emptyStatus },
    { probe: { ...status, schema_present: false } },
    { probe: { ...status, present: false } },
    { history: [{ version: "20261228000101" }] },
    { history: [{ ...migration, name: "other" }] },
  ]) {
    for (const action of ["preview", "verify"]) {
      await assert.rejects(
        runDev([action], env, policy, adapter(input)),
        /Divergência/,
      );
    }
  }
});

test("CT-001-005 preview fails closed on incomplete or ambiguous responses", async () => {
  for (const input of [
    { probeRows: [] },
    { probeRows: [status, emptyStatus] },
    { probe: null },
    { probe: { ...status, schema_present: undefined } },
    { probe: { ...status, present: undefined } },
    { probe: { ...emptyStatus, schema_present: null }, history: [] },
    { probe: { ...emptyStatus, present: "false" }, history: [] },
    { history: null },
    { history: [{}] },
  ]) {
    await assert.rejects(
      runDev(["preview"], env, policy, adapter(input)),
      /Conexão de leitura não confirmada|Divergência/,
    );
  }
});

test("CT-001-016 prepares diagnostic and migration preview entirely offline", async () => {
  const empty = adapter({ probe: emptyStatus, history: [] });
  assert.match(await runDev(["diagnose"], env, policy, empty), /17\.12/);
  assert.match(
    await runDev(["preview"], env, policy, empty),
    /20261228000100_create_test_fixture.sql/,
  );
  assert.match(await runDev(["preview"], env, policy, adapter()), /nenhuma/);
  assert.match(
    await runDev(["preview"], env, policy, adapter({ history: [migration] })),
    /20261229200017_admin_auth.sql/,
  );
  await assert.rejects(runDev(["verify"], env, policy, empty), /pendente/);
});

test("CT-001-005 contract checks history, version, access and exact ordered fixture", async () => {
  assert.match(
    await runDev(["verify"], env, policy, adapter()),
    /CT-001-005 OK/,
  );
  for (const input of [
    { probe: { ...status, read_only: "off" } },
    { probe: { ...status, version: 160001 } },
    { history: [] },
    { history: [{ version: "unknown" }] },
    { history: [{ ...migration, name: "other" }] },
    { history: [migration, migration] },
    { grants: { ...access, rls: false } },
    { grants: { ...access, authenticated: true } },
    { grants: { ...access, anon: true } },
    { rows: [] },
    { rows: [...fixture, fixture[0]] },
    { rows: [fixture[1], fixture[0]] },
    { rows: [fixture[0], fixture[0]] },
  ]) {
    await assert.rejects(
      runDev(["verify"], env, policy, adapter(input)),
      /Conexão|Divergência|Versão|Isolamento|carga/,
    );
  }
});

test("service failure is sanitized and never selects another destination", async (t) => {
  const connect = t.mock.fn(async () => {
    throw new Error("sentinel");
  });
  await assert.rejects(runDev(["diagnose"], env, policy, connect), {
    message: "DEV indisponível. Confira a rede, o escopo e o OAuth do MCP.",
  });
  assert.equal(connect.mock.callCount(), 1);
});

// Only the local JSON-RPC transport is simulated. No subprocess or socket.
const endpoint =
  "https://mcp.supabase.com/mcp?project_ref=" +
  ref +
  "&read_only=true&features=database";
function runtime(change, saved = {}) {
  return {
    spawnSync(program, args) {
      assert.equal(program, "codex");
      assert.deepEqual(args, ["mcp", "get", "supabase-oruvi-dev", "--json"]);
      const transport = { type: "streamable_http", url: endpoint, ...saved };
      return {
        status: 0,
        stdout: JSON.stringify({ enabled: true, transport }),
      };
    },
    spawn: () => transport(change),
  };
}

test("CT-001-019 rejects altered MCP configuration before startup", async (t) => {
  for (const override of [
    { url: endpoint.replace(ref, "other") },
    { url: endpoint.replace("read_only=true", "read_only=false") },
    { url: endpoint.replace("database", "account") },
    { http_headers: { Authorization: "sentinel" } },
    { bearer_token_env_var: "sentinel" },
  ]) {
    const cli = runtime({}, override);
    const start = t.mock.method(cli, "spawn");
    await assert.rejects(
      withDatabase(ref, assert.fail, cli),
      /Invalid MCP configuration/,
    );
    assert.equal(start.mock.callCount(), 0);
  }
});

function transport(change = {}) {
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stdin = new PassThrough();
  child.kill = () => child.stdout.end();
  child.stdin.on("data", (chunk) => {
    const { id, method, params } = JSON.parse(chunk.toString());
    if (!id) return;
    let result = {};
    if (method === "thread/start") result = { thread: { id: "test" } };
    if (method === "mcpServerStatus/list")
      result = {
        data: [
          {
            name: "supabase-oruvi-dev",
            httpUrl: endpoint,
            authStatus: "oAuth",
            tools: {
              execute_sql: {},
              list_tables: {},
              list_extensions: {},
              list_migrations: {},
            },
            ...change,
          },
        ],
      };
    if (method === "mcpServer/tool/call") {
      assert.equal(params.server, "supabase-oruvi-dev");
      if (params.tool === "list_migrations")
        result = { structuredContent: { migrations: [] } };
      else {
        assert.equal(params.tool, "execute_sql");
        assert.match(params.arguments.query, /^select /);
        assert.match(params.arguments.query, /to_regnamespace\('oruvi_test'\)/);
        assert.match(
          params.arguments.query,
          /to_regclass\('oruvi_test\.fixture'\)/,
        );
        const block =
          "<untrusted-data-ab12>\n" +
          JSON.stringify([emptyStatus]) +
          "\n</untrusted-data-ab12>";
        result = { content: [{ text: JSON.stringify({ result: block }) }] };
      }
    }
    child.stdout.write(JSON.stringify({ id, result }) + "\n");
  });
  return child;
}
test("CT-001-016/019 checks effective MCP scope before any SQL", async () => {
  const connect = (change) => (project, inspect) =>
    withDatabase(project, inspect, runtime(change));
  assert.match(
    await runDev(["preview"], env, policy, connect()),
    /pendentes 2026/,
  );
  for (const change of [
    { httpUrl: "https://example.invalid" },
    { authStatus: "unsupported" },
    { tools: { apply_migration: {} } },
  ])
    await assert.rejects(
      runDev(["preview"], env, policy, connect(change)),
      /indisponível/,
    );
});
