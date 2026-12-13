# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, to the look of `docs/mockups/4-chosen.html`, for the intent in `docs/intent.md`. Read those three first. This plan says which files to write, in what order, what could go wrong, and which tests prove it works.

Each phase ends with its own tests passing. Commits are left to the student.

## Files that change

**Changed**

| File | Change |
| --- | --- |
| `.gitignore` | Add `data/`, where the database lives |
| `docs/STATUS.md` | How to install, start, reset and test the app, and what's done |

`README.md`, `AGENTS.md`, `docs/intent.md`, `docs/spec.md` and `docs/mockups/` stay as they are. The Test stage adds the test command to `AGENTS.md`.

**New, at the root**

| File | What it is |
| --- | --- |
| `package.json` | npm workspaces (`frontend`), the scripts below, and `concurrently`, `@playwright/test` and `@axe-core/playwright` |
| `package-lock.json` | Locked npm packages |
| `pyproject.toml` | The Python 3.12 project `accountable`: FastAPI, Uvicorn, SQLAlchemy 2, Alembic, Pydantic 2 and Faker; a dev group with pytest and httpx; hatchling packaging `backend/accountable`; pytest settings |
| `uv.lock` | Locked Python packages |
| `.python-version` | `3.12`, so uv uses Python 3.12 |
| `scripts/setup.mjs` | First-run setup, using only Node's own modules. It checks for Node 24 or later and uv, with a plain message if either is missing. It runs `npm install` when `node_modules` is missing, then `uv sync` |

The scripts in `package.json`:

| Script | Runs |
| --- | --- |
| `predev`, `preseed`, `pretest` | `node scripts/setup.mjs` |
| `dev` | `concurrently --kill-others` on `dev:api` and `dev:web` |
| `dev:api` | `uv run python -m accountable` |
| `dev:web` | `npm run dev -w frontend -- --open` |
| `seed` | `uv run python -m accountable.seed` (`npm run seed -- --yes` passes `--yes` on) |
| `test` | `npm run test:backend && npm run test:frontend && npm run test:e2e` |
| `test:backend` | `uv run pytest backend/tests` |
| `test:frontend` | `npm run test -w frontend` (type check, then Vitest) |
| `test:e2e` | `playwright test -c e2e/playwright.config.ts` |

**New, the backend** (`backend/`)

The code is grouped by record and by screen, not by layer. Each feature module holds its own routes, request and response models, and queries. The route functions stay thin and call plain functions in the same module that take a database connection. That way tests and other modules can call those functions directly: the pipeline's move, for one, calls the deal stage rules.

Imports run one way:
- Feature modules use `config`, `db`, `tables` and `listing`.
- `pipeline`, `dashboard` and `seed` also use the stage rules in `deals`.
- Only `app.py` imports the feature modules.

Adding a record type later takes one new module, one migration and one line in `app.py`. If a module grows past about 400 lines, it becomes a package of the same name (`deals/`), and other modules' imports keep working.

| File | What it is |
| --- | --- |
| `alembic.ini` | For running Alembic by hand, such as `alembic revision` for later migrations. The app runs migrations in code |
| `migrations/env.py`, `migrations/script.py.mako` | Alembic setup. `env.py` takes the tables and the database path from the app |
| `migrations/versions/0001_initial.py` | The four tables, their checks, foreign keys and indexes (spec 3.4) |
| `accountable/__main__.py` | `python -m accountable` runs Uvicorn on 127.0.0.1 at the configured port |
| `accountable/app.py` | The FastAPI app: each feature's router under `/api`, `GET /api/health`, and the error handlers. Validation errors become `{"errors": {"field": "message"}}` with 422, and missing records 404 |
| `accountable/config.py` | Settings from the environment: the database path (`ACCOUNTABLE_DB_PATH`, default `data/accountable.db` at the repo root) and the API port (`ACCOUNTABLE_API_PORT`, default 8000). Also `today()` and `now()`, the only code that knows the date. `ACCOUNTABLE_TODAY` fixes it |
| `accountable/db.py` | The engine, the SQLite settings on every connection (foreign keys on, WAL, a 5-second busy timeout), and start-up: migrate, then load the sample data if the database is new |
| `accountable/tables.py` | The SQLAlchemy Core tables |
| `accountable/listing.py` | One function for the three tables' lists. It takes a query, the columns to search and the columns allowed for sorting, and returns a page with its total. This is the only shared helper |
| `accountable/organizations.py` | Organizations: routes, request and response models, queries, delete-impact counts, and the industries list |
| `accountable/contacts.py` | Contacts: routes, request and response models, queries, the status filter counts, and delete-impact counts |
| `accountable/deals.py` | Deals: routes, request and response models, queries, the stage filter counts, and the stage rules (stage order, usual probabilities, `apply_stage_change`, the top-of-column position, and late deals) |
| `accountable/pipeline.py` | The board's cards and totals, and moving a card (`POST /api/deals/{id}/move`) with renumbering |
| `accountable/activities.py` | Activities, and the three timelines |
| `accountable/dashboard.py` | Every dashboard figure |
| `accountable/seed.py` | `python -m accountable.seed [--yes] [--bulk N]`. Builds the sample data for a given day from a fixed random seed, then empties the tables and inserts it in one transaction. `--bulk N` adds N records to each table, for the speed tests |
| `accountable/seed_catalog.py` | The sample business's words: organizations, industries, job titles, deal names and activity wording. Data only, so it's easy to change |
| `tests/` | The pytest files listed under Proof, with `conftest.py`: one file per module, plus start-up and speed |

