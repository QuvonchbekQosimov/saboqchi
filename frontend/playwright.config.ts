import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";

import { join } from "node:path";

const port = process.env.SABOQCHI_TEST_PORT || "3090";
const baseURL = `http://127.0.0.1:${port}`;
const data = join(tmpdir(), `saboqchi-e2e-${randomUUID()}`);

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/auth-setup.ts",
  workers: 1,
  use: {
    baseURL,
    channel: process.env.SABOQCHI_BROWSER || (process.platform === "win32" ? "msedge" : "chromium"),
  },
  webServer: {
    command: "node scripts/hackathon.mjs",
    cwd: join(__dirname, ".."),
    url: `${baseURL}/api/health`,
    timeout: 60000,
    env: {
      HACKATHON_PORT: port,
      SABOQCHI_DB_PATH: join(data, "account.sqlite3"),
      SABOQCHI_REPORT_DB: join(data, "classroom.sqlite3"),
      DEFENSE_DATA_DIR: join(data, "defense"),
      SABOQCHI_LAN_ADDRESS: "",
      GEMINI_API_KEY: "",
      "gemini-api__key": "",
      DEFENSE_GEMINI_API_KEY: "",
      SABOQCHI_DEMO_CODE: "",
      SABOQCHI_SMTP_HOST: "",
      SABOQCHI_SMTP_FROM: "",
    },
  },
});
