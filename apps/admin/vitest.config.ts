import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["test/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "app/**/*.{ts,tsx}"],
      thresholds: { lines: 80 },
      reporter: ["text", "json-summary"],
    },
  },
});