**New, the frontend** (`frontend/`)

There's one folder per section under `src/features/`, as spec 3.3 says:
- **`api.ts` in each section** holds the types the API returns for it and its TanStack Query hooks.
- **Sections can use each other's pieces.** The pipeline and the top bar open `DealForm`, and the record pages show the activities `Timeline`.
- **`components/`** is for pieces that belong to no one section.
- **`lib/`** is for plain TypeScript shared across sections.

A new section later takes one new folder and one route.

| File | What it is |
| --- | --- |
| `package.json` | React 19, React Router, TanStack Query and Table, React Hook Form, Zod, Radix UI, Tailwind CSS 4, Recharts 3, @hello-pangea/dnd, react-window 1.8, date-fns, Sonner, Lucide and Fontsource; Vitest, Testing Library and jsdom. Scripts `dev`, `build` and `test` |
| `index.html`, `vite.config.ts` | Vite. The port comes from `ACCOUNTABLE_WEB_PORT` (default 5173, fails if taken), and `/api` goes to `ACCOUNTABLE_API_PORT`. Vitest settings |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | TypeScript, strict |
| `components.json` | shadcn/ui settings |
| `src/main.tsx` | Fonts, query client, router, message toaster |
| `src/index.css` | Tailwind and the brand tokens from spec 2.1: colors, fonts, radii |
| `src/app/` | `App.tsx` (the routes from spec 2.3, and the "Starting Accountable" screen) and `TopBar.tsx` |
| `src/lib/` | `api.ts` (the one request function: JSON, field errors from 422s, network failures), `format.ts` and `stages.ts` |
| `src/components/ui/` | shadcn/ui pieces restyled to the brand: button, input, textarea, label, dialog, alert dialog, dropdown menu, popover, command, checkbox, tooltip |
| `src/components/` | `DataTable` (with its pager), `SearchBox`, `FilterButtons`, `PageHeader`, `Badges` (stage dot, status chip, Late tag), `EmptyState`, `RecordPicker`, `FormDialog`, `DeleteDialog` (with the wording from spec 1.3) |
| `src/features/organizations/` | `api.ts`, `OrganizationsPage`, `OrganizationPage`, `OrganizationForm` |
| `src/features/contacts/` | `api.ts`, `ContactsPage`, `ContactPage`, `ContactForm` |
| `src/features/deals/` | `api.ts`, `DealsPage`, `DealPage`, `DealForm` |
| `src/features/activities/` | `api.ts`, `Timeline`, `ActivityComposer`, `ActivityItem`, used on the three record pages |
| `src/features/pipeline/` | `api.ts` (the board, and the move with its instant update), `board.ts` (moving a card and working out the totals, with no React), `PipelinePage`, `StageColumn`, `DealCard`, `MoveToMenu` |
| `src/features/dashboard/` | `api.ts`, `DashboardPage`, `MainFigures` (with the split bar), `RevenueChart`, `DealsWonChart`, `Funnel`, `FollowUps`, `RecentActivity`, `ChartTable` |
| `src/test/setup.ts` | Testing Library setup |
| `src/**/*.test.ts(x)` | The Vitest files listed under Proof, beside the code they test |

