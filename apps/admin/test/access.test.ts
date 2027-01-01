import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { accessFor, change, project } from "../src/access";
import { NextRequest } from "next/server";
import { POST } from "../app/api/auth/route";
import { handle } from "../src/server";
import { afterEach } from "vitest";

vi.mock("../src/server", () => ({
  cookieNames: () => ({ auth: "auth", device: "device", secure: true }),
  handle: vi.fn(),
  newDevice: () => "synthetic",
}));
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});
const id = randomUUID(),
  org = randomUUID();
const row = {
  id,
  label: "synthetic",
  city: "Canoas",
  organization: org,
  diagnosis: "diagnostic",
  tracking: "pending",
  payment: "paid",
  transferCents: 200,
  contractCents: 600,
  commissionCents: 5,
};
const raw = (profiles: string[]) => ({ fields: row, profiles, editable: true });

it("CT-002-007/009 projects only allowed fields from the matched bindings", () => {
  const sales = project(raw(["sales"]), false);
  expect(sales).toEqual({
    id,
    label: row.label,
    organization: org,
    city: row.city,
    editable: false,
    payment: "paid",
    contractCents: 600,
    commissionCents: 5,
  });
  const support = project(raw(["support"]), false);
  expect(support.diagnosis).toBe("diagnostic");
  expect(support).not.toHaveProperty("tracking");
  expect(support).not.toHaveProperty("transferCents");
  const union = project(raw(["operations", "support"]), true);
  expect(union).toMatchObject({
    tracking: "pending",
    diagnosis: "diagnostic",
    editable: true,
  });
  expect(union).not.toHaveProperty("payment");
  expect(project(raw(["auditor"]), false)).toEqual({ ...row, editable: false });
  expect(project(raw(["finance"]), false)).toHaveProperty("transferCents");
  expect(project(raw(["super_admin"]), true)).toEqual({
    ...row,
    editable: true,
  });
  expect(() => project(raw(["auditor"]), true)).toThrow();
  expect(() =>
    project({ ...raw(["operations"]), editable: false }, true),
  ).toThrow();
});

it("CT-002-010 rejects unknown profiles, unscoped grants and unexpected columns", () => {
  for (const untrusted of [
    raw([]),
    raw(["guest"]),
    { ...raw(["sales"]), fields: { ...row, token: "unsafe" } },
  ]) {
    expect(() => project(untrusted, false)).toThrow();
  }
  const command = {
    kind: "assign",
    link: randomUUID(),
    subject: id,
    profile: "finance",
    organization: org,
    cities: [],
    national: false,
  };
  for (const value of [
    command,
    { ...command, profile: "guest" },
    { ...command, national: true, cities: ["Canoas"] },
    { ...command, organization: null, national: true },
    { ...command, cities: [" "] },
    { ...command, profile: "super_admin", national: true },
  ]) {
    expect(change.safeParse(value).success).toBe(false);
  }
  for (const value of [
    { ...command, cities: ["Canoas", "Porto Alegre"] },
    { ...command, national: true },
    { ...command, profile: "super_admin", organization: null },
  ]) {
    expect(change.safeParse(value).success).toBe(true);
  }
});

it("CT-002-011 isolates read, decision and privileged SQL proofs and fails closed without a mapping", async () => {
  const tx = Object.assign(vi.fn(), { json: vi.fn((x) => x) });
  const gate = accessFor(
    tx as unknown as postgres.TransactionSql,
    Buffer.alloc(32, 1),
  );
  tx.mockResolvedValueOnce([])
    .mockResolvedValueOnce([
      { active: true, epoch: 2, revision: 3, member: true, super_admin: false },
    ])
    .mockResolvedValueOnce([{ proof: raw(["operations"]) }])
    .mockResolvedValueOnce([{ allowed: true }])
    .mockResolvedValueOnce([{ allowed: false }]);
  expect((await gate.status(id)).member).toBe(false);
  expect(await gate.status(id)).toEqual({
    active: true,
    epoch: 2,
    revision: 3,
    member: true,
    superAdmin: false,
  });
  expect((await gate.proof(id, 2, id, "reviewed"))[0].editable).toBe(true);
  expect(await gate.change(id, 2, { kind: "disable", subject: org })).toBe(
    true,
  );
  expect(await gate.decide(id, 2, org, false)).toBe(false);
  expect(tx.mock.calls[2][1]).not.toBe(tx.mock.calls[3][1]);
  expect(tx.mock.calls[2][1]).toBe(tx.mock.calls[4][1]);
});

const origin = "https://oruvi-admin-dev.netlify.app";
it.each([
  { action: "login", email: "admin@example.invalid", password: "synthetic" },
  { action: "verify", code: "123456" },
  { action: "choose", choice: id },
])(
  "TS-002-002 REV-002 · denied $action returns no successful status or new session",
  async (input) => {
    vi.mocked(handle).mockResolvedValueOnce({ body: { step: "denied" } });
    const response = await post(input);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ step: "denied" });
    expect(response.cookies.getAll()).toHaveLength(0);
  },
);
function post(data: object) {
  vi.stubEnv("ADMIN_ORIGIN", origin);
  return POST(
    new NextRequest(origin + "/api/auth", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
}
it("CT-002-012 rejects client claims, mixed updates and unsupported actions before dispatch", async () => {
  for (const extra of [
    "profile",
    "organization",
    "city",
    "owner",
    "assigned",
    "contractCents",
    "user",
    "assist",
  ]) {
    const res = await post({
      action: "track",
      resource: id,
      tracking: "pending",
      [extra]: "forged",
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ step: "denied" });
  }
  for (const data of [
    { action: "track" },
    { action: "proof", tracking: "reviewed" },
    { action: "delete", resource: id },
    { action: "create" },
    { action: "change", change: { kind: "disable", subject: org } },
  ]) {
    expect((await post(data)).status).toBe(403);
  }
  expect(handle).not.toHaveBeenCalled();
});
it.each([
  ["expired", 401],
  ["denied", 403],
  ["unavailable", 503],
] as const)(
  "CT-002-008 distinguishes %s from other failures",
  async (step, status) => {
    vi.mocked(handle).mockResolvedValue({ body: { step } });
    const response = await post({ action: "proof", resource: id });
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ step });
    expect(response.headers.get("cache-control")).toContain("no-store");
  },
);
