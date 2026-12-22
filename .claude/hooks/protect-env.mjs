// PreToolUse hook: stops Claude Code from editing .env, which holds this computer's secrets.
// It blocks the file tools on a .env file, and any shell command that names one, since a
// shell command can change a file in too many ways to tell a read from an edit.
// It covers the files .gitignore keeps out (.env, .env.local and so on), but not the
// .env.example template. Exit code 2 blocks the tool call and shows Claude the message.
import { readFileSync } from 'node:fs';

const isEnvFile = (name) => /^\.env(\..+)?$/.test(name) && name !== '.env.example';
const fileName = (path) => path.split(/[\\/]/).pop();
// A whole path segment, so that `process.env.PORT` or `.envrc` don't count.
const envInCommand = /(?<=^|[\s'"`=:;,|&<>()\\/])\.env(\.[\w.-]+)?(?=$|[\s'"`;,|&<>()])/g;

function envFileNamedIn(toolInput) {
  const path = toolInput.file_path ?? toolInput.notebook_path;
  if (path) return isEnvFile(fileName(path)) ? path : null;
  const names = [...(toolInput.command ?? '').matchAll(envInCommand)].map((match) => match[0]);
  return names.find(isEnvFile) ?? null;
}

const input = JSON.parse(readFileSync(0, 'utf8'));
const envFile = envFileNamedIn(input.tool_input ?? {});
if (envFile) {
  console.error(
    `Blocked by .claude/hooks/protect-env.mjs: ${envFile} holds this computer's secrets, so Claude Code ` +
      'may not edit it or run a shell command that names it. Ask the user to make the change themselves.',
  );
  process.exit(2);
}
