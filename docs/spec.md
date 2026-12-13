# Spec: the Accountable MVP

What we're building is in `docs/intent.md`. This spec covers how it works and how it looks, in enough detail to plan and build from. Where the two disagree, the intent wins, except where an answer to a concern below says otherwise.

## Concerns

Each concern has been answered, and the rest of this spec follows the answers.

1. **Two brand colors fail WCAG AA with white text.** Success criterion 9 needs 4.5:1 contrast for normal-size text. Cerulean with white text measures 3.96:1, and Raspberry with white text 3.62:1 (Raspberry with Midnight text is worse, 3.34:1). Both pass only for large text (24px, or 18.7px bold). **Answer:** where they carry normal-size white text, such as a Delete button or a Late tag, use a darker shade: Cerulean `#0E789A` (5.0:1) and Raspberry `#C63A5C` (5.1:1). The brand shades stay for chart marks, dots and large figures. Sea Green, Marigold and Coral with Midnight text all pass (6.4, 7.5 and 5.1 to 1).
2. **Google Fonts needs the internet, but the app must work offline.** **Answer:** install the three fonts as npm packages (Fontsource), so the app serves them itself. `docs/TECH_STACK.md` says so too.
3. **Six stages and five brand colors.** The brand gives an order for five colors and keeps Raspberry for alerts. **Answer:** New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost gray. Raspberry is used only for late deals and overdue follow-ups.
4. **The Won and Lost columns keep growing.** After a year or two they hold most of the deals, and criterion 8 asks for a quick board with a few thousand. **Answer:** the Won and Lost columns show only deals closed in the last 90 days, each with a link to the rest in the Deals table. This differs from the intent, which puts every deal on the board. Long columns also draw only the cards on screen, so a column of thousands stays quick.
5. **The funnel needs each deal's history.** "How much value reaches each stage" can't be worked out from today's stages alone, because a deal lost at Proposal also passed through New and Qualified. **Answer:** each deal records the furthest stage it has reached. The funnel covers deals created in the last 12 months, and a deal that skipped a stage counts in the stages it skipped.
6. **"One command" assumes Node and uv are already installed.** **Answer:** Node 24 or later and uv are installed once by hand. After that, `npm run dev` installs everything else on its first run, sets up the database with the sample data and opens the dashboard in the browser. `README.md` stays as it is, so the steps go in `docs/STATUS.md`.
7. **The reset wipes every change.** **Answer:** `npm run seed` asks you to type `yes` first. It also works while the app is running: it empties and refills the tables rather than deleting the database file, which Windows won't allow while the file is open. A browser refresh then shows the sample data.
8. **Tables with a few thousand rows.** **Answer:** each table shows 50 rows a page, with "1–50 of 3,214" and Previous and Next, and the server does the searching and sorting. The intent doesn't mention pages.

Smaller decisions this spec makes:

- Changing a deal's stage in its edit form fills in the new stage's usual probability, and today's date as the close date for Won or Lost, before saving. Either can be changed before saving, and the values on screen are the ones saved.
- Every deal has a close date. A new deal starts with one 30 days ahead.
- Deal values are whole US dollars.
- An activity belongs to exactly one contact or one deal. Organizations don't have activities of their own; their timeline collects their contacts' and deals'.
- Stage-change entries can't be edited or deleted by hand. They're deleted along with their deal.
- An activity's "when" can't be later than now. Planned work goes in the follow-up date.
- Follow-up dates have no time of day. "Today" is the computer's own date.
- Picking a main contact on a deal fills in that contact's organization when the deal has none.
- New deals, and deals moved by their edit form or the Move to menu, go to the top of their column.
- A contact has a single Name field, as the intent lists it.
- Dates are shown US style, "Dec 11, 2026", to go with US dollars.

## 1. Requirements

### 1.1 Who and where

