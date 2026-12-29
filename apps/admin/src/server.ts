import { randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { loadPublicConfig } from "@oruvi/config";
import postgres from "postgres";
import { makeAuth, type Input, type Metadata, type Result } from "./auth";
import { database } from "./store";
import { supabase } from "./provider";

export function metadata(headers: Headers): Metadata {
  const agent = headers.get("user-agent") ?? "";
  const ip =
    process.env.ADMIN_TRUST_PROXY === "1" ? headers.get("x-real-ip") : null;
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
  const env = process.env;
  const { SUPABASE_URL, APP_ENV } = loadPublicConfig(env, {
    development: env.ADMIN_DEV_HOST,
    developmentRef: env.ADMIN_DEV_REF,
  });
  const {
    ADMIN_DB_URL: url,
    ADMIN_STATE_KEY: key,
    SUPABASE_PUBLISHABLE_KEY: api,
  } = env;
  if (
    !url ||
    !key ||
    !api ||
    !/^([a-f0-9]{64})$/i.test(key) ||
    !api.startsWith("sb_publishable_")
  )
    throw new Error("Missing configuration");
  const db = new URL(url);
  if (
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    db.search ||
    db.hash
  )
    throw new Error("Unexpected connection options");
  const host = db.hostname;
  const local = APP_ENV === "local";
  if (
    local
      ? !["127.0.0.1", "localhost", "[::1]"].includes(host)
      : APP_ENV !== "development" ||
        host !== "db." + env.ADMIN_DEV_REF + ".supabase.co"
  )
    throw new Error("Invalid database");
  if (
    !local &&
    (env.ADMIN_PRIVACY_APPROVED !== "1" ||
      (!env.ADMIN_ORIGIN?.startsWith("https://") &&
        !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(
          env.ADMIN_ORIGIN ?? "",
        )))
  )
    throw new Error("Development configuration required");
  const sql = postgres(url, {
    ssl: local ? false : "verify-full",
    max: 6,
    idle_timeout: 20,
    connect_timeout: 5,
    prepare: false,
    onnotice: () => {},
  });
  const purge = () =>
    sql
      .begin(async (tx) => {
        await tx`set local role oruvi_admin_auth`;
        await tx`select admin_auth.purge_expired()`;
      })
      .catch(() => console.error("Admin audit retention unavailable"));
  void purge();
  setInterval(purge, 60000).unref();
  return makeAuth(
    database(sql, Buffer.from(key, "hex")),
    supabase(SUPABASE_URL, api, env.ADMIN_AUTH_SECRET),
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
    return await handler(input, { cookie, device, meta: metadata(headers) });
  } catch {
    return { body: { step: "unavailable" } };
  }
}
