// Scans the staged changes for secrets, for the pre-commit hook in lefthook.yml.
// `npm run secrets` scans the whole folder and the git history instead.
import { spawnSync } from 'node:child_process';
import { requireGitleaks, root } from './steps.mjs';

requireGitleaks();

const scan = spawnSync('gitleaks git --pre-commit --staged --redact --no-banner', {
  cwd: root,
  stdio: 'inherit',
  shell: true,
});
process.exit(scan.status ?? 1);