- One salesperson uses Accountable every day on their own laptop or desktop computer.
- It runs locally, with no sign-in and no internet connection, in a current version of Chrome, Edge, Firefox or Safari.
- It's designed for screens 1280 to 1920 pixels wide and stays usable at 1024. Light mode only.

### 1.2 Records

Every record also keeps the time it was created and last changed.

**Organization**

| Field | Required | Rules |
| --- | --- | --- |
| Name | Yes | Up to 200 characters |
| Website | No | Shown as a link. `https://` is added if it's left out |
| Industry | No | Free text, suggesting industries already in use |
| Notes | No | Up to 5,000 characters |

**Contact**

| Field | Required | Rules |
| --- | --- | --- |
| Name | Yes | Up to 200 characters |
| Email | No | Must look like an email address |
| Phone | No | Free text |
| Job title | No | Up to 200 characters |
| Organization | No | One organization |
| Status | Yes | Lead, Qualified or Customer. Starts as Lead, or as the status the table is filtered by |

**Deal**

| Field | Required | Rules |
| --- | --- | --- |
| Name | Yes | Up to 200 characters |
| Organization | No | One organization |
| Main contact | No | One contact |
| Stage | Yes | New, Qualified, Proposal, Negotiation, Won or Lost. Starts as New, or the column it's added in |
| Value | Yes | Whole US dollars, 0 to 1,000,000,000 |
| Probability of close | Yes | Whole percent, 0 to 100. Starts at the stage's usual probability |
| Close date | Yes | Starts 30 days from today |

**Activity**

| Field | Required | Rules |
| --- | --- | --- |
| Type | Yes | Note, Call or Email |
| Related to | Yes | One contact or one deal, set by where it's logged |
| Description | Yes | Up to 5,000 characters |
| When | Yes | Date and time, starting at now. Not later than now |
| Follow-up date | No | Any date |
| Done | No | Only for activities with a follow-up date |

### 1.3 Rules

**Stages**

- The stages, in order, are New, Qualified, Proposal, Negotiation, Won and Lost. The first four are open. Won and Lost are closed.
- A deal's stage changes when its card is dragged, when its card's Move to menu is used, or when its edit form is saved with another stage.
- Every stage change:
  - sets the probability of close to the new stage's usual one: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. In the edit form this happens as soon as the stage is picked, so it can still be changed before saving.
  - sets the close date to today when the new stage is Won or Lost. Moving a deal out of Won or Lost leaves its close date as it is.
  - makes the main contact a Customer when the new stage is Won. A contact's status never goes down by itself.
  - adds an entry such as "Moved from Proposal to Negotiation" at that moment, which shows in the deal's timeline, its main contact's and its organization's, and in the dashboard's recent activity.
  - updates the deal's furthest stage, the latest of New to Won it has ever been at. Lost doesn't count.
- A probability set by hand is kept until the next stage change.
- A deal is **late** when it's open and its close date is before today. A late deal shows a Late tag with the days late in the Deals table, on its pipeline card and on its page.

**Card order**

- Each deal has a place in its stage's column. A card dropped anywhere in a column stays exactly there, including after a refresh and a restart.
- New deals go to the top of their column. So do deals moved by the edit form or the Move to menu.

**Won and Lost on the board**

- The Won and Lost columns show only deals with a close date in the last 90 days, or later. A deal dragged into either column gets today's close date, so it stays in view.
- Older won and lost deals stay in the Deals table and on their own pages. Changing a closed deal's close date to more than 90 days ago takes its card off the board.
- The Won and Lost columns' totals cover the cards they show.

**Follow-ups**

- An activity with a follow-up date that isn't done is a follow-up.
- It's **overdue** when its date is before today, and **upcoming** when its date is today or in the next 7 days.
- Marking it done takes it off the dashboard. It stays in its timeline, marked done. Marking it not done brings it back.

**Deleting**

Deleting always asks first in a dialog that says what happens to the linked records, with counts:

- An organization: "Delete Northwind Supply? Its 4 contacts and 3 deals stay in Accountable with no organization."
- A contact: "Delete Maria Chen? The 2 deals where Maria Chen is the main contact stay, with no main contact. The 6 activities logged on Maria Chen are deleted."
- A deal: "Delete Fleet tracking rollout? The 9 activities logged on this deal are deleted, including its stage changes."
- An activity: "Delete this call?"

Deleting a deal doesn't change its contact's status.

**Timelines**

Every timeline lists its entries newest first by their "when", 50 at a time with "Show older" for the rest.

- A deal's timeline: its activities and its stage changes.
- A contact's timeline: their activities, and the activities and stage changes of the deals where they're the main contact now.
- An organization's timeline: the activities of its contacts, and the activities and stage changes of its deals.

Entries from another record name it, for example "Call on Fleet tracking rollout".

**Saving**

- A change is written to the database before the screen says it's saved.
- The app fills the database with the sample data only when the database is new. Every later start shows every change made before.

### 1.4 Dashboard figures

"This month" is the calendar month that today falls in. "The last 12 months" are this month and the 11 before it. Deals count as won in the month of their close date.

| Figure | How it's worked out |
| --- | --- |
| Revenue won this month | Total value of Won deals with a close date this month, compared with last month |
| Revenue won by month (line chart) | Total value of Won deals by month of close date, over the last 12 months |
| Deals won by month (bar chart) | Number of Won deals by month of close date, over the last 12 months |
| Win rate | Won deals divided by Won plus Lost deals, by close date in the last 12 months |
| Open pipeline | Total value and number of open deals |
| Open pipeline by stage | Total value of open deals at each of New, Qualified, Proposal and Negotiation |
| Expected revenue | Total of value times probability of close, over open deals |
| Late deals | Number of late deals |
| Sales funnel | For deals created in the last 12 months: for each of New, Qualified, Proposal, Negotiation and Won, the total value and number of deals whose furthest stage is that one or later, and the share of the stage before |
| Follow-ups | Overdue and upcoming follow-ups, oldest date first, with how many of each |
| Recent activity | The 10 newest timeline entries across everything, with stage changes |

Every figure comes from the database when the dashboard opens, so it reflects a deal just marked won or a follow-up just logged.

### 1.5 Tables

The Organizations, Contacts and Deals tables each have:

- a search box, which matches as you type, ignoring case
- columns that sort by clicking their headings, first ascending, then descending
- a New button
- Edit and Delete buttons on each row. Clicking a row, or pressing Enter on it, opens the record's page.
- 50 rows a page, with "1–50 of 3,214", Previous and Next
- a message when nothing matches, with a button to clear the search

| Table | Columns | Search matches | Sorted at first by |
| --- | --- | --- | --- |
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, website, industry | Name |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, email, phone, job title, organization name | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected, Close date | Name, organization name, main contact's name | Name |

The Contacts table also has a status filter: All, Leads, Qualified and Customers, each with its count. With a filter on, the New button names it ("New lead", "New customer") and the new contact starts with that status.

The Deals table has a stage filter: All, Open, Won and Lost, each with its count. The filter is part of the page's address (`/deals?stage=won`), so the pipeline's Won and Lost columns can link to it.

### 1.6 Sample data

The business sells a general mix of B2B products and services: equipment, supplies, software licenses, installation, maintenance contracts, training and consulting. All dates are set relative to the day the data is loaded. The data comes out the same every time it's loaded on the same day.

- **About 24 organizations** across 8 industries: Manufacturing, Healthcare, Retail, Logistics, Construction, Education, Hospitality and Financial services. Each has a website, and most have notes.
- **About 70 contacts:** about 30 leads, 15 qualified and 25 customers, with realistic names, job titles, emails and phone numbers. A few have no organization.
- **About 90 deals,** valued between $2,000 and $150,000, mostly $8,000 to $60,000:
  - about 35 open across New to Negotiation, with close dates over the next 4 months and 5 running late
  - about 40 won, spread over the last 12 months with at least one in every month and a gentle upward trend, including some this month
  - about 15 lost
  - a couple with no organization or no main contact
  - every main contact of a won deal is a customer, and every deal's stage-change entries match the stages it has been through
