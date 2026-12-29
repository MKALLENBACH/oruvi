import assert from "node:assert/strict";
import postgres from "postgres";
import { randomUUID } from "node:crypto";
import { database } from "../src/store.ts";
import {
  makeAuth,
  Invalid,
  type Provider,
  type Context,
  type Input,
} from "../src/auth.ts";

const url = process.env.ADMIN_DB_URL!;
assert.equal(new URL(url).hostname, "127.0.0.1");
assert.equal(new URL(url).username, "admin_test");
const sql = postgres(url, { max: 8, prepare: false });
const key = process.env.ADMIN_STATE_KEY!;
const user = {
  id: randomUUID(),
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
try {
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
  const a = client(),
    b = client();
  await a(login);
  await b(login);
  const used = await Promise.all(
    [a, b].map((call) => call({ action: "recover", code: codes![0] })),
  );
  assert.equal(used.filter((r) => r.step === "enroll").length, 1);
  console.log("CT-002-019 OK, only one concurrent recovery succeeded");
  await Promise.all(
    Array.from({ length: 5 }, () => client()({ ...login, password: "bad" })),
  );
  assert.equal((await client()(login)).step, "denied");
  console.log("CT-002-023 OK, no missed increments");
} finally {
  await sql.end();
}
