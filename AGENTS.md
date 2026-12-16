# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands: the problem, what it does, how it looks and how it's built.
- `docs/changes/<branch name>/`: each change has its own folder, named after its branch, with its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the current branch's folder. The other folders, such as `docs/changes/mvp/`, are past changes: don't read them.
- `docs/STANDARDS.md`: how code is written in this repo. Follow it whenever you write code.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

A change that alters the product updates `docs/spec.md` on its branch, so the spec describes the product as it will be once the change is merged.

## Testing

Run `npm test` from the repo root after any change, and make sure it passes before you call the work done.

- It runs all three suites in order: backend unit tests (pytest), frontend unit tests (TypeScript type check, then Vitest), and the end-to-end tests (Playwright, in the installed Google Chrome).
- It runs every suite even when an earlier one fails, prints a PASS or FAIL summary, and exits non-zero if any test fails.
- The end-to-end tests start the app themselves on ports 8010, 8011 and 5174, with their own database, so nothing else needs to be running and your data is never touched.
- To run one suite: `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
- A failing test is fixed in the code unless the test itself is wrong. If you change a test, name it and give the reason in `docs/STATUS.md`.

Update `docs/STATUS.md` when you finish a piece of work
