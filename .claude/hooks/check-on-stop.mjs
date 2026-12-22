// Stop hook: runs `npm run check:quick` when Claude Code finishes a turn. If a check fails,
// it blocks the stop and sends Claude the output of the failed checks to fix. It blocks only
// once: when Claude stops again, Claude Code sets stop_hook_active and the hook lets it stop.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
// Enough of each failed check's output to show its errors, without flooding the context.
const maxCharsPerCheck = 8000;

const lastChars = (text, count) => (text.length > count ? `...${text.slice(-count)}` : text);

/** The summary and the output of each failed step, from the output of scripts/steps.mjs. */
function failureReport(output) {
  const sections = output.replace(/\r\n/g, '\n').split(/^== /m);
  const summary = sections.find((section) => section.startsWith('Summary'));
  // Without a summary the run stopped before its steps, as when gitleaks is missing.
  if (!summary) return lastChars(output, maxCharsPerCheck);

  const failedNames = [...summary.matchAll(/^FAIL {2}(.+) \(\d+s\)$/gm)].map((match) => match[1]);
  const failedOutput = sections
    .filter((section) => failedNames.some((name) => section.startsWith(`${name}:`)))
    .map((section) => `== ${lastChars(section.trim(), maxCharsPerCheck)}`);
  return [`== ${summary.trim()}`, ...failedOutput].join('\n\n');
}

const input = JSON.parse(readFileSync(0, 'utf8'));
if (input.stop_hook_active) process.exit(0);

const check = spawnSync('npm run check:quick 2>&1', {
  cwd: root,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});
if (check.status === 0) process.exit(0);

const reason =
  'The Stop hook ran `npm run check:quick` and it failed. Fix what it found, then run ' +
  '`npm run check:quick` yourself to confirm it passes: the hook checks only once a turn.\n\n' +
  failureReport(check.stdout ?? '');
console.log(JSON.stringify({ decision: 'block', reason }));
