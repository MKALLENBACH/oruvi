import { afterEach, expect, it, vi } from "vitest";
import { loadPublicConfig as load } from "../src/index.ts";

const hosts = {
  staging: "stage.example.invalid",
  production: "prod.example.invalid",
};
const sources = {
  local: { APP_ENV: "local", SUPABASE_URL: "http://127.0.0.1:54321" },
  staging: {
    APP_ENV: "staging",
    SUPABASE_URL: "https://stage.example.invalid",
  },
  production: {
    APP_ENV: "production",
    SUPABASE_URL: "https://prod.example.invalid",
  },
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("CT-001-003 returns only public local values", () => {
  const result = load({
    ...sources.local,
    get PRIVATE_KEY() {
      throw new Error("private value read");
    },
  });
  expect(result).toStrictEqual(sources.local);
  expect(Object.isFrozen(result)).toBe(true);
  for (const origin of ["http://localhost:54321", "https://[::1]"])
    expect(
      load({ APP_ENV: "local", SUPABASE_URL: origin + "/" }).SUPABASE_URL,
    ).toBe(origin);
});

it.each(["prod", "LOCAL", " staging ", 123])(
  "CT-001-004 rejects invalid selector %s",
  (APP_ENV) => {
    expect(() =>
      load(
        {
          APP_ENV,
          get SUPABASE_URL() {
            throw new Error("source accessed too early");
          },
        },
        hosts,
      ),
    ).toThrow("APP_ENV: invalid");
  },
);

it("CT-001-012 never falls back to process.env or fetch", () => {
  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("network"));
  vi.stubEnv("SUPABASE_URL", sources.production.SUPABASE_URL);
  for (const SUPABASE_URL of [undefined, "", " "])
    expect(() => load({ APP_ENV: "local", SUPABASE_URL })).toThrow(
      "SUPABASE_URL: required",
    );
  expect(fetchSpy).not.toHaveBeenCalled();
});

it("CT-001-013 accepts each origin only in its own environment", () => {
  for (const source of Object.values(sources)) {
    expect(load(source, hosts)).toStrictEqual(source);
    for (const other of Object.values(sources)) {
      if (other !== source)
        expect(() =>
          load({ ...source, SUPABASE_URL: other.SUPABASE_URL }, hosts),
        ).toThrow("SUPABASE_URL: unauthorized");
    }
  }
  expect(() =>
    load({ ...sources.production, production: hosts.production }),
  ).toThrow("unauthorized");
  expect(() =>
    load(sources.production, {
      ...hosts,
      staging: hosts.production.toUpperCase(),
    }),
  ).toThrow("unauthorized");
});

it.each([
  "http://stage.example.invalid",
  "https://stage.example.invalid.evil.invalid",
  "https://stage.example.invalid:444",
  "https://stage.example.invalid/path",
  "https://user@stage.example.invalid",
  "https://stage.example.invalid?secret",
  "https://stage.example.invalid#secret",
  "https://stage.example.invalid:99999",
  "https://stage.example.invalid:0",
  "https://127.0.0.1",
])("CT-001-013 rejects disallowed URL %s", (SUPABASE_URL) => {
  expect(() => load({ ...sources.staging, SUPABASE_URL }, hosts)).toThrow(
    "SUPABASE_URL",
  );
});

it("CT-001-014 prevents disclosure in results, exceptions and both output streams", () => {
  const marker = "synthetic-sensitive-marker";
  const stdout = vi.spyOn(process.stdout, "write").mockReturnValue(true);
  const stderr = vi.spyOn(process.stderr, "write").mockReturnValue(true);
  const source = { ...sources.local, PRIVATE_KEY: marker };
  const observed: unknown[] = [load(source)];
  for (const bad of [
    { APP_ENV: marker },
    { SUPABASE_URL: "https://" + marker + ".invalid" },
    { SUPABASE_URL: "http://localhost/?" + marker },
  ]) {
    try {
      load({ ...source, ...bad });
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      observed.push([error.message, error.stack, error]);
    }
  }
  expect(observed).toHaveLength(4);
  expect(
    JSON.stringify([...observed, stdout.mock.calls, stderr.mock.calls]),
  ).not.toContain(marker);
});

it.each([undefined, null, "", "  "])(
  "CT-001-015 requires APP_ENV (%s)",
  (APP_ENV) => {
    vi.stubEnv("APP_ENV", "production");
    expect(() => load({ ...sources.production, APP_ENV }, hosts)).toThrow(
      "APP_ENV: required",
    );
  },
);
