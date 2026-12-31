# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands: the problem, what it does, how it looks and how it's built.
- `docs/changes/<branch name>/`: each change has its own folder, named after its branch, with its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the current branch's folder. The other folders, such as `docs/changes/mvp/`, are past changes: don't read them.
- `docs/STANDARDS.md`: how code is written in this repo. Follow it whenever you write code.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge.

A change that alters the product updates `docs/spec.md` on its branch, so the spec describes the product as it will be once the change is merged.

Before any Test or Deploy work, check that every phase in the branch's `plan.md` is marked done. If one isn't, say so before anything else.

## Checks and tests

Run `npm run check` from the repo root after any change, and make sure it passes before you call the work done.

- It runs Prettier and ESLint (frontend, end-to-end tests and scripts), ruff format and ruff check (backend), tsc and ty, gitleaks over the files and the git history, and then `npm test`.
- ESLint and ruff fail any function with a cyclomatic complexity over 15. The unit tests fail below 80% line coverage, for the backend and the frontend each.
- It runs every step even when an earlier one fails, prints a PASS or FAIL summary, and exits non-zero if any step fails.
- `npm run check:quick` runs the same without the end-to-end tests. `npm run format` fixes the formatting.
- It needs gitleaks installed: `winget install Gitleaks.Gitleaks` on Windows, `brew install gitleaks` on Mac.
- Fix what the checks find in the code. Don't turn off or weaken a rule, or add a comment that silences one, without asking first.
- Git stores LF and, on Windows, checks files out with CRLF. A file whose endings turn LF, as `sed -i` in Git Bash does, commits the same and passes Prettier, so don't put CRLF back.

Hooks and CI:

- `git commit` runs a lefthook pre-commit hook (`lefthook.yml`). It formats the staged files, then runs ESLint, ruff check, tsc, ty and gitleaks, with no tests. If it fails, fix the problem and commit again. Don't skip it with `--no-verify`.
- In Claude Code, `npm run check:quick` runs when you finish a turn (`.claude/hooks/check-on-stop.mjs`). If it fails, you get the failed checks' output, once a turn. Fix them.
- CI (`.github/workflows/ci.yml`) runs gitleaks, then `npm run check`, on every push. If a run fails, its Playwright report is in the run's artifacts.
- Claude Code can't edit `.env`, or run a shell command that names it (`.claude/hooks/protect-env.mjs`). It holds the user's own secrets: ask the user to change it.

`npm test` runs the three test suites:

- In order: backend unit tests (pytest), frontend unit tests (TypeScript type check, then Vitest), and the end-to-end tests (Playwright, in the installed Google Chrome).
- It runs every suite even when an earlier one fails, prints a PASS or FAIL summary, and exits non-zero if any test fails.
- The end-to-end tests start the app themselves on ports 8010, 8011 and 5174, with their own database, so nothing else needs to be running and your data is never touched.
- To run one suite: `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
- A failing test is fixed in the code unless the test itself is wrong. If you change a test, name it and give the reason in `docs/STATUS.md`.

Update `docs/STATUS.md` when you finish a piece of work. After fixing a review's findings, list each finding there with what was done about it, because `docs/IMPROVE.md` needs them after the review's session has ended.
