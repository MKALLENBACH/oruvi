import { z } from "zod";

const remote = ["development", "staging", "production"] as const;
const environments = z.enum(["local", ...remote]);
export type Environment = z.infer<typeof environments>;
export type TrustedHosts = Readonly<
  Partial<Record<(typeof remote)[number], string>> & { developmentRef?: string }
>;
export type PublicConfig = Readonly<{
  APP_ENV: Environment;
  SUPABASE_URL: string;
}>;

function missing(value: unknown) {
  return value == null || (typeof value === "string" && value.trim() === "");
}

function validateOrigin(
  input: unknown,
  env: Environment,
  hosts: TrustedHosts,
): string {
  if (missing(input)) throw new Error("SUPABASE_URL: required");
  // Only accept a bare origin. Reject credentials and paths before URL normalization.
  const raw = z
    .string()
    .regex(/^https?:\/\/([a-zA-Z0-9.-]+|\[::1\])(:[0-9]+)?\/?$/)
    .safeParse(input);
  if (!raw.success) throw new Error("SUPABASE_URL: invalid");
  const url = URL.parse(raw.data);
  if (!url || url.port === "0") throw new Error("SUPABASE_URL: invalid");
  const host = url.hostname;
  if (env === "local") {
    if (!["localhost", "127.0.0.1", "[::1]"].includes(host))
      throw new Error("SUPABASE_URL: unauthorized");
  } else {
    const authorized = remote.flatMap((name) => {
      const value = hosts[name];
      if (value === undefined) return [];
      if (
        typeof value !== "string" ||
        value.endsWith(".") ||
        !z.hostname().safeParse(value).success
      )
        throw new Error("SUPABASE_URL: unauthorized");
      return [value.toLowerCase()];
    });
    if (
      url.protocol !== "https:" ||
      url.port ||
      host !== hosts[env]?.toLowerCase() ||
      new Set(authorized).size !== authorized.length ||
      !host.includes(".") ||
      !/[a-z]$/.test(host) ||
      host.endsWith(".localhost")
    ) {
      throw new Error("SUPABASE_URL: unauthorized");
    }
  }
  return url.origin;
}

/** Validate a single source against an independent deployment policy. */
export function loadPublicConfig(
  source: Readonly<Record<string, unknown>>,
  hosts: TrustedHosts = {},
): PublicConfig {
  const selected = source.APP_ENV;
  if (missing(selected)) throw new Error("APP_ENV: required");
  const env = environments.safeParse(selected);
  if (!env.success) throw new Error("APP_ENV: invalid");
  const origin = validateOrigin(source.SUPABASE_URL, env.data, hosts);
  if (env.data === "development") {
    const ref = source.SUPABASE_PROJECT_REF;
    if (missing(ref)) throw new Error("SUPABASE_PROJECT_REF: required");
    if (
      typeof ref !== "string" ||
      !/^[a-z0-9]{20}$/.test(ref) ||
      ref !== hosts.developmentRef ||
      new URL(origin).hostname !== ref + ".supabase.co"
    ) {
      throw new Error("SUPABASE_PROJECT_REF: unauthorized");
    }
  }
  return Object.freeze({ APP_ENV: env.data, SUPABASE_URL: origin });
}
