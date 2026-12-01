import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3051",
    channel: process.env.SABOQCHI_BROWSER || "chromium",
  },
  webServer: {
    command: "node ../scripts/run-local.mjs start --port 3051",
    url: "http://127.0.0.1:3051",
    timeout: 60000,
    env: {
      SABOQCHI_DB_PATH: join(tmpdir(), `saboqchi-e2e-${randomUUID()}.sqlite3`),
      GEMINI_API_KEY: "",
      SABOQCHI_DEMO_CODE: "",
    },
  },
});