**New, the end-to-end tests** (`e2e/`)

| File | What it is |
| --- | --- |
| `playwright.config.ts` | Installed Chrome, one worker. Starts the API through `support/api-server.mjs` on port 8010 and Vite on port 5174, with a fresh database in a temporary folder. Two projects: `main`, then `speed` |
| `support/api-server.mjs` | Runs the backend, and restarts it when the restart test asks |
| `support/fixtures.ts` | Fails any test that logs a console error or warning, or sends a request beyond localhost. `resetData()` and `loadBulkData()` run the seed command against the test database |
| `*.spec.ts` | The end-to-end files listed under Proof |

## Order of work

### Choices this plan makes

These settle what the spec leaves open:

- **The backend is an installed package.** hatchling packages `backend/accountable`, so `uv sync` installs it, and `python -m accountable`, `python -m accountable.seed` and pytest work from the repo root. Ports come from settings in code, so no npm script needs shell variables, which differ between Windows and Mac.
- **A new database** is one with no Alembic revision before start-up. Only then does the app load the sample data. A database the user has emptied stays empty.
- **The stage rules live in one backend function**, `apply_stage_change` in `deals.py`. The move endpoint and deal updates both call it, and so does creating a deal at Won, for the customer rule. When an update changes the stage and leaves out the probability or the close date, the server fills them in. When it sends them, as the edit form does, they're kept.
- **Card order:** each deal has a whole-number position in its stage. A new deal takes one less than the column's lowest, so it lands at the top without renumbering. A move checks that `after_id` is in the target column, then renumbers that column in one transaction.
- **Pipeline cards have fixed heights**, so react-window can draw only the cards on screen. The height depends only on the data: open or closed, and late or not. A deal's name stays on one line with an ellipsis, and the full name is in its tooltip and accessible name. This differs slightly from mockup 4, where long names wrap.
- **Lists return filter counts:** contacts as `counts: {all, lead, qualified, customer}`, deals as `counts: {all, open, won, lost}`. `GET /api/organizations/industries` gives the industry suggestions. Pickers use the list endpoints with `page_size=20`.
- **After any change, the frontend refetches whatever is on screen.**
  - A `MutationCache` in `main.tsx` calls `invalidateQueries()` with no key after every successful change.
  - The data is local, so this is quick, and nobody has to keep a list of which screens show which records.
  - The pipeline move is the one exception and refreshes itself (Phase 8).
- **Timelines page by a cursor** of the last entry's time and id, so new entries don't shift the pages.
- **The end-to-end tests run one at a time**, against one test database. Each file starts by resetting it with the real seed command.
- **While the backend is starting**, the frontend shows "Starting Accountable" and retries for 15 seconds. Only then does it show the spec's "Couldn't reach Accountable" message. This covers the browser opening before Python is ready on the first run.
- **Bulk data for speed tests** comes from a test-only option, `--bulk N`, on the seed command. It adds N records to each table on top of the sample data.

### Phase 1: Skeleton and the three commands

1. Root `package.json` with the workspace and scripts above. Write `scripts/setup.mjs`. On Windows it starts `npm` and `uv` through the shell.
2. `pyproject.toml`, `.python-version`, then `uv lock`.
3. Backend: `config.py`, `db.py`, `app.py` with `/api/health`, and `__main__.py`. Then the Alembic setup and `0001_initial.py`:
   - All four tables, with checks on stage, status, type, probability (0 to 100) and value (0 or more), and exactly one of `contact_id` or `deal_id` on an activity.
   - `ON DELETE SET NULL` for organization and main contact links, and `ON DELETE CASCADE` for activities.
   - The indexes in spec 3.4.
4. Frontend: a Vite React TypeScript app.
   - Tailwind 4 through `@tailwindcss/vite`.
   - shadcn/ui set up without prompts.
   - The Fontsource fonts, and the brand tokens in `index.css`.
   - The routes from spec 2.3, each showing its title for now.
   - The top bar from mockup 4.
5. Test tooling: pytest settings, Vitest with jsdom, Playwright config with its servers, and one passing test of each kind.
6. Add `data/` to `.gitignore`.

Done when `npm run dev` on a fresh clone installs everything, starts both servers and opens the top bar in the browser. Ctrl+C must stop both servers on Windows, and `npm test` must pass.

