import assert from "node:assert/strict";
import postgres from "postgres";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { database } from "../src/store.ts";
import {
  makeAuth,
  Invalid,
  type Provider,
  type Store,
  type Context,
  type Input,
} from "../src/auth.ts";

const url = process.env.ADMIN_DB_URL!;
assert.equal(new URL(url).hostname, "127.0.0.1");
assert.equal(new URL(url).username, "admin_test");
const sql = postgres(url, { max: 8, prepare: false });
const key = process.env.ADMIN_STATE_KEY!;
const user = {
  id: "00000000-0000-4000-8000-000000000011",
  email: "atomic@example.invalid",
  assist: false,
  factor: undefined as string | undefined,
};
const token = {
  access: "synthetic",
  refresh: "synthetic",
  expires: Date.now() + 3600000,
};
const provider: Provider = {
  async login(_, password) {
    if (password !== "valid") throw new Invalid();
    return { user, token };
  },
  async current() {
    return user;
  },
  async inspect() {
    return user;
  },
  async enroll() {
    return { factor: randomUUID(), qr: "synthetic" };
  },
  async verify(_, factor) {
    user.factor = factor;
    return token;
  },
  async remove() {
    user.factor = undefined;
  },
  async revoke() {},
};
const store = database(sql, Buffer.from(key, "hex"));
const dispatch = makeAuth(store, provider, key);
function client() {
  const ctx: Context = {
    device: randomUUID(),
    meta: { ip: "192.0.2.1", device: "Tablet", browser: "Chrome" },
  };
  return async (input: Input) => {
    const result = await dispatch(input, ctx);
    if (result.cookie !== undefined) ctx.cookie = result.cookie;
    return result.body;
  };
}
const login = { action: "login", email: user.email, password: "valid" },
  verify = { action: "verify", code: "123456" };
async function resumeInNewProcess() {
  const { id, ctx } = JSON.parse(readFileSync(0, "utf8"));
  user.id = id;
  const result = await dispatch({ action: "recover" }, ctx);
  assert.equal(result.body.step, "enroll");
  ctx.cookie = result.cookie;
  const confirmed = await dispatch(verify, ctx);
  assert.equal(confirmed.body.codes?.length, 10);
}
async function isolation() {
  const single = postgres(url, { max: 1, prepare: false });
  const storage = database(single, Buffer.from(key, "hex"));
  const account = "a".repeat(64);
  const meta = { ip: null, device: "Tablet", browser: "Chrome" };
  async function checkRole() {
    const [row] = await single`select current_user = session_user as restored,
      has_schema_privilege(current_user,'admin_auth','usage') as privileged`;
    assert.equal(row.restored, true);
    assert.equal(row.privileged, false);
  }
  try {
    await checkRole();
    await storage.run(account, meta, async (state) => {
      state.failures = 2;
      return { body: { step: "denied" } };
    });
    await checkRole();
    await assert.rejects(
      storage.run(account, meta, async (state) => {
        state.failures = 3;
        throw new Error("abort transaction");
      }),
      /abort transaction/,
    );
    await checkRole();
    await storage.run(account, meta, async (state) => {
      assert.equal(state.failures, 2);
      return { body: { step: "denied" } };
    });
    console.log(
      "PostgreSQL OK, SET LOCAL role isolated after commit and rollback",
    );
  } finally {
    await single.end();
  }
}
async function contracts() {
  await isolation();
  const first = client();
  assert.equal((await first(login)).step, "enroll");
  const { codes } = await first(verify);
  assert.equal(new Set(codes).size, 10);
  const devices = [client(), client(), client(), client()];
  for (const call of devices) assert.equal((await call(login)).step, "totp");
  const results = await Promise.all(devices.map((call) => call(verify)));
  assert.equal(results.filter((r) => r.step === "panel").length, 1);
  const requests = results.flatMap((result, i) =>
    result.step === "choose"
      ? [devices[i]({ action: "choose", choice: result.options![0].choice })]
      : [],
  );
  assert.equal(
    (await Promise.all(requests)).filter((r) => r.step === "panel").length,
    1,
  );
  const accesses = await Promise.all(
    [first, ...devices].map((call) => call({ action: "check" })),
  );
  assert.equal(accesses.filter((r) => r.step === "panel").length, 2);
  console.log(
    "CT-002-022 OK, concurrent replacement leaves two active devices",
  );
  const active = accesses.findIndex((r) => r.step === "panel");
  await [first, ...devices][active]({ action: "logoutAll" });
  const [leaving, survivor, c, d] = [client(), client(), client(), client()];
  const choices: string[] = [];
  for (const device of [leaving, survivor, c, d]) {
    await device(login);
    const result = await device(verify);
    if (result.step === "choose") choices.push(result.options![0].choice);
  }
  assert.equal(choices.length, 2);
  assert.equal(choices[0], choices[1]);
  await leaving({ action: "logout" });
  const race = await Promise.all(
    [c, d].map((call) => call({ action: "choose", choice: choices[0] })),
  );
  assert.deepEqual(race.map((r) => r.step).sort(), ["choose", "panel"]);
  assert.equal((await survivor({ action: "check" })).step, "panel");
  assert.equal(race.find((r) => r.step === "choose")!.options!.length, 2);
  console.log(
    "REV-002 OK, one vacancy, one admission, refreshed choices and survivor preserved",
  );
  const a = client(),
    b = client();
  await a(login);
  await b(login);
  const used = await Promise.all(
    [a, b].map((call) => call({ action: "recover", code: codes![0] })),
  );
  assert.equal(used.filter((r) => r.step === "enroll").length, 1);
  console.log("CT-002-019 OK, only one concurrent recovery succeeded");
  const winner = used[0].step === "enroll" ? a : b;
  await winner({ action: "cancel" });
  // Fail the second transaction after Auth enrollment but before local commit.
  const broken: Store = {
    run(account, meta, fn) {
      return store.run(account, meta, async (state, audit, access) => {
        const result = await fn(state, audit, access);
        if (result.body.step === "enroll")
          throw new Error("simulated interruption");
        return result;
      });
    },
  };
  const ctx: Context = {
    device: randomUUID(),
    meta: { ip: null, device: "Tablet", browser: "Chrome" },
  };
  const pending = await dispatch(login, ctx);
  ctx.cookie = pending.cookie;
  const recovery = { action: "recover", code: codes![1] };
  await assert.rejects(
    makeAuth(broken, provider, key)(recovery, ctx),
    /simulated interruption/,
  );
  const replay = client();
  await replay(login);
  assert.equal((await replay(recovery)).step, "denied");
  const restarted = spawnSync(
    process.execPath,
    ["--experimental-strip-types", process.argv[1], "resume"],
    { input: JSON.stringify({ id: user.id, ctx }), timeout: 60000 },
  );
  assert.equal(restarted.status, 0, "Recovery failed in a fresh process");
  console.log(
    "REV-001 OK, committed consumption survived rollback and recovery resumed in a new Node process",
  );
  await Promise.all(
    Array.from({ length: 5 }, () => client()({ ...login, password: "bad" })),
  );
  assert.equal((await client()(login)).step, "denied");
  console.log("CT-002-023 OK, no missed increments");
}
try {
  if (process.argv[2] === "resume") await resumeInNewProcess();
  else await contracts();
} finally {
  await sql.end();
}
