import { createHash, createHmac } from "node:crypto";
import type postgres from "postgres";
import { z } from "zod";

export const profiles = [
  "super_admin",
  "administrator",
  "sales",
  "finance",
  "operations",
  "support",
  "auditor",
] as const;
const subject = z.uuid();
const link = z.uuid();
export const tracking = z.enum(["pending", "reviewed"]);
const assignment = z
  .strictObject({
    kind: z.literal("assign"),
    subject,
    link,
    profile: z.enum(profiles),
    organization: z.uuid().nullable(),
    national: z.boolean(),
    cities: z.array(z.string().trim().min(1).max(80)).max(128),
  })
  .refine((value) =>
    value.profile === "super_admin"
      ? value.organization === null && !value.national && !value.cities.length
      : value.organization !== null &&
        value.national === (value.cities.length === 0),
  );
export const change = z.union([
  assignment,
  z.strictObject({ kind: z.enum(["remove", "suspend"]), subject, link }),
  z.strictObject({ kind: z.enum(["enable", "disable"]), subject }),
]);
export type Change = z.infer<typeof change>;
export const accessInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("proof"), resource: z.uuid().optional() }),
  z.strictObject({ action: z.literal("track"), resource: z.uuid(), tracking }),
  z.strictObject({
    action: z.literal("change"),
    change,
    code: z.string().regex(/^\d{6}$/),
  }),
]);
const fields = z.strictObject({
  id: z.uuid(),
  label: z.string(),
  city: z.string(),
  organization: z.uuid(),
  tracking: tracking.optional(),
  diagnosis: z.string().optional(),
  contractCents: z.number().int().optional(),
  payment: z.string().optional(),
  commissionCents: z.number().int().optional(),
  transferCents: z.number().int().optional(),
});
export type Resource = z.infer<typeof fields> & { editable: boolean };
const projection = z.strictObject({
  fields,
  profiles: z.array(z.enum(profiles)).min(1),
  editable: z.boolean(),
});
export type Status = {
  revision: number;
  active: boolean;
  member: boolean;
  superAdmin: boolean;
  epoch: number;
};
export interface Access {
  status(id: string, admission?: boolean): Promise<Status>;
  proof(
    id: string,
    epoch: number,
    selected?: string,
    value?: string,
  ): Promise<Resource[]>;
  change(id: string, epoch: number, command: Change): Promise<boolean>;
  decide(
    id: string,
    epoch: number,
    target: string,
    approved: boolean,
  ): Promise<boolean>;
}

// Only row-matched profiles returned by the restricted projection participate.
// Never serialize authority, profile names or unrecognized columns to clients.
export function project(raw: unknown, writing: boolean): Resource {
  const { fields: f, profiles: matched, editable } = projection.parse(raw);
  const has = (...roles: (typeof profiles)[number][]) =>
    matched.some((role) => roles.includes(role));
  const full = has("super_admin", "auditor");
  const financial = full || has("finance");
  const writable =
    editable && has("super_admin", "administrator", "operations");
  if (writing && !writable) throw new Error("Inconsistent projection");
  return {
    id: f.id,
    label: f.label,
    organization: f.organization,
    city: f.city,
    editable: writable,
    ...(full || has("administrator", "operations")
      ? { tracking: f.tracking }
      : {}),
    ...(full || has("support") ? { diagnosis: f.diagnosis } : {}),
    ...(financial || has("sales")
      ? {
          contractCents: f.contractCents,
          payment: f.payment,
          commissionCents: f.commissionCents,
        }
      : {}),
    ...(financial ? { transferCents: f.transferCents } : {}),
  };
}

// Domain-separated capabilities never leave the trusted server / SQL calls.
function capability(key: Buffer, id: string, purpose: "read" | "change") {
  return createHmac("sha256", key)
    .update("access-v1:" + purpose + ":" + id.toLowerCase())
    .digest("hex");
}
export function provisioningHashes(key: Buffer, id: string) {
  const digest = (purpose: "read" | "change") =>
    createHash("sha256")
      .update(capability(key, id, purpose))
      .digest();
  return { read: digest("read"), change: digest("change") };
}
export function accessFor(tx: postgres.TransactionSql, key: Buffer): Access {
  const read = (id: string) => capability(key, id, "read");
  return {
    async status(id, admission = false) {
      const [row] =
        await tx`select * from admin_access.status(${id},${read(id)},${admission})`;
      if (!row)
        return {
          active: true,
          epoch: 0,
          revision: 0,
          member: false,
          superAdmin: false,
        };
      return {
        active: row.active,
        epoch: row.epoch,
        revision: row.revision,
        member: row.member,
        superAdmin: row.super_admin,
      };
    },
    async proof(id, epoch, selected, value) {
      const rows =
        await tx`select proof from admin_access.proof(${read(id)},${epoch},${selected ?? null},${value ?? null})`;
      return rows.map((row) => project(row.proof, value !== undefined));
    },
    async change(id, epoch, command) {
      const hashes = provisioningHashes(key, command.subject);
      const [row] =
        await tx`select admin_access.change_membership(${capability(key, id, "change")},${epoch},${tx.json(command)},${hashes.read},${hashes.change}) as allowed`;
      return row.allowed === true;
    },
    async decide(id, epoch, target, approved) {
      const [row] =
        await tx`select admin_access.decide(${read(id)},${epoch},${target},${approved}) as allowed`;
      return row.allowed === true;
    },
  };
}
