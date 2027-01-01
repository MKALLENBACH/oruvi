import postgres from "postgres";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { empty, type Store, type Account, type Outcome } from "./auth.ts";
import { accessFor } from "./access.ts";

export function database(sql: postgres.Sql, key: Buffer): Store {
  if (key.length !== 32) throw new Error("Invalid encryption key");
  return {
    async run(account, meta, fn, related) {
      return await sql.begin(async (tx) => {
        await tx`set local role oruvi_admin_auth`;
        await tx`insert into admin_auth.accounts (account_key) values (${account}) on conflict do nothing`;
        // Lock both sides of a recovery or deactivation in a stable order.
        const rows =
          await tx`select account_key,sealed_state from admin_auth.accounts
          where account_key=${account} or account_key=${related?.key ?? null}
             or subject_id=${related?.subject ?? null}
          order by account_key for update`;
        function open(row: postgres.Row) {
          const account = row.account_key as string;
          let state: Account = empty();
          if (row.sealed_state) {
            const bytes = Buffer.from(row.sealed_state, "base64");
            const decipher = createDecipheriv(
              "aes-256-gcm",
              key,
              bytes.subarray(0, 12),
            );
            decipher.setAAD(Buffer.from(account));
            decipher.setAuthTag(bytes.subarray(12, 28));
            state = JSON.parse(
              Buffer.concat([
                decipher.update(bytes.subarray(28)),
                decipher.final(),
              ]).toString(),
            );
          }
          return state;
        }
        const state = open(rows.find((r) => r.account_key === account)!);
        const other = rows.find((r) => r.account_key !== account);
        const target = other ? open(other) : undefined;
        const before = JSON.stringify(target);
        const events: { event: Outcome; subject?: string }[] = [];
        const result = await fn(
          state,
          (event, subject) => events.push({ event, subject }),
          accessFor(tx, key),
          target,
        );
        async function save(account: string, state: Account) {
          const nonce = randomBytes(12);
          const cipher = createCipheriv("aes-256-gcm", key, nonce);
          cipher.setAAD(Buffer.from(account));
          const data = Buffer.concat([
            cipher.update(JSON.stringify(state)),
            cipher.final(),
          ]);
          const sealed = Buffer.concat([
            nonce,
            cipher.getAuthTag(),
            data,
          ]).toString("base64");
          await tx`update admin_auth.accounts set subject_id=${state.id ?? null},sealed_state=${sealed},touched_at=clock_timestamp() where account_key=${account}`;
        }
        await save(account, state);
        if (other && target && JSON.stringify(target) !== before)
          await save(other.account_key, target);
        for (const { event, subject } of events) {
          await tx`insert into admin_auth.audit (account_id,outcome,ip,device,browser) values
 (${subject ?? state.id ?? null},${event},${meta.ip},${meta.device},${meta.browser})`;
        }
        return result;
      });
    },
  };
}