### Phase 2: Records and rules in the backend

1. `tables.py`, then `listing.py`:
   - Search ignores case and treats `%` and `_` as plain characters, across the columns in spec 1.5, including organization and contact names through joins.
   - Sorting is limited to the columns each table allows, including the worked-out ones: contacts, open deals, open value and expected.
   - Paging is 50 rows, with the total.
2. `organizations.py`, `contacts.py`, `deals.py` and `activities.py`. Each has its routes from spec 3.5, its request and response models with the field rules in spec 1.2, and its queries.
   - Error messages read like the spec's: "Enter a name".
   - Lists include their filter counts.
   - `organizations.py` also has the industries list.
3. In `deals.py`:
   - Defaults: the stage's usual probability, a close date 30 days ahead, and the top of the column.
   - `apply_stage_change`: probability, close date for Won or Lost, the main contact becoming a customer on Won, the stage-change entry, the furthest stage, and the top of the new column.
   - Late deals with their days late.
4. Deletes and delete-impact counts (spec 1.3). Stage-change entries refuse edits and deletes.
5. In `activities.py`: the three timelines, newest first, each entry naming its record.

Done when the backend tests for organizations, contacts, deals and activities pass.

### Phase 3: Sample data and reset

1. `seed_catalog.py`: the 24 organizations in the 8 industries, with websites and notes, plus job titles, deal names and activity wording that fit a B2B mix of equipment, supplies, licenses, installation, maintenance, training and consulting.
2. `seed.py` builds the data in spec 1.6 from `config.today()` with a fixed seed for both Python's random and Faker:
   - Each deal follows a path through the stages, with a stage-change entry for each step at rising times.
   - Furthest stages match those paths.
   - Won deals fall in every one of the last 12 months, rising gently.
   - Their main contacts are customers.
   - About 8 follow-ups are overdue and about 10 are upcoming.
3. It empties the four tables and inserts everything in one transaction.
4. `db.py` loads the data when the database is new.
5. The command asks: "This replaces all your data with the sample data. Type yes to continue:". Anything but `yes` stops with nothing changed. `--yes` skips the question. `--bulk N` is for tests.

Done when the seed tests pass and `npm run seed` resets the data while `npm run dev` is running, showing the sample data after a refresh.

### Phase 4: Dashboard and pipeline in the backend

1. `dashboard.py`: every figure in spec 1.4, from a few aggregate queries, in one response.
2. `pipeline.py`, the board: open deals, plus Won and Lost deals with a close date in the last 90 days or later, by stage and position. Include totals for the board and each column, and each card's late flag.
3. `pipeline.py`, the move: check that `after_id` is in the target column, call `apply_stage_change` when the stage changes, and renumber the column in one transaction.

Done when the dashboard and pipeline tests pass.

### Phase 5: Frontend foundation

1. `lib/api.ts`: JSON requests, field errors from 422s, and the "Couldn't reach Accountable" message for network failures. The query client in `main.tsx`, with its `MutationCache` refresh.
2. `lib/format.ts` and `lib/stages.ts`.
3. The shadcn/ui pieces, restyled: no outlines on panels, the Cerulean focus ring, the brand radii.
4. The shared components:
   - `DataTable`: TanStack Table in manual mode, with sort buttons in the headings, `aria-sort`, and the pager under it.
   - `SearchBox`: waits 200 ms after typing, and `/` jumps to it.
   - `FilterButtons` and `PageHeader`.
   - `FormDialog`, and `DeleteDialog`, which loads the counts when it opens and words them as in spec 1.3.
   - `RecordPicker`, `Badges` and `EmptyState`.
5. The "Starting Accountable" screen in `App.tsx`, and the messages from spec 2.5.

Done when the frontend unit tests for these pass.

### Phase 6: Tables, forms and record pages

1. The `api.ts` for organizations, contacts, deals and activities: types, and hooks for lists, records and changes.
2. The three table pages in spec 1.5 and 2.4. Search, sort, page and filter are kept in the page's address, so back, refresh and the pipeline's links work.
3. The forms in spec 1.2 and 2.5:
   - Picking a stage fills in its probability, and today's close date for Won or Lost, with the note under the field.
   - Picking a main contact fills in an empty organization.
   - A new contact starts with the filtered status.
