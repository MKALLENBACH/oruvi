import { X509Certificate } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import postgres from "postgres";
import { adminConfig } from "../src/config";
import { POST } from "../app/api/auth/route";
import { metadata } from "../src/server";

const ref = "abcdefghijklmnopqrst";
const host = "aws-0-sa-east-1.pooler.supabase.com";
const origin = "https://oruvi-admin-dev.netlify.app";
const direct =
  "postgres://runtime:synthetic@db." + ref + ".supabase.co:5432/postgres";
const pooled =
  "postgresql://runtime." +
  ref +
  ":synthetic%40test@" +
  host +
  ":6543/postgres";
const env = {
  APP_ENV: "development",
  NETLIFY: "true",
  SUPABASE_URL: "https://" + ref + ".supabase.co",
  SUPABASE_PROJECT_REF: ref,
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_synthetic",
  ADMIN_DEV_REF: ref,
  ADMIN_DEV_HOST: ref + ".supabase.co",
  ADMIN_ORIGIN: origin,
  ADMIN_TRUST_PROXY: "0",
  ADMIN_PRIVACY_APPROVED: "1",
  ADMIN_STATE_KEY: "b".repeat(64),
  ADMIN_AUTH_SECRET: "sb_secret_synthetic",
  ADMIN_DB_URL: pooled,
  ADMIN_POOLER_HOST: host,
};
const { begin, dispatch } = vi.hoisted(() => ({
  begin: vi.fn(),
  dispatch: vi.fn(async () => ({ body: { step: "totp" }, cookie: "opaque" })),
}));
vi.mock("postgres", () => ({ default: vi.fn(() => ({ begin })) }));
vi.mock("../src/auth", async (original) => ({
  ...(await original<typeof import("../src/auth")>()),
  makeAuth: () => dispatch,
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("keeps local loopback and denies remote targets in local mode", () => {
  const local = {
    ...env,
    APP_ENV: "local",
    NETLIFY: undefined,
    SUPABASE_URL: "http://localhost:54321",
    ADMIN_ORIGIN: "http://127.0.0.1:3000",
    ADMIN_PRIVACY_APPROVED: undefined,
  };
  for (const hostname of ["localhost", "127.0.0.1", "[::1]"]) {
    const ADMIN_DB_URL =
      "postgres://admin_test:synthetic@" + hostname + ":54322/first_db";
    expect(adminConfig({ ...local, ADMIN_DB_URL }).database).toMatchObject({
      port: 54322,
      database: "first_db",
      user: "admin_test",
      ssl: false,
      prepare: false,
      max: 6,
    });
    expect(() =>
      adminConfig({ ...local, ADMIN_DB_URL, NETLIFY: "true" }),
    ).toThrow();
  }
  expect(() => adminConfig(local)).toThrow();
});

it("uses direct DEV with the default or explicit port and full TLS", () => {
  for (const ADMIN_DB_URL of [direct, direct.replace(":5432", "")]) {
    const db = adminConfig({
      ...env,
      ADMIN_DB_URL,
      ADMIN_POOLER_HOST: undefined,
    }).database;
    expect(db).toMatchObject({
      host: "db." + ref + ".supabase.co",
      port: 5432,
      user: "runtime",
      ssl: "verify-full",
      prepare: false,
      max: 1,
    });
  }
});

it("binds the shared transaction endpoint to the independently confirmed host and project", () => {
  expect(adminConfig(env).database).toMatchObject({
    host,
    port: 6543,
    user: "runtime." + ref,
    password: "synthetic@test",
    database: "postgres",
    ssl: { ca: expect.any(String), rejectUnauthorized: true, servername: host },
    prepare: false,
    max: 1,
    idle_timeout: 5,
    connect_timeout: 5,
  });
});

it("pins the dashboard CA only for the pooler and keeps hostname verification", () => {
  const { ssl } = adminConfig(env).database;
  if (!ssl || typeof ssl !== "object" || !("ca" in ssl))
    throw new Error("Missing pooler CA");
  const certificate = new X509Certificate(String(ssl.ca));
  expect(certificate.ca).toBe(true);
  expect(certificate.fingerprint256).toBe(
    "80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA",
  );
  expect(ssl).not.toHaveProperty("checkServerIdentity");
});

it.each([
  ["unknown pooler", { ADMIN_POOLER_HOST: undefined }],
  [
    "unconfirmed instance",
    { ADMIN_POOLER_HOST: host.replace("aws-0", "aws-1") },
  ],
  [
    "different instance",
    {
      ADMIN_POOLER_HOST: host.replace("aws-0", "aws-1"),
      ADMIN_DB_URL: pooled.replace("aws-0", "aws-1"),
    },
  ],
  [
    "spoofed suffix",
    {
      ADMIN_POOLER_HOST: host + ".invalid",
      ADMIN_DB_URL: pooled.replace(host, host + ".invalid"),
    },
  ],
  [
    "foreign region",
    {
      ADMIN_POOLER_HOST: host.replace("sa-east", "us-east"),
      ADMIN_DB_URL: pooled.replace("sa-east", "us-east"),
    },
  ],
  ["foreign project", { ADMIN_DB_URL: pooled.replace(ref, "z".repeat(20)) }],
  ["missing project", { ADMIN_DB_URL: pooled.replace("." + ref, "") }],
  [
    "foreign direct host",
    { ADMIN_DB_URL: direct.replace(ref, "z".repeat(20)) },
  ],
  ["untrusted ref", { ADMIN_DEV_REF: "z".repeat(20) }],
  ["Auth ref", { SUPABASE_PROJECT_REF: "z".repeat(20) }],
  ["direct port", { ADMIN_DB_URL: direct.replace("5432", "6543") }],
  ["session pooler", { ADMIN_DB_URL: pooled.replace("6543", "5432") }],
  ["unspecified pooler port", { ADMIN_DB_URL: pooled.replace(":6543", "") }],
  [
    "alternate database",
    { ADMIN_DB_URL: pooled.replace("6543/postgres", "6543/invalid") },
  ],
  [
    "multiple hosts",
    { ADMIN_DB_URL: pooled.replace(host, "localhost," + host) },
  ],
  ["service user", { ADMIN_DB_URL: pooled.replace("runtime", "postgres") }],
  ["malformed password", { ADMIN_DB_URL: pooled.replace("%40", "%XX") }],
  ["plaintext downgrade", { ADMIN_DB_URL: pooled + "?sslmode=disable" }],
  ["TLS bypass", { NODE_TLS_REJECT_UNAUTHORIZED: "0" }],
  ["production", { APP_ENV: "production" }],
  ["privacy pending", { ADMIN_PRIVACY_APPROVED: undefined }],
  ["IP proxy", { ADMIN_TRUST_PROXY: "1" }],
  ["origin suffix", { ADMIN_ORIGIN: origin + ".invalid" }],
  ["origin path", { ADMIN_ORIGIN: origin + "/" }],
  ["insecure origin", { ADMIN_ORIGIN: origin.replace("https", "http") }],
  ["serverless loopback", { ADMIN_ORIGIN: "http://localhost:3000" }],
  [
    "Lambda loopback",
    {
      NETLIFY: undefined,
      AWS_LAMBDA_FUNCTION_NAME: "synthetic",
      ADMIN_ORIGIN: "http://localhost:3000",
    },
  ],
] as const)(
  "rejects %s before connection without disclosing configuration",
  (_, overrides) => {
    expect(() => adminConfig({ ...env, ...overrides })).toThrow(
      /^(Invalid Admin configuration|SUPABASE_\w+: unauthorized)$/,
    );
  },
);

it("keeps a single warm pool without purge or timers, strips IP and protects cookies and errors", async () => {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const interval = vi.spyOn(globalThis, "setInterval");
  const headers = new Headers({
    origin,
    "content-type": "application/json",
    "x-real-ip": "192.0.2.4",
    "x-forwarded-for": "192.0.2.1",
  });
  expect(metadata(headers).ip).toBeNull();
  const request = () =>
    POST(
      new NextRequest(origin + "/api/auth", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "check" }),
      }),
    );
  vi.stubEnv("ADMIN_DB_URL", "malformed-with-synthetic-secret");
  const unavailable = await request();
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toEqual({ step: "unavailable" });
  expect(postgres).not.toHaveBeenCalled();
  vi.stubEnv("ADMIN_DB_URL", pooled);
  const ok = await request();
  expect(ok.status).toBe(200);
  expect(await ok.json()).toEqual({ step: "totp" });
  expect(ok.cookies.getAll().map((c) => c.name)).toEqual([
    "__Host-oruvi",
    "__Host-oruvi-device",
  ]);
  for (const cookie of ok.cookies.getAll()) {
    expect(cookie).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
    });
    expect(cookie.domain).toBeUndefined();
  }
  await request();
  expect(postgres).toHaveBeenCalledTimes(1);
  expect(postgres).toHaveBeenCalledWith(
    expect.objectContaining({
      max: 1,
      prepare: false,
      ssl: {
        ca: expect.any(String),
        rejectUnauthorized: true,
        servername: host,
      },
    }),
  );
  expect(dispatch).toHaveBeenCalledTimes(2);
  expect(interval).not.toHaveBeenCalled();
  expect(begin).not.toHaveBeenCalled();
  headers.set("origin", "https://foreign.invalid");
  const denied = await request();
  expect(denied.status).toBe(403);
  for (const response of [denied, unavailable, ok]) {
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("netlify-cdn-cache-control")).toBe("no-store");
  }
});
