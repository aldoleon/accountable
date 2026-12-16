The build is under way. Phases 1 to 8 of `docs/changes/mvp/plan.md` are done: the backend, the three tables, the forms, the record pages, the timelines, the dashboard and the pipeline, with their tests. Phase 9 is left: the accessibility scan (`e2e/accessibility.spec.ts`), the speed tests with 3,000 records (`e2e/speed.spec.ts`) and the by-hand checks.

`npm test` runs every test and fails if any test fails. See `AGENTS.md` for details.

- Plan: `docs/intent.md` updated after an interview about scope, users, constraints and success (delete behaviour, stage probabilities, close dates, contact status, timelines, dashboard range, sample data theme, volume and accessibility).
- Design: `docs/spec.md` written with the requirements, the design and the technical design, and 8 concerns at the top, now answered. The pipeline's Won and Lost columns show only the last 90 days, which differs from the intent. `docs/TECH_STACK.md` now says the fonts are served locally.
- Design: three mockups of the dashboard and the pipeline in `docs/mockups/` (`1-sidebar`, `2-top-bar`, `3-midnight`), each with screenshots of both screens.
- Design: chose mockup 4 (`docs/mockups/4-chosen.html`), which has mockup 2's top bar and dashboard and mockup 3's pipeline. `docs/spec.md` updated to match it (app shell, dashboard, pipeline, shapes, and section 5).
- Build: `docs/plan.md` written: files that change, nine phases of work, risks, and the unit and end-to-end tests that prove it. Code is grouped by feature in both the backend and the frontend. No code yet.
- Test: `npm test` now runs `scripts/test.mjs`, which runs the backend, frontend and end-to-end suites in turn, carries on after a failing suite so one run shows every failure, prints a PASS or FAIL summary, and exits non-zero if any suite failed. The plan's `&&` chain stopped at the first failing suite. The test command is in `AGENTS.md`.
- Test changed: `e2e/deals.spec.ts`, "add, find, sort, edit and delete a deal". After deleting "Harbor crane telemetry" it searched for "crane" and expected no matches, but the sample data always has a "Crane hire, spring" deal, so the test could never pass. It now searches for "crane telemetry". The app was right.
- Build: the dashboard (phase 7) and the pipeline (phase 8), compared with mockup 4 in Playwright screenshots at 1600 by 1000 and adjusted until they matched: card heights, panel padding, line heights and bar widths were measured from the mockup.
- Build, differences from the plan and spec:
  - The board has no sideways scroll area of its own. On a narrow window the page scrolls sideways instead, because @hello-pangea/dnd warns in the console about a card list inside another scroll container.
  - Each card's Move to menu button shows when the card is hovered or has the focus. Mockup 4 has no such button.
  - Recent activity shows the 10 newest entries, as the spec says. Mockup 4 showed 6.
  - There was no separate spike for phase 8. The board uses @hello-pangea/dnd in virtual mode with react-window's VariableSizeList, and mouse and keyboard dragging pass their end-to-end tests. It has not yet been timed with 3,000 deals: that is phase 9's speed test.
- Test: added `frontend/src/features/pipeline/board.test.ts`, `frontend/src/features/dashboard/DashboardPage.test.tsx`, `e2e/pipeline.spec.ts` and `e2e/dashboard.spec.ts`.
- Harness: reorganized the docs for future changes. No code changed.
  - `docs/intent.md` and `docs/plan.md` moved, unchanged, to `docs/changes/mvp/`. Earlier entries here use their old paths.
  - `docs/spec.md` now describes the whole product, with the intent's problem statement and nothing that defers to the intent. The 8 concerns and smaller decisions are folded into the sections they affect.
  - The spec now also covers what the build settled: the page scrolling sideways on the pipeline, the Move to button, one-line card names, the "Starting Accountable" screen, filter counts, the industries and health routes, and how `npm test` runs.
  - Section numbers are kept, since code comments cite them, such as "spec 1.3". The end-to-end speed and accessibility tests are marked in the spec as still to write.
  - `AGENTS.md` says to read the spec first and only the current branch's folder in `docs/changes/`. `docs/REVIEW.md` flags code the spec doesn't describe.
- Harness: `docs/STANDARDS.md` added, with how code is written in this repo. `AGENTS.md` points to it, and `docs/REVIEW.md` checks each change against it.