- **About 300 activities** over the last 90 days, as notes, calls and emails on contacts and deals, with descriptions that read like a real salesperson's notes. About 8 follow-ups are overdue, about 10 are upcoming, some are further out and some are done.

### 1.7 Running and resetting

- `npm run dev` starts the backend and the frontend together and opens the dashboard in the browser. On the first run it also installs the npm and Python packages and creates the database with the sample data.
- `npm run seed` asks you to type `yes`, then replaces all the data with the sample data. `npm run seed -- --yes` skips the question, for scripts and tests.
- `npm test` runs every unit and end-to-end test, and fails if any test fails. The tests use a database of their own.
- `docs/STATUS.md` says how to install Node and uv, and how to start, reset and test the app.

### 1.8 Quality

- **Speed, with 3,000 records in each table:** the API answers a table page or a search in under 150 ms. Search results show within 500 ms of the last keystroke. The pipeline board first appears within 2 seconds. A dropped card's totals change straight away, without waiting for the server.
- **Keyboard:** every form, table, dialog, menu and the pipeline board can be used with the keyboard alone, with a visible focus ring.
- **Contrast:** all text meets WCAG AA, 4.5:1, or 3:1 for large text.
- **Errors:** if a save fails, the screen goes back to how it was and says what went wrong. The browser's console shows no errors or warnings in normal use.

## 2. Design

### 2.1 Brand applied

The brand skill is the source. This is how it maps onto the app.

**Fonts,** served by the app itself:

- Instrument Sans for headings, labels and body text: 28px semibold page titles, 18px semibold panel titles, 14px body and table text, 12px medium labels.
- JetBrains Mono for money, counts, percentages, dates in tables and IDs, with tabular figures so columns line up. The dashboard's three main figures are 34px JetBrains Mono semibold, and each pipeline column's value is 20px.
- Instrument Serif for accents only: the date beside the dashboard's title and the headline of empty states.

**Colors**

| Role | Color | Use |
| --- | --- | --- |
| Page | `#F0F4F5` | Page background |
| Panel | `#FFFFFF` | Panels, cards, dialogs, tables |
| Ink | Midnight `#073B4C` | Body text and headings (12.1:1 on white, 10.9:1 on the page), and the current section in the top bar, with white text |
| Muted ink | `#52707B` | Secondary text, axis labels, placeholders (5.3:1 on white, 4.8:1 on the page) |
| Primary | Sea Green `#06D6A0`, Midnight text | Main buttons, the wordmark's mark, single-series charts |
| Primary text | `#037E5E` | Sea Green as text, and chart lines |
| Information | Cerulean `#118AB2` | Focus ring, information marks |
| Link | `#0E789A` | Links, and Cerulean fills with small white text |
| Alert | Raspberry `#EF476F` | Late and overdue marks, large figures |
| Alert text | `#C63A5C` | Late tags, overdue dates, error messages, Delete buttons with white text |
| Secondary | Marigold `#FFC145`, Midnight text | Second chart series, Qualified |
| Tertiary | Coral `#F78C6B`, Midnight text | Third chart series, Proposal |

**Stage colors,** used as a dot or a short bar beside the stage's name, never as the only sign of the stage:

| Stage | Color |
| --- | --- |
| New | Sea Green `#06D6A0` |
| Qualified | Marigold `#FFC145` |
| Proposal | Coral `#F78C6B` |
| Negotiation | Cerulean `#118AB2` |
| Won | Midnight `#073B4C` |
| Lost | Gray `#8FA3AA` |

**Contact status chips:** a light tint of the color with text in its darker shade: Lead in Cerulean, Qualified in Marigold, Customer in Sea Green.