4. The record pages in spec 2.4, with the activities section's `Timeline` and `ActivityComposer`, the follow-up Done checkbox, and Edit and Delete on activities. Deleting from a record page goes back to its table.

Done when the frontend unit tests for the forms and tables pass, along with the end-to-end files for the three tables, timelines and persistence.

### Phase 7: Dashboard

Build the dashboard to spec 2.4 and mockup 4:

- **Layout:** the main column, and the 400px panel on the right.
- **The three main figures and the split bar,** drawn in HTML and CSS.
- **The revenue line chart in Recharts:**
  - a 2px `#037E5E` line with a 10% Sea Green fill under it
  - the highest month labelled
  - this month shown as a hollow point labelled "so far"
- **The deals-won bar chart:** Sea Green bars at most 24px wide, rounded 4px at the top, with this month labelled, and the win rate, won and lost under it.
- **The funnel:** in HTML and CSS, with the "88% reached Qualified" lines between bars.
- **Follow-ups:** the Done checkbox updates straight away.
- **Recent activity.**
- **Every chart** has a text summary and a `ChartTable` for screen readers.

Done when the dashboard end-to-end file passes and, side by side at 1600 by 1000, the page matches mockup 4.

### Phase 8: Pipeline

This is the riskiest phase, so it starts with a spike.

1. **Spike:** a bare board with @hello-pangea/dnd in virtual mode with react-window, loaded with 3,000 deals. Check that mouse and keyboard dragging work between and within columns, that the board appears within 2 seconds and that dragging stays smooth. If it can't, switch to dnd-kit with TanStack Virtual, and note the change in `docs/STATUS.md`.
2. **Columns:** the stage headings with totals, the share bar, and a + button that opens `DealForm` at that stage. Won and Lost headings are tinted, say "Closed in the last 90 days", and end with their links.
3. **Cards:** open cards with the probability bar, and compact Won and Lost cards. Cards have fixed heights, and a late card shows its Late tag.
4. **Moving:**
   - `board.ts` moves the card and works out the totals again, so the board changes straight away.
   - Then the frontend sends `POST /api/deals/{id}/move`. If it fails, the board goes back and a message says so.
   - Moves run one after another, in order.
   - The refresh waits until the last queued move has finished, so a refetch never undoes a card still on its way.
5. **Move to menu** on each card.
6. **Drag look:** a dragged card lifts with a slight tilt and a deeper shadow, and the gap where it will land is Sea Green tinted.

Done when the frontend unit tests for moves and totals pass, along with the pipeline end-to-end file, including keyboard dragging.

### Phase 9: Quality and docs

1. **Keyboard and screen readers:** every flow in spec 2.6, done by hand once, then covered by tests.
2. **Accessibility scan:** axe on every page and every open dialog. Fix what it finds.
3. **Console:** no errors or warnings.
4. **Speed:** load bulk data, measure against spec 1.8, and fix slow queries or renders. Don't loosen a budget without asking.
5. **Look:** screenshots of the dashboard and pipeline next to mockup 4, and the other pages checked against spec 2.
6. **`docs/STATUS.md`:**
   - how to install Node 24 or later, uv, and Chrome (Chrome is only for the tests)
   - `npm run dev`, `npm run seed` and `npm test`
   - the ports and where the data lives
   - what's done, and any changes to plan or spec

Done when `npm test` passes in full on a fresh clone and the by-hand checks under Proof pass.

## Risks

1. **The pipeline is the riskiest step.**
   - **What could go wrong:** dragging, drawing only the cards on screen, keyboard moves and instant totals all meet in one screen, and @hello-pangea/dnd's virtual mode needs exact card heights. A mistake shows up as cards jumping, drops landing in the wrong place, or keyboard moves breaking.
   - **How the plan handles it:**
     - Phase 8 opens with a spike at 3,000 cards.
     - Card heights come from the data alone.
     - dnd-kit is the named fallback.
     - The end-to-end tests drag with both the mouse and the keyboard, and check the order after a reload.
2. **Library versions with React 19.**
   - **What could go wrong:** @hello-pangea/dnd, react-window, Recharts and the shadcn/ui pieces have each lagged behind React releases at some point.
   - **How the plan handles it:**
     - Check peer dependencies when installing, without `--force` or `--legacy-peer-deps`.
     - Use react-window 1.8, the version @hello-pangea/dnd documents, and Recharts 3.
     - Stop and report if a library won't install cleanly.
