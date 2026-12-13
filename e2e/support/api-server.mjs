// Runs the backend for the end-to-end tests, on a fresh database, and restarts
// it when a test asks (POST /restart on the control port).
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const isWindows = process.platform === 'win32';
const dbPath = process.env.ACCOUNTABLE_DB_PATH;
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT);
const controlPort = Number(process.env.ACCOUNTABLE_CONTROL_PORT);

if (!dbPath || !apiPort || !controlPort) {
  console.error('api-server.mjs needs ACCOUNTABLE_DB_PATH, ACCOUNTABLE_API_PORT and ACCOUNTABLE_CONTROL_PORT');
  process.exit(1);
}

// A fresh database for every run.
mkdirSync(path.dirname(dbPath), { recursive: true });
for (const suffix of ['', '-wal', '-shm']) rmSync(dbPath + suffix, { force: true });

let child = null;

function start() {
  // On Windows uv is found through the shell, which wants one command line.
  const command = 'uv run --no-sync python -m accountable';
  child = spawn(isWindows ? command : 'uv', isWindows ? [] : command.split(' ').slice(1), {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
    shell: isWindows,
    detached: !isWindows,
  });
  child.on('exit', () => {
    child = null;
  });
}

/** Ends the backend with its child processes: uv starts Python as a child of its own. */
function stop() {
  const running = child;
  if (!running) return Promise.resolve();
  return new Promise((resolve) => {
    running.once('exit', resolve);
    if (isWindows) {
      spawnSync('taskkill', ['/pid', String(running.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      try {
        process.kill(-running.pid, 'SIGTERM');
      } catch {
        resolve();
      }
    }
  });
}

async function waitUntilHealthy(timeoutMs = 60_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const response = await fetch(`http://127.0.0.1:${apiPort}/api/health`);
      if (response.ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('The backend did not start in time');
}

const control = http.createServer(async (request, response) => {
  if (request.method === 'POST' && request.url === '/restart') {
    try {
      await stop();
      start();
      await waitUntilHealthy();
      response.writeHead(200).end('restarted');
    } catch (error) {
      response.writeHead(500).end(String(error));
    }
    return;
  }
  response.writeHead(404).end();
});

control.listen(controlPort, '127.0.0.1');
start();

let exiting = false;
async function shutdown() {
  if (exiting) return;
  exiting = true;
  control.close();
  await stop();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('SIGHUP', shutdown);
