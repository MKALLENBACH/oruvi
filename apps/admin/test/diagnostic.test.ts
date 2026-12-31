import { afterEach, expect, it, vi } from "vitest";
import { reportFailure } from "../src/diagnostic";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it("CT-002-006 only emits fixed labels in DEV", () => {
  vi.stubEnv("APP_ENV", "development");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  reportFailure(
    "transaction",
    Object.assign(new Error("synthetic-private"), { code: "42501" }),
  );
  reportFailure(
    "transaction",
    Object.assign(new Error("Tenant or user not found synthetic-private"), {
      code: "XX000",
    }),
  );
  reportFailure("config", { code: "synthetic-private" });
  reportFailure("auth");
  vi.stubEnv("APP_ENV", "production");
  reportFailure("transaction", { code: "42501" });
  expect(log.mock.calls).toEqual([
    ["ORUVI_DEV_FAILURE", "transaction", "42501"],
    ["ORUVI_DEV_FAILURE", "transaction", "POOLER_TENANT"],
    ["ORUVI_DEV_FAILURE", "config", "UNKNOWN"],
    ["ORUVI_DEV_FAILURE", "auth", "UNKNOWN"],
  ]);
});