3. **Windows.**
   - **What could go wrong:** starting `npm` and `uv` from Node, Ctrl+C leaving Python running, a busy port, or the restart test leaving a stray process.
   - **How the plan handles it:**
     - `setup.mjs` uses the shell on Windows.
     - `concurrently --kill-others` stops both servers together.
     - Both servers fail loudly if their port is taken.
     - The test wrapper ends the backend with its child processes (`taskkill /T` on Windows).
     - This is built on Windows, so every phase is checked there.
4. **Dates and time zones.**
   - **What could go wrong:** "today" is local while times are stored in UTC. Month boundaries, the 90-day edge, daylight saving and tests run near midnight can all give off-by-one answers.
   - **How the plan handles it:**
     - Only `config.today()` and `config.now()` know the date.
     - The backend decides what's late, overdue and inside each window.
     - Backend tests fix the date with `ACCOUNTABLE_TODAY` and cover boundary days.
     - End-to-end tests compare the screen with what the API reports instead of working out dates themselves.
5. **The stage rules drift apart.**
   - **What could go wrong:** dragging, the Move to menu, the edit form and creating a deal could each apply the rules a little differently.
   - **How the plan handles it:**
     - One backend function applies them; the form only fills fields in.
     - The same rule tests run through both `PATCH` and `move`.
6. **Card order goes wrong.**
   - **What could go wrong:** an `after_id` from another column, hidden older Won and Lost cards, or two quick moves can scramble a column.
   - **How the plan handles it:**
     - The server checks `after_id`.
     - A column is renumbered in one transaction.
     - The frontend sends moves one at a time, and refreshes only after the last one.
     - Each case has a test.
7. **Reset while the app is running.**
   - **What could go wrong:** SQLite allows one writer at a time, so a reset and a save could collide.
   - **How the plan handles it:**
     - WAL mode and a 5-second busy timeout.
     - The reset is a single transaction.
     - The frontend refreshes when the window gets the focus back.
8. **Loading the sample data at the wrong time.**
   - **What could go wrong:** loading it into an emptied database would bring back data the user deleted.
   - **How the plan handles it:** only a database with no Alembic revision counts as new, and a test checks it.
9. **Speed budgets on a slow machine.**
   - **What could go wrong:** the timing tests fail because of the machine, not the code.
   - **How the plan handles it:**
     - The API is timed inside pytest, without a browser.
     - The end-to-end speed tests run last, after a warm-up.
     - When a budget fails, the query or render is fixed first, and the budget changes only with the student's agreement.
10. **The first page loads before the backend is ready.**
    - **What could go wrong:** on the first run, Python sets up and fills the database while the browser is already open.
    - **How the plan handles it:** the "Starting Accountable" state retries for 15 seconds.
11. **Breaking the offline promise.**
    - **What could go wrong:** a font, icon or script could quietly load from the internet.
    - **How the plan handles it:**
      - Fonts and icons are installed packages.
      - The end-to-end fixture fails any test whose page sends a request beyond localhost.
      - Only the first install needs the internet, for packages and Python 3.12.
12. **The look drifts from mockup 4.**
    - **What could go wrong:** shadcn/ui's defaults bring outlined inputs and cards, gray rings and their own palette.
    - **How the plan handles it:**
      - Restyle the pieces to the brand tokens as they're added.
      - Compare screenshots side by side in Phases 7 to 9.
13. **Tests bent to pass.**
    - **What could go wrong:** a test is changed to match broken code.
    - **How the plan handles it:**
      - A failing test is fixed in the code unless the test itself is wrong.
      - Every test changed after it first passes is named, with the reason, in `docs/STATUS.md`.

## Proof

`npm test` runs all of the tests below and fails if any test fails. Backend tests each use a copy of a freshly migrated database in a temporary folder, with the date fixed by `ACCOUNTABLE_TODAY`. End-to-end tests use their own database and ports, so they never touch your data.

### Backend unit tests (pytest, `backend/tests/`)

- **`test_startup.py`**
  - A new database is migrated and gets the sample data.
  - An emptied database stays empty after a restart.
  - Records saved through one app instance are there in a new one on the same file.
