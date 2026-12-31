import { loadPublicConfig } from "@oruvi/config";

type Environment = Readonly<Record<string, string | undefined>>;
const privateOrigin = "https://oruvi-admin-dev.netlify.app";
const loopback = ["localhost", "127.0.0.1", "[::1]"];
const poolerHost = "aws-0-sa-east-1.pooler.supabase.com";

// Public Supabase Root 2021 CA, valid until 2031-04-26.
// https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt
const poolerCA = `-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----`;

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
      ssl: local
        ? (false as const)
        : host === poolerHost
          ? { ca: poolerCA, rejectUnauthorized: true, servername: host }
          : ("verify-full" as const),
      prepare: false,
      max: local ? 6 : 1,
      idle_timeout: local ? 20 : 5,
      connect_timeout: 5,
      onnotice: () => {},
    },
  };
}
