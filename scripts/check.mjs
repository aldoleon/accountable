// Runs every check for `npm run check`: formatting, lint, complexity, types, secrets and
// all the tests. `npm run check:quick` runs the same, without the end-to-end tests.
import { spawnSync } from 'node:child_process';
import { root, runSteps, testSuites } from './steps.mjs';

const quick = process.argv.includes('--quick');

// gitleaks is a program of its own, like uv, rather than an npm or Python package.
const gitleaks = spawnSync('gitleaks version', { cwd: root, stdio: 'ignore', shell: true });
if (gitleaks.status !== 0) {
  console.error(
    '\nThe checks need gitleaks, the secret scanner, and it is not installed.\n' +
      'Install it with "winget install Gitleaks.Gitleaks" on Windows or "brew install gitleaks" on Mac,\n' +
      'or see https://github.com/gitleaks/gitleaks#installing, then open a new terminal and try again.\n',
  );
  process.exit(1);
}

const checks = [
  { name: 'Frontend formatting (Prettier)', script: 'lint:prettier' },
  { name: 'Frontend lint and complexity (ESLint)', script: 'lint:eslint' },
  { name: 'Backend formatting (ruff format)', script: 'lint:ruff-format' },
  { name: 'Backend lint and complexity (ruff check)', script: 'lint:ruff' },
  { name: 'Frontend types (tsc)', script: 'typecheck:frontend' },
  { name: 'Backend types (ty)', script: 'typecheck:backend' },
  { name: 'Secrets in the files and the git history (gitleaks)', script: 'secrets' },
];
const suites = quick ? testSuites.filter((suite) => suite.script !== 'test:e2e') : testSuites;

runSteps([...checks, ...suites], 'checks');