- **`test_organizations.py`**
  - Add, with the name required and at most 200 characters, and `https://` added to a website.
  - Read with its contacts and deals, update, and 404 for a missing one.
  - Search by name, website and industry, ignoring case, with `%` and `_` matched literally.
  - Sort every column both ways, and 422 for an unknown sort.
  - Pages of 50 with the right total.
  - Delete keeps its contacts and deals with no organization, and the delete-impact counts are right.
  - The industries list has no repeats.
- **`test_contacts.py`**
  - Email must look like an email.
  - The status filter and its counts.
  - Search by organization name.
  - Delete keeps their deals with no main contact and deletes their activities, and the delete-impact counts are right.
- **`test_deals.py`**
  - New deal defaults: the usual probability, a close date 30 days ahead, the top of its column.
  - Value from 0 to 1,000,000,000.
  - The stage filter and counts, and sorting by expected revenue.
  - Late flag and days late, and no Late flag on Won and Lost.
  - An update that changes the stage, without and then with a probability and close date: the usual probability or the one sent, today's close date for Won and Lost or the one sent, the main contact becomes a customer on Won, one stage-change entry, the furthest stage, the top of the new column.
  - An update without a stage change keeps a hand-set probability.
  - Leaving Won keeps the close date.
  - Creating at Won makes the contact a customer.
  - A contact's status never goes down by itself.
  - Deleting a deal deletes its activities and stage changes and leaves the contact's status alone.
- **`test_activities.py`**
  - Logged on exactly one contact or deal.
  - Description required, "when" not in the future, and type checked.
  - Done only with a follow-up date.
  - Edit and delete.
  - Stage-change entries refuse edits and deletes.
  - The deal, contact and organization timelines, newest first, each entry naming its record.
  - A contact's timeline follows the deal's current main contact.
  - Paging with the cursor, with no repeats or gaps when an entry is added in between.
- **`test_dashboard.py`**, with a hand-built set of data on a fixed date:
  - Revenue won this month and last month.
  - 12 months of revenue and deals won, including months with none.
  - Win rate, open pipeline value and number, by stage, expected revenue and late deals.
  - The funnel's values, counts and shares: skipped stages count, and Lost doesn't.
  - Follow-up edges: yesterday is overdue; today and today + 7 are upcoming; today + 8 isn't shown; done ones are gone.
  - The 10 newest entries, with stage changes.
  - Run again on the last day of a month, the first day of a month, and a day in February.
- **`test_pipeline.py`**
  - The board has open deals, and closed deals inside 90 days only, checked at day 90 and day 91.
  - Order by position.
  - Board and column totals.
  - Late flags.
  - Moves to the top, and after a card, in another column.
  - Moves up and down within a column.
  - The order is the same when read again.
  - Moves apply the same rules as updates.
  - An `after_id` from another column gets a 422 and changes nothing.
  - Older Won and Lost cards keep their order around a move.
- **`test_seed.py`**
  - Counts within the spec's ranges.
  - Every status and every stage present.
  - Won deals in each of the last 12 months.
  - Won deals' contacts are customers.
  - Stage-change entries match each deal's path and furthest stage.
  - About 8 overdue and 10 upcoming follow-ups.
  - The same data twice on one day, and dates moved along on another day.
  - A reset removes added records.
  - Without `yes` nothing changes, and `--yes` skips the question.
  - A reset works while another connection has the database open.
- **`test_speed.py`**, with 3,000 records in each table:
  - A table page, a search and each sort answer in under 150 ms.
  - The pipeline and dashboard answers are timed and reported.

### Frontend unit tests (Vitest, beside the code)

- **`lib/format.test.ts`**
  - Money always with `$`, axis amounts like `$120K` and `$1.2M`.
  - Dates like `Dec 11, 2026`.
  - "2 hours ago", "Yesterday" and "Monday" within the last week, the full date after that.
  - "1 day late" and "3 days late".
- **`lib/stages.test.ts`:** order, open and closed stages, usual probabilities.
- **`features/pipeline/board.test.ts`**
  - Moving a card between and within columns.
  - Totals worked out again after a move.
  - Putting the board back after a failed move.
- **`lib/api.test.ts`:** a 422 becomes field errors, and a network failure becomes the "Couldn't reach Accountable" message.
- **`components/DataTable.test.tsx`**
  - A heading click sorts ascending, then descending, with `aria-sort`.
  - Enter on a row opens it.
  - "1–50 of 3,214", Previous and Next.
  - The no-match message with its clear button.
