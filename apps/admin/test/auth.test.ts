import { describe, expect, it, vi } from "vitest";
import {
  absolute,
  empty,
  idle,
  Invalid,
  makeAuth,
  minute,
  type Account,
  type Context,
  type Input,
  type Metadata,
  type Outcome,
  type Provider,
  type Store,
} from "../src/auth";
import { randomUUID } from "node:crypto";

const email = "admin@example.invalid",
  helper = "helper@example.invalid";
const login = { action: "login", email, password: "correct" };
const verify = { action: "verify", code: "123456" };
const check = { action: "check" };
function setup(enrolled = true) {
  let time = Date.UTC(2026, 0, 1),
    factor: string | undefined = enrolled ? randomUUID() : undefined;
  const accounts = new Map<string, Account>();
  const events: { event: Outcome; meta: Metadata; id?: string; at: number }[] =
    [];
  const rights = {
    A: { active: true, member: true, superAdmin: false, epoch: 0, revision: 1 },
    B: { active: true, member: true, superAdmin: true, epoch: 0, revision: 1 },
  };
  const change = vi.fn(async () => true);
  const resources = vi.fn(async () => [
    {
      id: randomUUID(),
      label: "synthetic",
      city: "Canoas",
      organization: randomUUID(),
      editable: true,
    },
  ]);
  const store: Store = {
    async run(key, meta, fn, target) {
      const state = accounts.get(key) ?? empty();
      accounts.set(key, state);
      return fn(
        state,
        (event) => events.push({ event, meta, id: state.id, at: time }),
        {
          status: async (id: string) => rights[id as keyof typeof rights],
          proof: resources,
          change,
          decide: async () => true,
        },
        target?.key ? accounts.get(target.key) : undefined,
      );
    },
  };
  const person = (who: string) => ({
    id: who === email ? "A" : "B",
    email: who,
    factor: who === email ? factor : "assistant",
    assist: who === helper,
  });
  const provider: Provider = {
    async login(who, password) {
      if (![email, helper].includes(who) || password !== "correct")
        throw new Invalid();
      return {
        user: person(who),
        token: { access: who, refresh: "never-log", expires: time + minute },
      };
    },
    async enroll() {
      return {
        factor: randomUUID(),
        qr: "synthetic-qr",
        setupKey: "JBSWY3DPEHPK3PXP",
      };
    },
    async verify(token, id, code) {
      if (code !== "123456" && !(token.access === helper && code === "654321"))
        throw new Invalid();
      if (token.access === email) factor = id;
      return token;
    },
    async current(token) {
      token.expires = time + minute;
      return person(token.access);
    },
    async inspect(token) {
      return person(token.access);
    },
    async remove() {
      factor = undefined;
    },
    async revoke() {},
  };
  const start = () => makeAuth(store, provider, "test-only", () => time);
  let auth = start();
  function client() {
    const ctx: Context = {
      device: randomUUID(),
      meta: { ip: "192.0.2.3", device: "Tablet", browser: "Edge" },
    };
    const call = async (input: Input) => {
      const response = await auth(input, ctx);
      if (response.cookie !== undefined) ctx.cookie = response.cookie;
      return response.body;
    };
    return {
      ctx,
      call,
      async signIn(who = email) {
        await call({ ...login, email: who });
        return call(verify);
      },
    };
  }
  return {
    provider,
    rights,
    resources,
    change,
    client,
    events,
    restart() {
      for (const [key, value] of accounts)
        accounts.set(key, JSON.parse(JSON.stringify(value)));
      auth = start();
    },
    advance: (ms: number) => {
      time += ms;
    },
    state: () => Array.from(accounts.values())[0],
  };
}
describe("server contract", () => {
  it.each([true, false])(
    "TS-002-002 REV-002 denies unlinked login before MFA (enrolled %s)",
    async (enrolled) => {
      const app = setup(enrolled),
        device = app.client();
      app.rights.A.member = false;
      const enroll = vi.spyOn(app.provider, "enroll");
      const revoke = vi.spyOn(app.provider, "revoke");
      expect(await device.call(login)).toEqual({ step: "denied" });
      expect(device.ctx.cookie).toBeUndefined();
      expect(app.state().attempts).toHaveLength(0);
      expect(app.state().sessions).toHaveLength(0);
      expect(app.events.map((e) => e.event)).toEqual(["denied"]);
      expect(enroll).not.toHaveBeenCalled();
      expect(revoke).toHaveBeenCalledWith(expect.anything(), false);
    },
  );
  it.each([true, false])(
    "TS-002-002 REV-002 rejects revoked verification without issuing a session or codes (enrolled %s)",
    async (enrolled) => {
      const app = setup(enrolled),
        device = app.client();
      await device.call(login);
      app.rights.A.member = false;
      expect(await device.call(verify)).toEqual({ step: "denied" });
      expect(device.ctx.cookie).toBe("");
      expect(app.state().sessions).toHaveLength(0);
      expect(app.state().codes).toHaveLength(0);
      expect(app.events.map((e) => e.event)).toEqual(["denied"]);
      app.rights.A.member = true;
      expect((await device.call(verify)).step).toBe("expired");
    },
  );
  it("TS-002-002 REV-002 checks membership after the provider reply and before admitting a device", async () => {
    const app = setup(),
      device = app.client();
    await device.call(login);
    const current = app.provider.current;
    vi.spyOn(app.provider, "current").mockImplementationOnce(async (token) => {
      app.rights.A.member = false;
      return current(token);
    });
    expect(await device.call(verify)).toEqual({ step: "denied" });
    expect(app.state().sessions).toHaveLength(0);
    expect(app.events.map((e) => e.event)).toEqual(["denied"]);
  });
  it("TS-002-002 REV-002 rejects a revoked choice without replacing either existing session", async () => {
    const app = setup(),
      a = app.client(),
      b = app.client(),
      c = app.client();
    await a.signIn();
    await b.signIn();
    const third = await c.signIn();
    app.rights.A.member = false;
    expect(
      await c.call({ action: "choose", choice: third.options![0].choice }),
    ).toEqual({ step: "denied" });
    expect(app.events.map((e) => e.event)).toEqual([
      "success",
      "success",
      "denied",
    ]);
    expect(app.state().attempts).toHaveLength(0);
    expect((await a.call(check)).step).toBe("denied");
    expect((await a.call({ action: "logout" })).step).toBe("signedOut");
    app.rights.A.member = true;
    expect((await b.call(check)).step).toBe("panel");
    expect((await c.call(check)).step).toBe("expired");
  });
  it("CT-002-012 internal dispatch rejects mixed updates before the SQL operation", async () => {
    const app = setup(),
      client = app.client();
    await client.signIn();
    const valid = {
      action: "track",
      resource: randomUUID(),
      tracking: "pending" as const,
    };
    const forged = { ...valid, city: "Porto Alegre" };
    expect((await client.call(forged)).step).toBe("denied");
    expect(app.resources).not.toHaveBeenCalled();
    expect((await client.call(valid)).step).toBe("panel");
    expect(app.resources).toHaveBeenCalledWith(
      "A",
      0,
      valid.resource,
      "pending",
    );
  });
  it("CT-002-009 legacy recovery metadata never authorizes a revoked operator", async () => {
    const app = setup(),
      a = app.client(),
      b = app.client();
    await b.signIn(helper);
    await a.call(login);
    const { ticket } = await a.call({ action: "request" });
    app.rights.B.superAdmin = false;
    for (const action of ["approve", "deny"])
      expect((await b.call({ action, email, ticket })).step).toBe("denied");
    expect((await b.call(check)).assist).toBe(false);
    expect((await a.call({ action: "recover" })).step).toBe("waiting");
  });
  it("CT-002-011 keeps both sessions on grant changes but kills sessions and pending attempts across reactivation", async () => {
    const app = setup(),
      a = app.client(),
      b = app.client(),
      c = app.client();
    await a.signIn();
    await b.signIn();
    await c.call(login);
    app.rights.A.member = false;
    for (const x of [a, b]) expect((await x.call(check)).step).toBe("denied");
    app.rights.A.member = true;
    for (const x of [a, b]) expect((await x.call(check)).step).toBe("panel");
    app.rights.A.epoch++;
    for (const x of [a, b]) expect((await x.call(check)).step).toBe("expired");
    expect((await c.call(verify)).step).toBe("expired");
  });
  it("CT-002-012 requires new TOTP on a permission change", async () => {
    const app = setup(),
      b = app.client();
    await b.signIn(helper);
    const mutation = {
      action: "change",
      change: { kind: "disable" as const, subject: randomUUID() },
    };
    for (const code of [undefined, "000000"])
      expect((await b.call({ ...mutation, code })).step).toBe("denied");
    expect(app.change).not.toHaveBeenCalled();
    expect((await b.call({ ...mutation, code: "654321" })).step).toBe("done");
    expect(app.change).toHaveBeenCalledTimes(1);
  });
  it("REV-001 reconciles lost removal and enrollment responses without deleting unrelated factors", async () => {
    const app = setup(false),
      a = app.client(),
      b = app.client();
    const { codes } = await a.signIn();
    await b.call(login);
    const remove = app.provider.remove;
    const cancel = vi
      .spyOn(app.provider, "remove")
      .mockImplementationOnce(async (...args) => {
        await remove(...args);
        throw new Error("lost reply");
      });
    const enroll = vi
      .spyOn(app.provider, "enroll")
      .mockRejectedValueOnce(new Error("lost QR"));
    const resume = { action: "recover" };
    expect(await b.call({ ...resume, code: codes![0] })).toMatchObject({
      step: "unavailable",
      retryRecovery: true,
    });
    app.restart();
    expect((await b.call(resume)).step).toBe("unavailable");
    expect(cancel).toHaveBeenCalledTimes(1);
    const name = enroll.mock.calls[0][1]!;
    expect(name).toMatch(/^ORUVI-/);
    const inspect = app.provider.inspect;
    const orphan = randomUUID();
    vi.spyOn(app.provider, "inspect").mockImplementationOnce(async (token) => ({
      ...(await inspect(token)),
      pending: [
        { id: orphan, name },
        { id: randomUUID(), name: "unrelated" },
      ],
    }));
    app.restart();
    expect((await b.call(login)).step).toBe("resume");
    expect((await b.call(resume)).step).toBe("enroll");
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenLastCalledWith("A", orphan);
    expect(app.state().codes).toHaveLength(9);
    expect((await b.call(verify)).codes).toHaveLength(10);
  });
  it("REV-001 requires a fresh TOTP after remote verification succeeded but its response was lost", async () => {
    const app = setup(false),
      a = app.client(),
      b = app.client();
    const { codes } = await a.signIn();
    await b.call(login);
    await b.call({ action: "recover", code: codes![0] });
    const confirm = app.provider.verify;
    vi.spyOn(app.provider, "verify").mockImplementationOnce(async (...args) => {
      await confirm(...args);
      throw new Error("lost confirmation");
    });
    expect((await b.call(verify)).step).toBe("unavailable");
    app.restart();
    expect((await b.call(check)).step).toBe("expired");
    expect((await b.call(login)).step).toBe("totp");
    expect((await b.call({ ...verify, code: "000000" })).step).toBe("denied");
    expect((await b.call(verify)).codes).toHaveLength(10);
    expect((await a.call(check)).step).toBe("expired");
  });
  it("REV-001 preserves the deadline across retries and fails closed on unknown factors", async () => {
    const app = setup(false),
      a = app.client(),
      b = app.client();
    const { codes } = await a.signIn();
    const remove = vi.spyOn(app.provider, "remove");
    const inspect = app.provider.inspect;
    const read = vi
      .spyOn(app.provider, "inspect")
      .mockImplementationOnce(async (token) => ({
        ...(await inspect(token)),
        factor: randomUUID(),
      }));
    await b.call(login);
    expect((await b.call({ action: "recover", code: codes![0] })).step).toBe(
      "expired",
    );
    expect(remove).not.toHaveBeenCalled();
    await b.call(login);
    read.mockRejectedValueOnce(new Error("offline"));
    expect((await b.call({ action: "recover", code: codes![1] })).step).toBe(
      "unavailable",
    );
    app.advance(10 * minute - 1);
    expect((await b.call(login)).step).toBe("resume");
    read.mockImplementationOnce(async (token) => {
      app.advance(1);
      return inspect(token);
    });
    expect((await b.call({ action: "recover" })).step).toBe("expired");
    expect(remove).not.toHaveBeenCalled();
    expect((await b.call(login)).step).toBe("recover");
    expect((await b.call({ action: "recover" })).step).toBe("denied");
  });
  it("REV-002 revalidates before using a free slot and preserves the survivor", async () => {
    const app = setup(),
      a = app.client(),
      b = app.client(),
      c = app.client();
    await a.signIn();
    await b.signIn();
    const { options } = await c.signIn();
    await a.call({ action: "logout" });
    const revoke = vi.spyOn(app.provider, "revoke");
    vi.spyOn(app.provider, "current").mockRejectedValueOnce(new Invalid());
    const choose = { action: "choose", choice: options![1].choice };
    expect((await c.call(choose)).step).toBe("denied");
    expect((await c.call(choose)).step).toBe("panel");
    expect(revoke).not.toHaveBeenCalled();
    expect((await b.call(check)).step).toBe("panel");
  });
  it.each(["cancel", "remove", "enroll", "expire", "restart"])(
    "REV-001 preserves unused recovery codes after %s",
    async (interruption) => {
      const app = setup(false);
      const a = app.client(),
        b = app.client();
      const { codes } = await a.signIn();
      await b.call(login);
      const outage = interruption === "remove" || interruption === "enroll";
      if (outage)
        vi.spyOn(app.provider, interruption).mockRejectedValueOnce(
          new Error("offline"),
        );
      const first = await b.call({ action: "recover", code: codes![0] });
      expect(first.step).toBe(outage ? "unavailable" : "enroll");
      const probe = app.client();
      Object.assign(probe.ctx, b.ctx);
      expect((await probe.call(check)).step).toBe("expired");
      if (interruption === "cancel")
        expect((await b.call({ action: "cancel" })).step).toBe("signedOut");
      if (interruption === "expire") {
        app.advance(10 * minute);
        expect((await b.call(verify)).step).toBe("expired");
      }
      if (interruption === "restart") app.restart();
      const next = app.client();
      await next.call(login);
      expect(
        (await next.call({ action: "recover", code: codes![0] })).step,
      ).toBe("denied");
      expect(
        (await next.call({ action: "recover", code: codes![1] })).step,
      ).toBe("enroll");
      expect(app.state().codes).toHaveLength(8);
      expect(app.state().sessions).toHaveLength(1);
      expect((await next.call(verify)).codes).toHaveLength(10);
      expect((await a.call(check)).step).toBe("expired");
      const old = app.client();
      await old.call(login);
      expect(
        (await old.call({ action: "recover", code: codes![2] })).step,
      ).toBe("denied");
    },
  );
  it("REV-001 retains the old session when removal fails and resumes after restart", async () => {
    const app = setup(false),
      a = app.client(),
      b = app.client();
    const { codes } = await a.signIn();
    await b.call(login);
    vi.spyOn(app.provider, "remove").mockRejectedValueOnce(
      new Error("offline"),
    );
    const use = { action: "recover", code: codes![0] };
    expect((await b.call(use)).step).toBe("unavailable");
    app.restart();
    expect((await a.call(check)).step).toBe("panel");
    expect((await b.call(use)).step).toBe("denied");
    expect((await b.call({ action: "recover" })).step).toBe("enroll");
    expect((await b.call(verify)).codes).toHaveLength(10);
  });
  it.each([false, true])(
    "REV-002 recalculates capacity when a selected session has left, full=%s",
    async (full) => {
      const app = setup(),
        a = app.client(),
        b = app.client(),
        c = app.client();
      await a.signIn();
      await b.signIn();
      const choices = (await c.signIn()).options!;
      await a.call({ action: "logout" });
      const d = app.client();
      if (full) await d.signIn();
      const result = await c.call({
        action: "choose",
        choice: choices[0].choice,
      });
      expect(result.step).toBe(full ? "choose" : "panel");
      if (full) {
        expect(result.options).toHaveLength(2);
        expect(result.options!.map((o) => o.choice)).not.toContain(
          choices[0].choice,
        );
        expect(Object.keys(result.options![1]).sort()).toEqual([
          "choice",
          "label",
          "start",
        ]);
        expect((await d.call(check)).step).toBe("panel");
        expect(
          (
            await c.call({
              action: "choose",
              choice: result.options![1].choice,
            })
          ).step,
        ).toBe("panel");
        expect((await d.call(check)).step).toBe("expired");
      }
      expect((await b.call(check)).step).toBe("panel");
      expect((await c.call(check)).step).toBe("panel");
      expect(app.state().sessions).toHaveLength(2);
    },
  );
  it("CT-002-001/003/019 gates enrollment, omission, invalid and expired codes", async () => {
    const app = setup(false);
    const { call } = app.client();
    expect((await call(check)).step).toBe("expired");
    expect(await call(login)).toMatchObject({
      step: "enroll",
      qr: "synthetic-qr",
      setupKey: "JBSWY3DPEHPK3PXP",
      account: login.email,
    });
    expect(JSON.stringify(app.state())).not.toContain("JBSWY3DPEHPK3PXP");
    expect((await call(verify)).codes).toHaveLength(10);
    const second = app.client();
    await second.call(login);
    for (const code of ["", "000000", "999999"]) {
      expect((await second.call({ action: "verify", code })).step).toBe(
        "denied",
      );
      expect(app.state().sessions).toHaveLength(1);
    }
    app.advance(10 * minute);
    expect((await second.call(verify)).step).toBe("expired");
  });
  it("CT-002-002/006 keeps credential failures generic and retries service failures", async () => {
    const app = setup();
    const { call } = app.client();
    const bad = await call({ ...login, email: "unknown@example.invalid" });
    expect(await call({ ...login, password: "x" })).toEqual(bad);
    vi.spyOn(app.provider, "login").mockRejectedValueOnce(
      new Error("never-log"),
    );
    expect((await call(login)).step).toBe("unavailable");
    expect((await call(login)).step).toBe("totp");
    expect((await call({ action: "cancel" })).step).toBe("signedOut");
    expect((await call(check)).step).toBe("expired");
  });
  it("CT-002-004 local and global logout revoke even on provider outage", async () => {
    const app = setup(),
      a = app.client(),
      b = app.client();
    await a.signIn();
    await b.signIn();
    vi.spyOn(app.provider, "revoke").mockRejectedValue(new Error("offline"));
    await a.call({ action: "logout" });
    expect((await a.call(check)).step).toBe("expired");
    expect((await b.call(check)).step).toBe("panel");
    await a.signIn();
    await b.call({ action: "logoutAll" });
    expect((await a.call(check)).step).toBe("expired");
    expect((await b.call(check)).step).toBe("expired");
  });
  it("CT-002-005 invalid renewal closes a protected session", async () => {
    const app = setup(),
      a = app.client();
    await a.signIn();
    vi.spyOn(app.provider, "current").mockRejectedValue(new Invalid());
    expect((await a.call(check)).step).toBe("expired");
    expect(app.state().sessions).toHaveLength(0);
  });
  it.each([-1, 0, 1])(
    "CT-002-020 absolute limit plus %i ms even with activity",
    async (delta) => {
      const app = setup(),
        a = app.client();
      await a.signIn();
      for (let i = 0; i < 35; i++) {
        app.advance(20 * minute);
        expect((await a.call({ action: "touch" })).step).toBe("panel");
      }
      app.advance(absolute - 700 * minute + delta);
      expect((await a.call(check)).step).toBe(delta < 0 ? "panel" : "expired");
    },
  );
  it.each([-1, 0, 1])(
    "CT-002-021 passive checks do not extend idle deadline plus %i ms",
    async (delta) => {
      const app = setup(),
        a = app.client();
      await a.signIn();
      app.advance(10 * minute);
      expect((await a.call(check)).remaining).toBe(20 * minute);
      app.advance(idle - 10 * minute + delta);
      expect((await a.call(check)).step).toBe(delta < 0 ? "panel" : "expired");
    },
  );
  it("CT-002-022 only disclose choices after TOTP, cancel or replace exactly one", async () => {
    const app = setup(),
      a = app.client(),
      b = app.client(),
      c = app.client();
    await a.signIn();
    await b.signIn();
    expect(await c.call(login)).toEqual({ step: "totp" });
    const choices = await c.call(verify);
    expect(choices.options).toHaveLength(2);
    expect(Object.keys(choices.options![0]).sort()).toEqual([
      "choice",
      "label",
      "start",
    ]);
    expect(
      (await c.call({ action: "choose", choice: randomUUID() })).step,
    ).toBe("denied");
    await c.call({ action: "cancel" });
    expect((await a.call(check)).step).toBe("panel");
    expect((await b.call(check)).step).toBe("panel");
    const third = await c.signIn();
    expect(
      (await c.call({ action: "choose", choice: third.options![0].choice }))
        .step,
    ).toBe("panel");
    expect((await a.call(check)).step).toBe("expired");
    expect(app.state().sessions).toHaveLength(2);
  });
  it("CT-002-019 one-time codes, rebind and revoke old set", async () => {
    const app = setup(false);
    const a = app.client(),
      b = app.client();
    const codes = (await a.signIn()).codes!;
    expect(new Set(codes).size).toBe(10);
    expect(app.state().codes).toHaveLength(10);
    expect(JSON.stringify(app.state())).not.toContain(codes[0]);
    expect(await a.call(check)).not.toHaveProperty("codes");
    await b.call(login);
    expect((await b.call({ action: "recover", code: "wrong" })).step).toBe(
      "denied",
    );
    expect((await b.call({ action: "recover", code: codes[0] })).step).toBe(
      "enroll",
    );
    expect((await a.call(check)).step).toBe("expired");
    expect(app.state().sessions).toHaveLength(0);
    const next = await b.call(verify);
    expect(next.codes).toHaveLength(10);
    await a.call(login);
    for (const code of codes.slice(0, 2))
      expect((await a.call({ action: "recover", code })).step).toBe("denied");
  });
  it.each(["approve", "deny"])(
    "CT-002-019 assisted recovery requires a distinct operator and new TOTP: %s",
    async (action) => {
      const app = setup(),
        a = app.client(),
        operator = app.client(),
        regular = app.client();
      await operator.signIn(helper);
      await regular.signIn();
      await a.call(login);
      const { ticket } = await a.call({ action: "request" });
      expect((await a.call({ action: "recover" })).step).toBe("waiting");
      expect((await regular.call({ action, email, ticket })).step).toBe(
        "denied",
      );
      expect((await operator.call({ action, email, ticket: "bad" })).step).toBe(
        "denied",
      );
      expect((await operator.call({ action, email, ticket })).step).toBe(
        "done",
      );
      expect((await operator.call({ action, email, ticket })).step).toBe(
        "denied",
      );
      expect((await a.call({ action: "recover" })).step).toBe(
        action === "approve" ? "enroll" : "denied",
      );
      if (action === "approve") {
        expect((await regular.call(check)).step).toBe("expired");
        expect((await a.call(verify)).step).toBe("codes");
      }
    },
  );
  it("CT-002-023 locks at 5/10/15/20/25, password does not reset, completed MFA resets", async () => {
    const app = setup(),
      a = app.client();
    const wrong = { ...login, password: "wrong" };
    for (const [level, duration] of [1, 5, 15, 60, 60].entries()) {
      for (let j = 0; j < 4; j++) await a.call(wrong);
      expect(app.state().failures).toBe(level * 5 + 4);
      expect((await a.call(login)).step).toBe("totp");
      expect((await a.call({ ...verify, code: "000000" })).step).toBe("denied");
      expect(app.state().failures).toBe((level + 1) * 5);
      app.advance(duration * minute - 1);
      expect((await a.call(login)).step).toBe("denied");
      app.advance(1);
      expect((await a.call(login)).step).toBe("totp");
      app.advance(1);
      expect((await a.call(login)).step).toBe("totp");
    }
    await a.call(verify);
    expect(app.state().failures).toBe(0);
    expect(app.state().blockedUntil).toBe(0);
  });
  it.each([-1, 0, 1])(
    "CT-002-023 resets at 24h without failures plus %i ms",
    async (delta) => {
      const app = setup(),
        a = app.client();
      for (let i = 0; i < 5; i++) await a.call({ ...login, password: "bad" });
      app.advance(24 * 60 * minute + delta);
      await a.call({ ...login, password: "bad" });
      expect(app.state().failures).toBe(delta < 0 ? 6 : 1);
    },
  );
  it("CT-002-024 audit includes minimum context without credentials, factors or codes", async () => {
    const app = setup(false),
      a = app.client();
    const { codes } = await a.signIn();
    await a.call({ action: "logout" });
    for (let i = 0; i < 5; i++) await a.call({ ...login, password: "wrong" });
    const log = JSON.stringify(app.events);
    for (const s of [
      "never-log",
      "synthetic-qr",
      "correct",
      "wrong",
      "123456",
      ...codes!,
    ])
      expect(log).not.toContain(s);
    expect(app.events.map((e) => e.event)).toEqual(
      expect.arrayContaining(["success", "failure", "logout", "blocked"]),
    );
    expect(app.events[0]).toMatchObject({ meta: a.ctx.meta, id: "A" });
  });
});

it("CT-002-019 restarts interrupted setup without name collisions or stale verification", async () => {
  const app = setup(false);
  const names = new Set([""]);
  const remove = vi.spyOn(app.provider, "remove");
  vi.spyOn(app.provider, "enroll").mockImplementation(async (_, name = "") => {
    if (names.has(name)) throw new Invalid();
    names.add(name);
    return { factor: randomUUID(), qr: "synthetic" };
  });
  const old = app.client(),
    next = app.client();
  expect((await old.call(login)).step).toBe("enroll");
  expect((await next.call(login)).step).toBe("enroll");
  expect((await old.call(verify)).step).toBe("expired");
  await next.call({ action: "cancel" });
  expect((await next.call(login)).step).toBe("enroll");
  expect((await next.call(verify)).codes).toHaveLength(10);
  expect(names.size).toBe(4);
  expect(remove).not.toHaveBeenCalled();
  expect(app.events.some((x) => x.event === "failure")).toBe(false);
});
