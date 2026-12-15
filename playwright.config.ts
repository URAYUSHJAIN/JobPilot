import { defineConfig, devices } from "@playwright/test";

// Test 7: runs against a separate database (data/e2e.db) so real applications are never touched.
const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      JOBPILOT_DB: "data/e2e.db",
      APP_PASSWORD: "e2e-only-password",
      CONTACT_EMAIL: "e2e@example.com",
      JOBPILOT_DIST_DIR: ".next-e2e",
    },
  },
});