- **`components/SearchBox.test.tsx`:** `/` focuses it, and it waits until typing stops.
- **`components/DeleteDialog.test.tsx`**
  - The wording in spec 1.3 for each record type, with singular and plural counts.
  - Cancel has the focus.
  - The main button names the action.
- **`features/deals/DealForm.test.tsx`**
  - Picking a stage fills in its probability with the note.
  - Won and Lost fill in today's close date.
  - Hand edits made after picking are kept.
  - The required-field messages.
  - Picking a main contact fills in an empty organization.
- **`features/contacts/ContactsPage.test.tsx`:** the New button's label follows the status filter, and the new contact starts with that status.
- **`features/dashboard/DashboardPage.test.tsx`:** from a sample response: the three figures, the follow-up groups and counts, and the chart summaries.

### End-to-end tests (Playwright, `e2e/`)

Every test fails on any console error or warning, or any request beyond localhost.

- **`start.spec.ts`:** the app opens on the dashboard, and every page shows sample data.
- **`organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`**
  - Add a record, find it by searching, sort by a column, edit it and delete it.
  - Each delete dialog says what happens to linked records.
  - Changes are still there after a reload.
  - The contacts status filter and the deals stage filter.
  - "New lead" from the Leads filter.
  - Record pages link to each other.
- **`persistence.spec.ts`**
  - Add records, restart the backend, and they're still there.
  - Run the reset, and the sample data is back without them.
- **`pipeline.spec.ts`**
  - Drag a card with the mouse to another column: the deals table shows its new stage and probability.
  - Drag within a column, reload, and the order holds.
  - The same with the keyboard: Space, arrows, Space, and Esc to cancel.
  - Column and board totals change straight away.
  - The Move to menu moves a card.
  - Adding in a column starts the deal at that stage.
  - Late tags show.
  - The Won and Lost links open the filtered deals table.
  - Dragging to Won makes the main contact a customer and adds to this month's revenue.
- **`timelines.spec.ts`**
  - Log a call with a follow-up on a contact and a note on a deal: both appear newest first in their own timelines, the organization's and the contact's roll-ups.
  - The follow-up appears on the dashboard, and marking it done removes it.
  - A stage change appears in the timeline.
  - Edit and delete an activity.
- **`dashboard.spec.ts`**
  - The figures on screen match the API's.
  - Marking a deal won raises revenue won this month.
  - A new follow-up appears in its group.
- **`accessibility.spec.ts`**
  - axe finds no contrast or labelling failures on any page or open dialog.
  - Adding, editing and deleting a contact works with the keyboard alone.
  - `/` focuses the search box.
- **`speed.spec.ts`** (the `speed` project, after loading 3,000 records in each table)
  - The board appears within 2 seconds.
  - Search results show within 500 ms of the last keystroke.
  - A drag updates the totals straight away.

### Success criteria to tests

| Criterion in `docs/intent.md` | Proved by |
| --- | --- |
| 1. One command, lands on the dashboard | `start.spec.ts`, `test_startup.py`, by hand on a fresh clone |
| 2. Add, find, sort, edit, delete, kept, reset | The three table files, `persistence.spec.ts`, `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_seed.py` |
| 3. Status filter and linked records | `contacts.spec.ts`, the record page tests in the table files |
| 4. Pipeline | `pipeline.spec.ts`, `test_pipeline.py`, `features/pipeline/board.test.ts` |
| 5. Timelines and follow-ups | `timelines.spec.ts`, `test_activities.py` |
| 6. Dashboard figures | `dashboard.spec.ts`, `test_dashboard.py` |
| 7. Look and brand | By hand, against mockup 4 and the brand skill |
| 8. Speed with a few thousand records | `speed.spec.ts`, `test_speed.py` |
| 9. Keyboard and contrast | `accessibility.spec.ts`, keyboard steps in `pipeline.spec.ts` |
| 10. Used end to end in a browser | By hand, and the console check in every end-to-end test |

### By hand

- On a fresh clone: `npm run dev` installs, starts and opens the dashboard.
- Ctrl+C stops both servers.
- `npm run seed` resets the data.
- Every section and action in the intent's success criteria works in Chrome, the way a salesperson would use them.
- The dashboard and pipeline match mockup 4 side by side, and the other pages follow the spec and the brand.
