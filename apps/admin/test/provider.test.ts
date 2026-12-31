import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { supabase } from "../src/provider";
import { Invalid } from "../src/auth";
import { metadata, handle, cookieNames, newDevice } from "../src/server";
import { POST } from "../app/api/auth/route";
import { NextRequest } from "next/server";

const id = randomUUID(),
  factor = randomUUID(),
  email = "actor@example.invalid";
const user = {
  id,
  email,
  app_metadata: { oruvi_admin: true, oruvi_recovery: false },
  factors: [{ id: factor, factor_type: "totp", status: "verified" }],
};
const jwt = (aal: string, exp = Math.floor(Date.now() / 1000) + 3600) =>
  "header." +
  Buffer.from(
    JSON.stringify({
      aal,
      sub: id,
      session_id: randomUUID(),
      exp,
    }),
  ).toString("base64url") +
  ".signature";
const payload = {
  access_token: jwt("aal2"),
  refresh_token: "synthetic",
  expires_in: 3600,
  user,
};
function fixture() {
  const send = vi.fn<typeof fetch>();
  const reply = (data: unknown, status = 200) =>
    send.mockResolvedValueOnce(Response.json(data, { status }));
  return {
    send,
    reply,
    auth: supabase(
      "https://example.invalid",
      "public",
      "sb_secret_synthetic",
      send,
    ),
  };
}
it("CT-002-001/019 GoTrue HTTP adapter enrolls, challenges, refreshes and checks AAL2", async () => {
  const { auth, send, reply } = fixture();
  reply(payload);
  const login = await auth.login(email, "example");
  expect(login.user.factor).toBe(factor);
  reply({
    id: factor,
    totp: { qr_code: "<svg/>", secret: "JBSWY3DPEHPK3PXP" },
  });
  const enrolled = await auth.enroll(login.token);
  expect(enrolled.setupKey).toBe("JBSWY3DPEHPK3PXP");
  expect(enrolled.qr).toContain("data:image/svg+xml;base64");
  reply({ id: randomUUID() });
  reply(payload);
  const token = await auth.verify(login.token, factor, "123456");
  token.expires = 1;
  reply(payload);
  reply(user);
  expect(await auth.current(token)).toMatchObject({ id, email, factor });
  reply({});
  await auth.remove(id, factor);
  reply({});
  await auth.revoke(token, true);
  reply({});
  await auth.revoke(token, false);
  expect(
    send.mock.calls.map((c) =>
      String(c[0]).replace("https://example.invalid/auth/v1/", ""),
    ),
  ).toEqual([
    "token?grant_type=password",
    "factors",
    "factors/" + factor + "/challenge",
    "factors/" + factor + "/verify",
    "token?grant_type=refresh_token",
    "user",
    "admin/users/" + id + "/factors/" + factor,
    "logout?scope=global",
    "logout?scope=local",
  ]);
  expect(send.mock.calls[6][1]).toMatchObject({
    method: "DELETE",
    headers: { apikey: "sb_secret_synthetic" },
  });
});
it("CT-002-002/005/006 never trusts user metadata, a revoked bearer or AAL1", async () => {
  const { auth, reply } = fixture();
  reply({
    ...payload,
    user: { ...user, app_metadata: {}, user_metadata: { oruvi_admin: true } },
  });
  await expect(auth.login(email, "x")).rejects.toThrow(Invalid);
  reply({}, 400);
  await expect(auth.login(email, "x")).rejects.toThrow(Invalid);
  reply({}, 503);
  await expect(auth.login(email, "x")).rejects.toThrow("unavailable");
  reply(payload);
  const { token } = await auth.login(email, "x");
  reply(user);
  await expect(auth.current({ ...token, access: jwt("aal1") })).rejects.toThrow(
    Invalid,
  );
  for (const exp of [
    Math.floor(Date.now() / 1000) - 1,
    Math.floor(Date.now() / 1000) + 3600.5,
  ]) {
    reply(user);
    await expect(
      auth.current({ ...token, access: jwt("aal2", exp) }),
    ).rejects.toThrow(Invalid);
  }
  reply({}, 401);
  await expect(auth.current(token)).rejects.toThrow(Invalid);
  await expect(
    supabase("https://example.invalid", "test", undefined).remove(id, factor),
  ).rejects.toThrow("unavailable");
});
it("REV-001 identifies only pending TOTP enrollments by their operation name", async () => {
  const { auth, send, reply } = fixture();
  reply(payload);
  const { token } = await auth.login(email, "x");
  const id = randomUUID(),
    name = "ORUVI-" + randomUUID();
  reply({
    ...user,
    factors: [
      ...user.factors,
      { id, friendly_name: name, status: "unverified", factor_type: "totp" },
      {
        id: randomUUID(),
        friendly_name: "another",
        status: "unverified",
        factor_type: "phone",
      },
    ],
  });
  expect(await auth.inspect(token)).toMatchObject({
    factor,
    pending: [{ id, name }],
  });
  reply({ id, totp: { qr_code: "<svg/>" } });
  await auth.enroll(token, name);
  expect(JSON.parse(String(send.mock.calls[2][1]?.body))).toMatchObject({
    friendly_name: name,
  });
});
it("CT-002-005/019 rejects expired challenges and failed token renewal", async () => {
  const { auth, send, reply } = fixture();
  reply(payload);
  const { token } = await auth.login(email, "x");
  reply({ id: randomUUID() });
  reply({ code: "mfa_challenge_expired" }, 422);
  await expect(auth.verify(token, factor, "123456")).rejects.toThrow(Invalid);
  reply({}, 400);
  await expect(auth.current({ ...token, expires: 1 })).rejects.toThrow(Invalid);
  expect(send.mock.calls.at(-1)?.[0]).toContain("grant_type=refresh_token");
});
it("CT-002-024 strips untrusted IP, limits agent and uses secure host cookies", async () => {
  vi.stubEnv("ADMIN_TRUST_PROXY", "0");
  vi.stubEnv("ADMIN_ORIGIN", "https://example.invalid");
  const headers = new Headers({
    "user-agent": "Android Chrome synthetic",
    "x-real-ip": "192.0.2.1",
  });
  expect(metadata(headers)).toEqual({
    ip: null,
    device: "Celular",
    browser: "Chrome",
  });
  vi.stubEnv("ADMIN_TRUST_PROXY", "1");
  expect(metadata(headers).ip).toBeNull();
  vi.stubEnv("APP_ENV", "local");
  expect(metadata(headers).ip).toBe("192.0.2.1");
  expect(cookieNames().auth).toBe("__Host-oruvi");
  expect(newDevice()).toMatch(/^[a-f0-9]{48}$/);
  vi.stubEnv("APP_ENV", "");
  expect(
    (await handle({ action: "check" }, headers, undefined, "")).body.step,
  ).toBe("unavailable");
  const request = (origin: string, body: object) =>
    POST(
      new NextRequest("https://example.invalid/api/auth", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  expect(
    (await request("https://other.invalid", { action: "logout" })).status,
  ).toBe(403);
  expect(
    (await request("https://example.invalid", { action: "login" })).status,
  ).toBe(403);
  expect(
    (await request("https://example.invalid", { action: "check" })).status,
  ).toBe(503);
  vi.unstubAllEnvs();
});

it("CT-002-019 enrollment errors are not bad credentials", async () => {
  const { auth, reply } = fixture();
  reply(payload);
  const { token } = await auth.login(email, "x");
  reply({ error_code: "mfa_factor_name_conflict" }, 422);
  await expect(auth.enroll(token, "example")).rejects.toThrow(
    "Auth unavailable",
  );
});
