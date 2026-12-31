import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "test",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 15000 },
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:3427",
    deviceScaleFactor: 2,
    trace: "off",
    screenshot: "off",
    video: "off",
    launchOptions: {
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
        "/usr/bin/google-chrome",
    },
  },
  webServer: [
    { command: "node test/issuer.mjs", port: 3428, timeout: 90000 },
    {
      command:
        "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3427",
      url: "http://127.0.0.1:3427",
      timeout: 90000,
    },
  ],
});