**Shapes and surfaces**

- Panels are white, rounded 18px and have no outline. They sit flat on the page with no shadow. The top bar and the pipeline's cards have a faint shadow, and a card being dragged a deeper one. No border on one edge of a panel, and no line across the top of the page.
- The pipeline's stage headings are rounded 16px and its cards 12px. Buttons and inputs are rounded 10px. Chips and tags are fully rounded.
- Spacing is on a 4px grid. Pages have 24px of padding at the sides, and panels 24px.
- Table rows are separated by a very light stripe on every other row and a tint on hover, instead of lines.
- Flat color everywhere. A chart may use one light, flat fill under its line, and no gradients.
- Icons from Lucide, 16 or 20px, in the ink color.

### 2.2 Formats

- Money always shows its currency: `$48,000`. Chart axes shorten large amounts: `$120K`, `$1.2M`. Money fields are labelled "Value (USD)".
- Dates: `Dec 11, 2026`. Within the last week, timeline and recent activity show "2 hours ago", "Yesterday" or "Monday".
- Percentages: `50%`.
- Counts and figures in JetBrains Mono, right-aligned in tables.

### 2.3 App shell

- A top bar runs across every page: a white panel set 12px in from the edges, which stays in place when the page scrolls.
- At its left is the Accountable wordmark: "Accountable" in Instrument Sans bold beside a small Sea Green mark. Then come the five sections, Dashboard, Organizations, Contacts, Deals and Pipeline, with the current one in a Midnight pill with white text. At its right is a New deal button.
- Each page has a title, a short line of context where it helps, and its main action at the top right. On the dashboard and the pipeline, the main action is the top bar's New deal button.
- Each page has its own address, so the browser's back button and refresh work: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id` and `/pipeline`.

### 2.4 Screens

**Dashboard** (`/`)

The landing page. The title "Dashboard" has today's date beside it in Instrument Serif. Below it are a wide main column and, on the right, a 400px panel that stays in view as the page scrolls.

The main column, top to bottom:

1. One panel with the three main figures: Revenue won this month (with the number of deals so far and last month's total), Open pipeline (with the number of open deals and how many are late) and Expected revenue. Under them, Open pipeline by stage: one bar split into New, Qualified, Proposal and Negotiation by value, each part showing its rounded amount, with the stage names in a legend below.
2. Revenue won by month as a line chart across the full width, with the highest month and this month so far labelled. Hovering or focusing a month shows its figures.
3. Deals won by month as a bar chart, with the win rate and the numbers won and lost under it, beside the sales funnel. The funnel has one bar per stage from New to Won, in the stage's color, shrinking from stage to stage. Each bar is labelled with its value and number of deals, with a line between bars such as "88% reached Qualified".

The panel on the right:

- Follow-ups: the number overdue, in Raspberry, and the number due in the next 7 days, then the follow-ups themselves, grouped as Overdue, Today and Next 7 days. Each has a checkbox to mark it done, its description, its type, the record it's on (a link) and its date.
- Recent activity, under the follow-ups: each entry's icon, text, record and time.

Empty states, for example when a follow-up list is empty: "Nothing due in the next 7 days."

**Organizations, Contacts and Deals** (`/organizations`, `/contacts`, `/deals`)

- Title with the number of records, and the New button at the top right.
- A toolbar with the search box (placeholder "Search contacts") and, as a row of buttons, the status filter on Contacts and the stage filter on Deals.
- The table in a white panel, with the columns in 1.5. Stages show their dot and name, statuses their chip, late deals a Late tag and their close date in Raspberry text.
- Edit and Delete as icon buttons at the end of each row, named for screen readers ("Edit Northwind Supply").
- Pages below the table.

**Record pages** (`/organizations/:id`, `/contacts/:id`, `/deals/:id`)

- A header panel with the name, the key facts and the actions: Edit, Delete and, on contacts and deals, Log activity.
- Organization: website, industry and notes; its contacts and its deals in two compact lists; its timeline.
- Contact: email (a mail link), phone, job title, organization (a link) and status chip; the deals where they're the main contact; their timeline.
- Deal: stage, value, probability, expected revenue (value times probability), close date with the Late tag when late, organization and main contact (links); its timeline.
- The timeline sits in a panel with a form for a new activity at the top: Note, Call or Email as three buttons, the description, the "when" (set to now) and an optional follow-up date. Ctrl+Enter or Cmd+Enter saves it.
- Each timeline entry shows an icon for its type, the description, the time, the record it's on when it comes from another record, and its follow-up date with a Done checkbox. Activities have Edit and Delete in a small menu. Stage changes have neither.

**Pipeline** (`/pipeline`)

- Title with the board's totals: open pipeline value, expected revenue and number of open deals.
- Six columns side by side on the page background, one per stage. The board scrolls sideways when the screen is too narrow.
- Each column starts with a stage heading in its own panel:
  - the stage's dot and name, its number of deals, and a + button that opens the new deal form at that stage
  - its total value in large figures, and its expected revenue under it
  - for open stages, a thin bar in the stage's color showing the column's share of the open pipeline
- The Won and Lost headings are tinted instead of white and say "Closed in the last 90 days". Each of those two columns ends with a link, "All won deals" or "All lost deals", to the Deals table with that stage filter on.
- Each card is a white panel showing the deal's name, organization, value and close date, and its probability of close as a thin bar in the stage's color with the percentage beside it. A late deal shows its close date in Raspberry and a Late tag. Won and Lost cards are compact: name, value and close date.
- Clicking a card opens the deal. A Move to menu on each card moves it to another stage without dragging.
- When a card is dragged, it lifts and tilts slightly with a deeper shadow, and a Sea Green tinted gap opens where it will land. When it's dropped, the totals change straight away, and if the save fails, the card goes back with a message saying so.
- Long columns draw only the cards on screen.

### 2.5 Forms, dialogs and messages

- New and Edit open a dialog titled "New deal" or "Edit deal". Labels sit above their fields. The first field has the focus. Esc or Cancel closes the dialog, and the focus goes back to the button that opened it.
- Organization and contact fields are searchable pickers with a "No organization" or "No main contact" choice.
- In the deal form, picking a stage fills in its usual probability, and for Won or Lost today's close date, with a short note under the field: "Set to Proposal's usual 50%".
- Required fields are marked "Required". Errors appear under their field in Raspberry text when you leave it or try to save: "Enter a name", "Enter an email address like name@company.com".
- The Save button names the record: "Save deal". The delete dialog's main button names the action, "Delete organization", in dark Raspberry with white text, and Cancel has the focus when it opens.
- After saving or deleting, a short message shows at the bottom of the screen for a few seconds: "Deal saved", "Contact deleted".
- If the server can't be reached: "Couldn't reach Accountable. Check it's still running, then try again."
- Labels are short and plain, with no jargon and no exclamation marks.

### 2.6 Keyboard and screen readers

- Tab moves through every control in reading order, with a 2px Cerulean focus ring set off from the control.
- On a table page, `/` goes to the search box.
- Table headings are buttons that say how the column is sorted.
- Dialogs keep the focus inside them until they close.
- On the pipeline, Space picks up the focused card, the arrow keys move it within and between columns, Space drops it and Esc puts it back. Each step is announced to screen readers.
- Charts have a text summary and their figures in a table that screen readers can reach.

## 3. Technical design

### 3.1 How it fits together

- The React frontend, built with Vite, gets all its data from the backend's JSON API under `/api`. In development, Vite passes `/api` on to the backend, so the browser talks to one address.
- The FastAPI backend keeps the data in one SQLite file, `data/accountable.db`, which isn't committed. It uses SQLAlchemy Core with no raw SQL, and Alembic for changes to the tables. On start it brings the tables up to date, and fills them with the sample data if the database is new.
- The backend does the searching, sorting, paging, dashboard figures, stage rules and timelines, so the rules live in one place and are tested with pytest. It also decides what's late and overdue, so there's one "today".
- The frontend updates the board straight away when a card is dropped and puts it back if the save fails.

### 3.2 Libraries

**Frontend:** React 19, React Router, TanStack Query (data loading and caching), TanStack Table (tables, with the server doing the sorting and paging), React Hook Form with Zod (forms and validation), Radix UI through shadcn/ui components (dialogs, menus, pickers), Tailwind CSS, Recharts (charts), @hello-pangea/dnd (the pipeline's drag and drop, with keyboard dragging and screen reader announcements) with react-window (drawing only the cards on screen), date-fns (dates), Sonner (messages), Lucide (icons) and Fontsource (fonts).

**Backend:** FastAPI, Uvicorn, SQLAlchemy 2 Core, Alembic, Pydantic 2 and Faker (people's names in the sample data).

**Tools:** concurrently (runs the backend and the frontend together), Vitest with Testing Library, pytest with FastAPI's test client, Playwright Test with the installed Google Chrome, and axe-core for Playwright (accessibility checks).

### 3.3 Folders

```
package.json            npm scripts; frontend/ is a workspace
pyproject.toml, uv.lock Python project
backend/accountable/    FastAPI app: settings, tables, rules, routers, sample data
backend/migrations/     Alembic
backend/tests/          pytest
frontend/src/           app shell, API client, one folder per section, shared UI
e2e/                    Playwright tests and their config
scripts/                first-run setup and test helpers
data/                   the database (not committed)
```

### 3.4 Data model

Foreign keys are switched on for every SQLite connection, and the database runs in WAL mode so a reset can happen while the app is running.

**organizations:** id, name, website, industry, notes, created_at, updated_at

**contacts:** id, name, email, phone, job_title, organization_id (set to empty when the organization is deleted), status (`lead`, `qualified` or `customer`), created_at, updated_at

**deals:** id, name, organization_id (set to empty when the organization is deleted), contact_id (set to empty when the contact is deleted), stage (`new`, `qualified`, `proposal`, `negotiation`, `won` or `lost`), value (whole dollars), probability (0 to 100), close_date, position (its place in its column), furthest_stage, created_at, updated_at

**activities:** id, type (`note`, `call`, `email` or `stage_change`), contact_id (deleted with the contact), deal_id (deleted with the deal), with exactly one of the two set; description, from_stage and to_stage (stage changes only), happened_at, follow_up_date, done, created_at, updated_at

Indexes: deals by stage and position; contacts and deals by organization; deals by contact; activities by contact, by deal, by happened_at, and by follow-up date and done; and the name columns, for sorting.

Times are stored in UTC and shown in the computer's time zone. Close dates and follow-up dates are plain dates.

### 3.5 API

All JSON, under `/api`. Lists return `{items, total, page, page_size}`. Validation errors return 422 with a message for each field, shown under that field. A missing record returns 404.

| Method and path | What it does |
| --- | --- |
| `GET /api/dashboard` | Every dashboard figure in one response |
| `GET /api/organizations?q=&sort=&dir=&page=&page_size=` | One page of organizations, searched and sorted |
| `POST /api/organizations` | Add an organization |
| `GET /api/organizations/{id}` | An organization with its contacts and deals |
| `PATCH /api/organizations/{id}` | Change an organization |
| `DELETE /api/organizations/{id}` | Delete an organization |
| `GET /api/organizations/{id}/delete-impact` | The counts the delete dialog shows |
| `GET /api/organizations/{id}/timeline?before=&limit=` | The timeline, 50 entries at a time |
| Contacts and deals | The same routes under `/api/contacts` (with `&status=`) and `/api/deals` (with `&stage=open`, `won` or `lost`) |
| `POST /api/deals/{id}/move` | Move a deal to a stage and a place: `{stage, after_id}`, where `after_id` is the card it now sits below, or empty for the top |
| `GET /api/pipeline` | Every open deal, and the Won and Lost deals closed in the last 90 days, as cards by stage in order, with the board's and each column's totals |
| `POST /api/activities` | Log an activity on a contact or a deal |
| `PATCH /api/activities/{id}` | Change an activity or mark it done |
| `DELETE /api/activities/{id}` | Delete an activity |

Each list accepts only its own columns for `sort`. Moving a card renumbers its column in one transaction.

### 3.6 Commands and settings

- `npm run dev`: first-run setup (npm packages if missing, `uv sync`), then the backend on port 8000 and the frontend on port 5173, together, opening the browser. `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT` change the ports.
- `npm run seed`: resets the data, after asking.
- `npm test`: backend tests, frontend tests, then end-to-end tests, stopping with a failure if any fail.
- `ACCOUNTABLE_DB_PATH` points the backend at another database file. The tests use a fresh one in a temporary folder.
- `ACCOUNTABLE_TODAY` fixes the backend's date, so the backend tests give the same answers on any day.

### 3.7 How each success criterion is tested

| Criterion | Proof |
| --- | --- |
| 1. Starts with one command and lands on the dashboard | End-to-end: a fresh database opens on the dashboard with sample data on every page. By hand: `npm run dev` on a fresh copy of the repo |
| 2. Add, search, sort, edit, delete, kept after refresh and restart, reset | End-to-end for each table, including a reload and a backend restart. pytest for the delete rules, search, sorting, paging and the reset |
| 3. Status filter and linked records | End-to-end: the filter's counts and rows, and each record page's links |
| 4. Pipeline | End-to-end: drag with the mouse and with the keyboard, between columns and within one; the order after a reload; the totals; adding in a column; Late tags; the links from Won and Lost to the Deals table. pytest for the move rules and positions, and for Won and Lost showing only the last 90 days |
| 5. Timelines and follow-ups | pytest for roll-ups and order. End-to-end: log an activity with a follow-up, see it in the timeline and on the dashboard, mark it done |
| 6. Dashboard figures | pytest: every figure against a known set of data on a fixed date. End-to-end: mark a deal won and see this month's revenue and the contact's status change |
| 7. Look and brand | By eye, against the chosen mockup and the brand, with screenshots of every page |
| 8. Speed with a few thousand records | pytest: API timings with 3,000 rows in each table. End-to-end: the board and a search with 3,000 deals, within the budgets in 1.8 |
| 9. Keyboard and contrast | End-to-end: add, edit and delete with the keyboard alone, and an axe-core scan of every page with no contrast or labelling failures |
| 10. Used end to end in a browser | A person, by hand. Every end-to-end test also fails on any console error |

Frontend unit tests cover the formats, the deal form's stage behavior, the board's totals after a move, and the delete dialog's wording.

## 4. Not in the MVP

As the intent says: sign-in, user accounts or several users; dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## 5. Chosen mockup

**Mockup 4**, `docs/mockups/4-chosen.html`, with its screenshots `4-chosen-dashboard.png` and `4-chosen-pipeline.png`. It was chosen on Dec 12, 2026, from three mockups, and puts mockup 3's pipeline into mockup 2's top bar and dashboard.

- **From mockup 2, the top bar and the dashboard:** follow-ups and recent activity in a panel on the right, the three main figures with the open pipeline split by stage, the full-width revenue chart, and the funnel with the share that reached each stage.
- **From mockup 3, the pipeline:** a heading panel on each column with its share of the open pipeline, white cards on the page background with a probability bar, and compact Won and Lost cards.

Mockup 4 is the one to build from and to compare the app with. Mockups 1 to 3 stay in `docs/mockups/` for reference. All four use the same sample figures, from `docs/mockups/shared.js`, as of Friday, Dec 11, 2026.
