import os from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

/** The end-to-end tests' own ports and database, so they never touch your data. */
export const E2E = {
  apiPort: 8010,
  webPort: 5174,
  controlPort: 8011,
  dbPath: path.join(os.tmpdir(), 'accountable-e2e', 'accountable.db'),
  root: path.resolve(import.meta.dirname, '..'),
};

const env = {
  ...(process.env as Record<string, string>),
  ACCOUNTABLE_DB_PATH: E2E.dbPath,
  ACCOUNTABLE_API_PORT: String(E2E.apiPort),
  ACCOUNTABLE_WEB_PORT: String(E2E.webPort),
  ACCOUNTABLE_CONTROL_PORT: String(E2E.controlPort),
  // Its own Vite cache, so the tests run while `npm run dev` is running too.
  ACCOUNTABLE_VITE_CACHE_DIR: 'node_modules/.vite-e2e',
};

export default defineConfig({
  testDir: '.',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  // In CI, also an HTML report, which the workflow uploads when a run fails.
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: path.join(E2E.root, 'playwright-report') }]]
    : [['list']],
  // Each test starts by resetting the data with the seed command, which takes a few seconds.
  timeout: 60_000,
  globalSetup: './support/warm-up.ts',
  expect: { timeout: 5_000 },
  use: {
    baseURL: `http://127.0.0.1:${E2E.webPort}`,
    channel: 'chrome',
    viewport: { width: 1600, height: 1000 },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'main', testIgnore: /speed\.spec\.ts/ },
    { name: 'speed', testMatch: /speed\.spec\.ts/, dependencies: ['main'] },
  ],
  webServer: [
    {
      command: 'node e2e/support/api-server.mjs',
      cwd: E2E.root,
      url: `http://127.0.0.1:${E2E.apiPort}/api/health`,
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -w frontend',
      cwd: E2E.root,
      url: `http://127.0.0.1:${E2E.webPort}`,
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
