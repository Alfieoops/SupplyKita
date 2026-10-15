import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // The backend is a shared remote project with auth rate limits; a retried test is reported as "flaky".
  retries: 1,
  // One live database for every test: run them one at a time and reset data only in global setup.
  workers: 1,
  fullyParallel: false,
  globalSetup: "./e2e/global-setup.ts",
  // Assertions wait up to 10 s: admin sign-in loads every user and order from the remote project.
  expect: { timeout: 10_000 },
  use: { baseURL: "http://localhost:5173" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: { command: "npm run dev -- --port 5173 --strictPort", url: "http://localhost:5173", reuseExistingServer: true },
});
