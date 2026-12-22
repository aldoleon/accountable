// Runs npm scripts one after another for `npm test` and `npm run check`, carrying on
// after a failure so one run shows every problem, then fails if any step failed.
// Uses only Node's own modules.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url));
// On Windows, npm is a .cmd file found through the shell, which wants one command line.
export const shell = process.platform === 'win32';

/** The test suites, in the order `npm test` runs them. */
export const testSuites = [
  { name: 'Backend unit tests (pytest, with coverage)', script: 'test:backend' },
  { name: 'Frontend unit tests (type check, then Vitest with coverage)', script: 'test:frontend' },
  { name: 'End-to-end tests (Playwright)', script: 'test:e2e' },
];

/** Exits with install instructions if gitleaks, the secret scanner, is missing. */
export function requireGitleaks() {
  // gitleaks is a program of its own, like uv, rather than an npm or Python package.
  const gitleaks = spawnSync('gitleaks version', { cwd: root, stdio: 'ignore', shell: true });
  if (gitleaks.status === 0) return;
  console.error(
    '\nThe checks need gitleaks, the secret scanner, and it is not installed.\n' +
      'Install it with "winget install Gitleaks.Gitleaks" on Windows or "brew install gitleaks" on Mac,\n' +
      'or see https://github.com/gitleaks/gitleaks#installing, then open a new terminal and try again.\n',
  );
  process.exit(1);
}

function runScript({ name, script }) {
  console.log(`\n== ${name}: npm run ${script}\n`);
  const started = Date.now();
  const result = spawnSync(shell ? `npm run ${script}` : 'npm', shell ? [] : ['run', script], {
    cwd: root,
    stdio: 'inherit',
    shell,
  });
  if (result.error) console.error(`Could not start "npm run ${script}": ${result.error.message}`);
  const seconds = ((Date.now() - started) / 1000).toFixed(0);
  return { name, passed: result.status === 0, seconds };
}

/** Runs every step, prints a PASS or FAIL line for each, and exits non-zero if any failed. */
export function runSteps(steps, noun) {
  const results = steps.map(runScript);

  console.log('\n== Summary\n');
  for (const { name, passed, seconds } of results) {
    console.log(`${passed ? 'PASS' : 'FAIL'}  ${name} (${seconds}s)`);
  }

  const failed = results.filter((result) => !result.passed);
  if (failed.length > 0) {
    console.error(`\n${failed.length} of ${results.length} ${noun} failed. Their output is above.\n`);
    process.exit(1);
  }
  console.log(`\nAll ${results.length} ${noun} passed.\n`);
}
