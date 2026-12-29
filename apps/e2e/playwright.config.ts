import { defineConfig, devices } from '@playwright/test';
import { environment } from './environment/config.ts';

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  // A test that passes only sometimes is a failure to look into, not to repeat.
  retries: 0,
  // Below the limit of the step in e2e.yml, so a stuck run still leaves a report.
  globalTimeout: isCI ? 15 * 60_000 : 0,
  // The mock gateway alone lets its "bank" think for 2.5 s.
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: isCI ? 'never' : 'on-failure' }]],
  use: {
    baseURL: environment.frontend.url,
    locale: 'cs-CZ',
    timezoneId: 'Europe/Prague',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: [
    {
      name: 'backend',
      command: 'exec node environment/backend.ts',
      url: `${environment.backend.url}/api/health`,
      timeout: 180_000,
      // Time to drop the temporary database.
      gracefulShutdown: { signal: 'SIGTERM', timeout: 30_000 },
      env: { E2E_RUN_ID: environment.runId },
    },
    {
      name: 'frontend',
      command: 'exec node environment/frontend.ts',
      url: environment.frontend.url,
      timeout: 180_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
  ],
});
