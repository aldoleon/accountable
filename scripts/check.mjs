// Runs every check for `npm run check`: formatting, lint, complexity, types, secrets and
// all the tests. `npm run check:quick` runs the same, without the end-to-end tests.
import { requireGitleaks, runSteps, testSuites } from './steps.mjs';

const quick = process.argv.includes('--quick');

requireGitleaks();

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
