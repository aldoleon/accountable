// Runs every test suite for `npm test`, carrying on after a failure so one run
// shows every problem, then fails if any suite failed.
// Uses only Node's own modules.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
// On Windows, npm is a .cmd file found through the shell, which wants one command line.
const shell = process.platform === 'win32';

const suites = [
  { name: 'Backend unit tests (pytest)', script: 'test:backend' },
  { name: 'Frontend unit tests (type check and Vitest)', script: 'test:frontend' },
  { name: 'End-to-end tests (Playwright)', script: 'test:e2e' },
];

const results = suites.map(({ name, script }) => {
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
});

console.log('\n== Summary\n');
for (const { name, passed, seconds } of results) {
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name} (${seconds}s)`);
}

const failed = results.filter((result) => !result.passed);
if (failed.length > 0) {
  console.error(`\n${failed.length} of ${results.length} test suites failed. Their output is above.\n`);
  process.exit(1);
}
console.log(`\nAll ${results.length} test suites passed.\n`);
