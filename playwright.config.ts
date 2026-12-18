import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against a running server (npm run build, then start the server).
// E2E_BASE_URL (default http://localhost:8080), E2E_ADMIN_USER / E2E_ADMIN_PASSWORD: an admin account.
// The tests read invitation codes from the database named in server/.env.
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:8080',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    trace: 'retain-on-failure',
    ...(process.env.E2E_CHROME ? { launchOptions: { executablePath: process.env.E2E_CHROME } } : {}),
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
