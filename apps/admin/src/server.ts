import { randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { reportFailure } from "./diagnostic";
import { adminConfig } from "./config";
import postgres from "postgres";
import { makeAuth, type Input, type Metadata, type Result } from "./auth";
import { database } from "./store";
import { supabase } from "./provider";

export function metadata(headers: Headers): Metadata {
  const agent = headers.get("user-agent") ?? "";
  const ip =
    process.env.APP_ENV === "local" && process.env.ADMIN_TRUST_PROXY === "1"
      ? headers.get("x-real-ip")
      : null;
  return {
    ip: ip && isIP(ip) ? ip : null,
    device: /iPad|Tablet/i.test(agent)
      ? "Tablet"
      : /Mobile|Android/i.test(agent)
        ? "Celular"
        : "Computador",
    browser: /Edg\//.test(agent)
      ? "Edge"
      : /Firefox/.test(agent)
        ? "Firefox"
        : /Chrome/.test(agent)
          ? "Chrome"
          : /Safari/.test(agent)
            ? "Safari"
            : "Outro",
  };
}
function build() {
  const { url, key, api, database: connection } = adminConfig(process.env);
  // Reuse this pool for warm invocations. Retention belongs to pg_cron.
  const sql = postgres(connection);
  return makeAuth(
    database(sql, Buffer.from(key, "hex")),
    supabase(url, api, process.env.ADMIN_AUTH_SECRET),
    key,
  );
}
let handler: ReturnType<typeof build> | undefined;
export function cookieNames() {
  const secure = process.env.ADMIN_ORIGIN?.startsWith("https://") ?? false;
  const prefix = secure ? "__Host-" : "";
  return { secure, auth: prefix + "oruvi", device: prefix + "oruvi-device" };
}
export function newDevice() {
  return randomBytes(24).toString("hex");
}
export async function handle(
  input: Input,
  headers: Headers,
  cookie: string | undefined,
  device: string,
): Promise<Result> {
  try {
    handler ??= build();
    const result = await handler(input, {
      cookie,
      device,
      meta: metadata(headers),
    });
    if (result.body.step === "unavailable") reportFailure("auth");
    return result;
  } catch (error) {
    reportFailure(handler ? "transaction" : "config", error);
    return { body: { step: "unavailable" } };
  }
}
