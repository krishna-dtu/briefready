import { defineConfig } from "@playwright/test";
import config from "./playwright.config";
export default defineConfig({
  ...config,
  webServer: {
    command: "node scripts/serve-worker.mjs",
    url: "http://127.0.0.1:3210/api/health",
    timeout: 60000,
  },
});
