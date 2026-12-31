import { defineConfig } from "@playwright/test";
const address = "http://127.0.0.1:3210";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 30000,
  reporter: "list",
  use: {
    baseURL: address,
    browserName: "chromium",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3210",
    url: address + "/api/health",
    timeout: 60000,
    env: { GEMINI_API_KEY: "" },
  },
});
