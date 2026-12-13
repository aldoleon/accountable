import { spawn } from 'node:child_process';
import { test as base, expect, type Page } from '@playwright/test';
import { E2E } from '../playwright.config';

const isLocal = (url: URL) =>
  ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.protocol === 'data:' || url.protocol === 'blob:';

/**
 * Every test fails if the page logs a console error or warning, throws, or sends
 * a request beyond localhost (the app must work with no internet connection).
 */
export const test = base.extend<{ allowedConsoleErrors: RegExp[] }>({
  /**
   * Console messages a test expects, such as the browser's note about a 404 when
   * a test opens a record that's gone. Empty for every other test.
   */
  allowedConsoleErrors: [[], { option: true }],
  page: async ({ page, allowedConsoleErrors }, use) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() !== 'error' && message.type() !== 'warning') return;
      if (allowedConsoleErrors.some((pattern) => pattern.test(message.text()))) return;
      problems.push(`console ${message.type()}: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    // Watched, not intercepted: intercepting would pause every one of the dev
    // server's module requests while the test process looked at it.
    page.on('request', (request) => {
      if (!isLocal(new URL(request.url()))) problems.push(`request beyond localhost: ${request.url()}`);
    });
    await use(page);
    expect(problems, 'console errors, warnings or requests beyond localhost').toEqual([]);
  },
});

export { expect };

/**
 * The seed command starts a new Python, whose imports alone can take several
 * seconds on a busy machine, so the hooks that run it get their own time limit.
 */
export const SEED_TIMEOUT = 180_000;

function seed(args: string[]) {
  const command = ['uv', 'run', '--no-sync', 'python', '-m', 'accountable.seed', '--yes', ...args];
  const isWindows = process.platform === 'win32';
  return new Promise<void>((resolve, reject) => {
    const started = Date.now();
    // On Windows uv is found through the shell, which wants one command line.
    const child = spawn(isWindows ? command.join(' ') : command[0], isWindows ? [] : command.slice(1), {
      cwd: E2E.root,
      env: { ...process.env, ACCOUNTABLE_DB_PATH: E2E.dbPath },
      shell: isWindows,
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      if (code === 0) resolve();
      else reject(new Error(`The seed command failed after ${seconds}s with exit code ${code}:\n${output}`));
    });
  });
}

/** Puts the sample data back, with the real seed command. */
export function resetData() {
  return seed([]);
}

/** The sample data plus `count` records in each table, for the speed tests. */
export function loadBulkData(count = 3000) {
  return seed(['--bulk', String(count)]);
}

/** Each file starts from the sample data, as the plan says. The tests in a file run in order. */
export function startFromSampleData() {
  test.beforeAll(async () => {
    test.setTimeout(SEED_TIMEOUT);
    await resetData();
  });
}

/** Stops the backend and starts it again on the same database. */
export async function restartBackend() {
  const response = await fetch(`http://127.0.0.1:${E2E.controlPort}/restart`, { method: 'POST' });
  if (!response.ok) throw new Error(`Restarting the backend failed: ${await response.text()}`);
}

/** Reads the API directly, to compare the screen with what the backend reports. */
export async function api<T>(path: string): Promise<T> {
  const response = await fetch(`http://127.0.0.1:${E2E.apiPort}${path}`);
  if (!response.ok) throw new Error(`GET ${path} failed with ${response.status}`);
  return (await response.json()) as T;
}

/** Sends a change straight to the API, to set up a test. */
export async function apiSend<T>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const response = await fetch(`http://127.0.0.1:${E2E.apiPort}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path} failed with ${response.status}: ${await response.text()}`);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** The rows of a table, by its name, without the heading row. */
export function tableRows(page: Page, name: string) {
  return page.getByRole('table', { name }).locator('tbody tr');
}

/** Today in local time, as the app's date fields hold it. */
export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
