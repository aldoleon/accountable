// First-run setup for `npm run dev`, `npm run seed` and `npm test`.
// Uses only Node's own modules, because it runs before `npm install`.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
// On Windows, npm and uv are .cmd or .exe files found through the shell.
const shell = process.platform === 'win32';

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

// With the shell, Node wants one command line rather than separate arguments.
const spawnArgs = (command, args) => (shell ? [[command, ...args].join(' '), []] : [command, args]);

function run(command, args) {
  const result = spawnSync(...spawnArgs(command, args), { cwd: root, stdio: 'inherit', shell });
  if (result.status !== 0) fail(`"${command} ${args.join(' ')}" failed. Check the messages above, then try again.`);
}

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor < 24) {
  fail(
    `Accountable needs Node.js 24 or later, and this computer has ${process.version}.\nInstall it from https://nodejs.org, then try again.`,
  );
}

const uv = spawnSync(...spawnArgs('uv', ['--version']), { cwd: root, stdio: 'ignore', shell });
if (uv.status !== 0) {
  fail(
    'Accountable needs uv, the Python package manager, and it is not installed.\nInstall it from https://docs.astral.sh/uv/getting-started/installation/, open a new terminal, then try again.',
  );
}

if (!existsSync(`${root}/node_modules`)) {
  console.log('Installing the npm packages (first run only)...');
  run('npm', ['install']);
}

run('uv', ['sync', '--quiet']);
