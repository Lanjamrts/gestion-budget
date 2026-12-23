import { defineConfig } from "@playwright/test"
import fs from "node:fs"

const chrome = process.env.PLAYWRIGHT_EXECUTABLE || "/usr/bin/google-chrome"

export default defineConfig({
  testDir: "./e2e",
  timeout: 45000,
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    headless: true,
    locale: "en-US",
    viewport: { width: 1280, height: 860 },
    ...(fs.existsSync(chrome) ? { launchOptions: { executablePath: chrome } } : {}),
  },
  webServer: {
    command: "npm run build && npm run preview -- --host 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
})
