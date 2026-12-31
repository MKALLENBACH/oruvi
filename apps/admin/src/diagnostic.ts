// Never log the exception, message, user input or environment values.
export function reportFailure(
  stage: "config" | "transaction" | "auth",
  error?: unknown,
) {
  if (process.env.APP_ENV !== "development") return;
  const code =
    error && typeof error === "object" && "code" in error
      ? error.code
      : undefined;
  const allowed = [
    "ENOTFOUND",
    "EAI_AGAIN",
    "ECONNREFUSED",
    "ETIMEDOUT",
    "ECONNRESET",
    "CONNECT_TIMEOUT",
    "CONNECTION_CLOSED",
    "CONNECTION_ENDED",
    "SELF_SIGNED_CERT_IN_CHAIN",
    "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
    "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
    "ERR_TLS_CERT_ALTNAME_INVALID",
    "CERT_HAS_EXPIRED",
    "28P01",
    "28000",
    "42501",
    "42P01",
    "3F000",
    "53300",
    "08006",
    "08P01",
    "57P03",
    "26000",
    "22P02",
    "23514",
    "ERR_OSSL_BAD_DECRYPT",
  ];
  const label =
    typeof code === "string" && allowed.includes(code)
      ? code
      : error instanceof Error &&
          /tenant or user not found/i.test(error.message)
        ? "POOLER_TENANT"
        : error instanceof Error &&
            /password authentication failed/i.test(error.message)
          ? "DB_LOGIN"
          : code === "XX000"
            ? "XX000"
            : "UNKNOWN";
  console.error("ORUVI_DEV_FAILURE", stage, label);
}
