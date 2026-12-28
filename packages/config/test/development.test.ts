import { expect, it } from "vitest";
import { loadPublicConfig, type TrustedHosts } from "../src/index.ts";

const policy = {
  development: "abcdefghijklmnopqrst.supabase.co",
  developmentRef: "abcdefghijklmnopqrst",
  staging: "stage.example.invalid",
  production: "prod.example.invalid",
};
const dev = {
  APP_ENV: "development",
  SUPABASE_URL: "https://" + policy.development,
  SUPABASE_PROJECT_REF: policy.developmentRef,
};
const sources = [
  { APP_ENV: "local", SUPABASE_URL: "http://localhost:54321" },
  dev,
  { APP_ENV: "staging", SUPABASE_URL: "https://" + policy.staging },
  { APP_ENV: "production", SUPABASE_URL: "https://" + policy.production },
];

it("CT-001-025 isolates all four origins and returns only public fields", () => {
  for (const source of sources) {
    const { APP_ENV, SUPABASE_URL } = source;
    expect(
      loadPublicConfig({ ...source, PRIVATE_KEY: "sentinel" }, policy),
    ).toStrictEqual({ APP_ENV, SUPABASE_URL });
    for (const other of sources) {
      if (other !== source) {
        expect(() =>
          loadPublicConfig(
            { ...source, SUPABASE_URL: other.SUPABASE_URL },
            policy,
          ),
        ).toThrow("SUPABASE_URL: unauthorized");
      }
    }
  }
});

it("CT-001-025 rejects shared and malformed policy hosts", () => {
  for (const invalid of [
    { staging: policy.development.toUpperCase() },
    { production: policy.development },
    { staging: policy.production },
    { development: undefined },
    { production: policy.development + "." },
    { staging: "user@host.invalid" },
  ]) {
    expect(() => loadPublicConfig(dev, { ...policy, ...invalid })).toThrow(
      "SUPABASE_URL",
    );
  }
});

it("CT-001-019 requires explicit, matching DEV reference and host", () => {
  const other = "tsrqponmlkjihgfedcba";
  for (const ref of [undefined, "", "sentinel", other]) {
    expect(() =>
      loadPublicConfig({ ...dev, SUPABASE_PROJECT_REF: ref }, policy),
    ).toThrow(/^SUPABASE_PROJECT_REF: (required|unauthorized)$/);
  }
  for (const developmentRef of [undefined, other]) {
    const invalid: TrustedHosts = { ...policy, developmentRef };
    expect(() => loadPublicConfig(dev, invalid)).toThrow(
      "SUPABASE_PROJECT_REF",
    );
  }
  const wrong = { ...policy, development: other + ".supabase.co" };
  expect(() =>
    loadPublicConfig(
      { ...dev, SUPABASE_URL: "https://" + wrong.development },
      wrong,
    ),
  ).toThrow("SUPABASE_PROJECT_REF");
  for (const SUPABASE_URL of [
    "http://" + policy.development,
    dev.SUPABASE_URL + "?token=sentinel",
  ]) {
    expect(() => loadPublicConfig({ ...dev, SUPABASE_URL }, policy)).toThrow(
      /^SUPABASE_URL: (invalid|unauthorized)$/,
    );
  }
});
