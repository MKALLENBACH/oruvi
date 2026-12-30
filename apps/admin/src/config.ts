import { loadPublicConfig } from "@oruvi/config";

type Environment = Readonly<Record<string, string | undefined>>;
const privateOrigin = "https://oruvi-admin-dev.netlify.app";
const loopback = ["localhost", "127.0.0.1", "[::1]"];
const poolerHost = "aws-0-sa-east-1.pooler.supabase.com";

function invalid(): never {
  // Do not include a URI, an environment value or the parser error.
  throw new Error("Invalid Admin configuration");
}

function adminOrigin(env: Environment) {
  const value = env.ADMIN_ORIGIN;
  if (env.APP_ENV === "development" && value === privateOrigin) return value;
  if (env.NETLIFY === "true" || env.AWS_LAMBDA_FUNCTION_NAME) return invalid();
  const url = value && URL.parse(value);
  if (
    !url ||
    url.origin !== value ||
    !loopback.includes(url.hostname) ||
    url.protocol !== "http:" ||
    !url.port ||
    url.port === "0"
  )
    return invalid();
  return value;
}

export function adminConfig(env: Environment) {
  const { SUPABASE_URL, APP_ENV } = loadPublicConfig(env, {
    development: env.ADMIN_DEV_HOST,
    developmentRef: env.ADMIN_DEV_REF,
  });
  const origin = adminOrigin(env);
  const local = APP_ENV === "local";
  const ref = env.ADMIN_DEV_REF;
  const {
    ADMIN_DB_URL: raw,
    ADMIN_STATE_KEY: key,
    SUPABASE_PUBLISHABLE_KEY: api,
  } = env;
  if (
    !raw ||
    !key ||
    !/^[a-f0-9]{64}$/i.test(key) ||
    !api?.startsWith("sb_publishable_") ||
    (!local &&
      (APP_ENV !== "development" ||
        env.ADMIN_PRIVACY_APPROVED !== "1" ||
        env.NODE_TLS_REJECT_UNAUTHORIZED === "0")) ||
    (origin === privateOrigin && env.ADMIN_TRUST_PROXY !== "0")
  )
    return invalid();

  // Parse exactly one authority. Pass explicit fields to postgres.js so that
  // URI options, multiple targets and environment defaults cannot redirect it.
  const db = URL.parse(raw);
  if (
    !db ||
    !/^postgres(ql)?:\/\/[^@/?#]+@[^@/?#]+\/[a-zA-Z0-9_]+$/.test(raw) ||
    /[\s\\]/.test(raw) ||
    !db.username ||
    !db.password ||
    db.pathname !== raw.slice(raw.lastIndexOf("/")) ||
    db.host !== raw.slice(raw.indexOf("@") + 1, raw.lastIndexOf("/"))
  )
    return invalid();
  const host = db.hostname;
  const port = Number(db.port || 5432);
  const user = db.username;
  if (local) {
    if (!loopback.includes(host) || !port) return invalid();
  } else {
    const direct = host === "db." + ref + ".supabase.co" && port === 5432;
    const pooled =
      host === env.ADMIN_POOLER_HOST && host === poolerHost && port === 6543;
    const role = user.split(".")[0];
    if (
      (!direct && !pooled) ||
      db.pathname !== "/postgres" ||
      !/^[a-z_][a-z0-9_]{0,62}$/.test(role) ||
      /^(postgres$|postgres_|supabase_|pg_|service_role$|anon$|authenticated$|authenticator$|oruvi_admin_auth$)/.test(
        role,
      ) ||
      user !== (pooled ? role + "." + ref : role)
    )
      return invalid();
  }
  let password: string;
  try {
    password = decodeURIComponent(db.password);
  } catch {
    return invalid();
  }
  if (password.includes("\0")) return invalid();
  return {
    url: SUPABASE_URL,
    key,
    api,
    database: {
      host: host === "[::1]" ? "::1" : host,
      port,
      database: db.pathname.slice(1),
      user,
      password,
      ssl: local ? (false as const) : ("verify-full" as const),
      prepare: false,
      max: local ? 6 : 1,
      idle_timeout: local ? 20 : 5,
      connect_timeout: 5,
      onnotice: () => {},
    },
  };
}
