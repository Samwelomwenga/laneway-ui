import { defineConfig, devices } from "@playwright/test"
import { API_URL, APP_URL, UNSERVED_STORAGE_ORIGIN } from "./e2e/stack"

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/wait-for-api.ts",
  fullyParallel: true,
  reporter: [
    ["list"],
    [
      "html",
      { open: "never" },
    ],
  ],
  use: {
    baseURL: APP_URL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "pnpm build && pnpm start",
    url: `${APP_URL}/api/health`,
    env: { LANEWAY_API_URL: API_URL, LANEWAY_STORAGE_ORIGIN: UNSERVED_STORAGE_ORIGIN },
    timeout: 300_000,
  },
})
