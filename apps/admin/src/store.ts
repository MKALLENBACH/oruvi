import postgres from "postgres";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { empty, type Store, type Account, type Outcome } from "./auth.ts";

export function database(sql: postgres.Sql, key: Buffer): Store {
  if (key.length !== 32) throw new Error("Invalid encryption key");
  return {
    async run(account, meta, fn) {
      return await sql.begin(async (tx) => {
        await tx`set local role oruvi_admin_auth`;
        await tx`insert into admin_auth.accounts (account_key) values (${account}) on conflict do nothing`;
        const [row] =
          await tx`select sealed_state from admin_auth.accounts where account_key=${account} for update`;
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
        const events: Outcome[] = [];
        const result = await fn(state, (e) => events.push(e));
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
        await tx`update admin_auth.accounts set sealed_state=${sealed},touched_at=clock_timestamp() where account_key=${account}`;
        for (const event of events) {
          await tx`insert into admin_auth.audit (account_id,outcome,ip,device,browser) values
 (${state.id ?? null},${event},${meta.ip},${meta.device},${meta.browser})`;
        }
        return result;
      });
    },
  };
}
