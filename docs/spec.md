# Spec: Accountable

This describes Accountable as it is today: the problem it solves, what it does, how it looks and how it's built.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections, described in 2.4:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with, including leads and customers.
- **Deals**: the potential sales.
- **Pipeline**: the deals as cards on a board, one column per stage.

## 1. Requirements

### 1.1 Who and where

- One salesperson at a small business that sells a mix of B2B products and services uses Accountable every day on their own laptop or desktop computer. The rest of the sales team joins later.
- It runs locally, with no sign-in and no internet connection, in a current version of Chrome, Edge, Firefox or Safari. No other systems are involved.
- It's designed for screens 1280 to 1920 pixels wide and stays usable at 1024.
- It has a light mode, the default, and a dark mode, switched with a toggle in the top bar (2.3).
- It's built with the stack in `docs/TECH_STACK.md`.

### 1.2 Records

Every record also keeps the time it was created and last changed.

**Organization:** a company we do business with. It has many contacts and many deals.

| Field | Required | Rules |
| --- | --- | --- |
| Name | Yes | Up to 200 characters |
| Website | No | Shown as a link. `https://` is added if it's left out |
| Industry | No | Free text, suggesting industries already in use |
| Notes | No | Up to 5,000 characters |

**Contact:** a person we deal with. A lead is a contact with the Lead status, so there's no separate list of leads. A contact has a single Name field.

| Field | Required | Rules |
| --- | --- | --- |
| Name | Yes | Up to 200 characters |
| Email | No | Must look like an email address |
| Phone | No | Free text |
| Job title | No | Up to 200 characters |
| Organization | No | One organization |
| Status | Yes | Lead, Qualified or Customer. Starts as Lead, or as the status the table is filtered by |

**Deal:** a potential sale. Every deal has a close date: the expected one while it's open, the actual one once it's Won or Lost.

| Field | Required | Rules |
| --- | --- | --- |
| Name | Yes | Up to 200 characters |
| Organization | No | One organization |
| Main contact | No | One contact |
| Stage | Yes | New, Qualified, Proposal, Negotiation, Won or Lost. Starts as New, or the column it's added in |
| Value | Yes | Whole US dollars, 0 to 1,000,000,000 |
| Probability of close | Yes | Whole percent, 0 to 100. Starts at the stage's usual probability |
| Close date | Yes | Starts 30 days from today |

**Activity:** something that happened, or needs to happen, with a contact or deal. It belongs to exactly one contact or one deal. Organizations don't have activities of their own; their timeline collects their contacts' and deals'.

| Field | Required | Rules |
| --- | --- | --- |
| Type | Yes | Note, Call or Email |
| Related to | Yes | One contact or one deal, set by where it's logged |
| Description | Yes | Up to 5,000 characters |
| When | Yes | Date and time, starting at now. Not later than now: planned work goes in the follow-up date |
| Follow-up date | No | Any date |
| Done | No | Only for activities with a follow-up date |

### 1.3 Rules

**Stages**

- The stages, in order, are New, Qualified, Proposal, Negotiation, Won and Lost. The first four are open. Won and Lost are closed.
- A deal's stage changes when its card is dragged, when its card's Move to menu is used, or when its edit form is saved with another stage.
- Every stage change:
  - sets the probability of close to the new stage's usual one: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. In the edit form this happens as soon as the stage is picked, so it can still be changed before saving, and the values on screen are the ones saved.
  - sets the close date to today when the new stage is Won or Lost. The edit form fills it in as soon as the stage is picked, in the same way. Moving a deal out of Won or Lost leaves its close date as it is.
  - makes the main contact a Customer when the new stage is Won. A contact's status never goes down by itself, and it can always be changed by hand.
  - adds an entry such as "Moved from Proposal to Negotiation" at that moment, which shows in the deal's timeline, its main contact's and its organization's, and in the dashboard's recent activity.
  - updates the deal's furthest stage, the latest of New to Won it has ever been at. Lost doesn't count. The funnel uses it to count a deal in every stage it reached, including after it was lost.
- A probability set by hand is kept until the next stage change.
- Stage-change entries are made only by Accountable. They can't be edited or deleted by hand, and they're deleted along with their deal.
- A deal is **late** when it's open and its close date is before today. A late deal shows a Late tag with the days late in the Deals table, on its pipeline card and on its page.

**Card order**

- Each deal has a place in its stage's column. A card dropped anywhere in a column stays exactly there, including after a refresh and a restart.
- New deals go to the top of their column. So do deals moved by the edit form or the Move to menu.

**Won and Lost on the board**

- The Won and Lost columns show only deals with a close date in the last 90 days, or later, so the board stays quick as closed deals pile up. A deal dragged into either column gets today's close date, so it stays in view.
- Older won and lost deals stay in the Deals table and on their own pages. Changing a closed deal's close date to more than 90 days ago takes its card off the board.
- The Won and Lost columns' totals cover the cards they show.

**Follow-ups**

- An activity with a follow-up date that isn't done is a follow-up.
- It's **overdue** when its date is before today, and **upcoming** when its date is today or in the next 7 days.
- Follow-up dates have no time of day. "Today" is the computer's own date.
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

- A change is written to the database before the screen says it's saved. Every change is still there after a browser refresh and after a restart.
- The app fills the database with the sample data only when the database is new. A database that has been emptied stays empty.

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
| Sales funnel | For deals created in the last 12 months: for each of New, Qualified, Proposal, Negotiation and Won, the total value and number of deals whose furthest stage is that one or later, and the share of the stage before, by value |
| Follow-ups | Overdue and upcoming follow-ups, oldest date first, with how many of each |
| Recent activity | The 10 newest timeline entries across everything, with stage changes |

Every figure comes from the database when the dashboard opens, so it reflects a deal just marked won or a follow-up just logged.

### 1.5 Tables

The Organizations, Contacts and Deals tables each have:

- a search box, which matches as you type, ignoring case
- columns that sort by clicking their headings, first ascending, then descending
- a New button
- Edit and Delete buttons on each row. Clicking a row, or pressing Enter on it, opens the record's page.
- 50 rows a page, with "1–50 of 3,214", Previous and Next. The server does the searching, sorting and paging.
- a message when nothing matches, with a button to clear the search

| Table | Columns | Search matches | Sorted at first by |
| --- | --- | --- | --- |
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, website, industry | Name |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, email, phone, job title, organization name | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected, Close date | Name, organization name, main contact's name | Name |

The Contacts table also has a status filter: All, Leads, Qualified and Customers, each with its count. With a filter on, the New button names it ("New lead", "New customer") and the new contact starts with that status.

The Deals table has a stage filter: All, Open, Won and Lost, each with its count.

A table's search, sort, page and filter are part of the page's address, so back and refresh work, and the pipeline's Won and Lost columns can link to the Deals table with a filter on (`/deals?stage=won`).

### 1.6 Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. The business sells a general mix of B2B products and services: equipment, supplies, software licenses, installation, maintenance contracts, training and consulting. All dates are set relative to the day the data is loaded, so it looks just as alive whenever the data is reset. The data comes out the same every time it's loaded on the same day.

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

- Node 24 or later and uv are installed once by hand, and gitleaks too for `npm run check` and for committing. After that, each command below works the same on Mac, Linux and Windows, and only the first run needs the internet, to install packages.
- `npm run dev` starts the backend and the frontend together and opens the dashboard in the browser. On the first run it also installs the npm and Python packages and creates the database with the sample data.
- `npm run seed` asks you to type `yes`, then replaces all the data with the sample data. It works while the app is running, and a browser refresh then shows the sample data. `npm run seed -- --yes` skips the question, for scripts and tests.
- `npm test` runs every unit and end-to-end test, and fails if any test fails, or if the unit tests cover less than 80% of the backend's or the frontend's lines. The tests use a database of their own.
- `npm run check` runs the formatters' and linters' checks, the type checks and a secret scan, then `npm test`, and fails if any of them fails. `npm run format` fixes the formatting.
- Each commit first formats the staged files and runs the lint, type and secret checks, without the tests.
- Each push to GitHub runs a secret scan, then `npm run check`, in GitHub Actions.
- How to install, start, reset and test the app belongs in `docs/STATUS.md`. `README.md` is the course's own guide and stays as it is.

### 1.8 Quality

- **Speed, with 3,000 records in each table:** the API answers a table page or a search in under 150 ms. Search results show within 500 ms of the last keystroke. The pipeline board first appears within 2 seconds. A dropped card's totals change straight away, without waiting for the server.
- **Keyboard:** every form, table, dialog, menu and the pipeline board can be used with the keyboard alone, with a visible focus ring.
- **Contrast:** all text meets WCAG AA, 4.5:1, or 3:1 for large text, in light and dark mode.
- **Errors:** if a save fails, the screen goes back to how it was and says what went wrong. The browser's console shows no errors or warnings in normal use.
- **Offline:** the app never loads anything from beyond the computer it runs on.

## 2. Design

### 2.1 Brand applied

The brand skill is the source, and it takes priority over any general design guidance. This is how it maps onto the app.

**Fonts,** installed as packages and served by the app itself, so it works with no internet connection:

- Instrument Sans for headings, labels and body text: 28px semibold page titles, 18px semibold panel titles, 14px body and table text, 12px medium labels.
- JetBrains Mono for money, counts, percentages, dates in tables and IDs, with tabular figures so columns line up. The dashboard's three main figures are 34px JetBrains Mono semibold, and each pipeline column's value is 20px.
- Instrument Serif for accents only: the date beside the dashboard's title and the headline of empty states.

**Colors**

Every color has a light value and a dark value. Light mode is the default. In brackets, a text color's contrast against the panel, then against the page, or a single figure for text on its own fill.

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| Page | `#F0F4F5` | `#04232E` | Page background |
| Panel | `#FFFFFF` | `#000000` | Panels, cards, dialogs, tables |
| Ink | Midnight `#073B4C` (12.1, 10.9) | Sea Mist `#CDD8DB` (14.4, 11.2) | Body text, headings and icons |
| Current item | Midnight, white text, Sea Mist count | Sea Mist, Midnight text (8.3), `#3E5C67` count (4.9) | The current section in the top bar, and the pressed filter button with its count |
| Muted ink | `#52707B` (5.3, 4.8) | `#8FA3AA` (8.0, 6.2) | Secondary text, axis labels, placeholders |
| Primary | Sea Green `#06D6A0`, Midnight text | The same | Main buttons, the wordmark's mark, single-series charts |
| Primary text | `#037E5E` (5.1, 4.6) | `#4FE0B8` (12.7, 9.9) | Sea Green as text, and chart lines |
| Information | Cerulean `#118AB2` | The same | Focus ring, information marks |
| Link | `#0E789A` (5.0, 4.6) | `#4DB6DB` (9.0, 7.0) | Links |
| Cerulean fill | `#0E789A`, white text | The same | Cerulean fills with small white text |
| Alert | Raspberry `#EF476F` | The same (5.8, 4.5) | Late and overdue marks, large figures |
| Alert text | `#C63A5C` (5.1, 4.6) | `#F47A96` (8.1, 6.3) | Overdue dates, error messages under fields |
| Alert fill | `#C63A5C`, white text | The same | Late tags, Delete buttons, error messages at the bottom of the screen |
| Secondary | Marigold `#FFC145`, Midnight text | The same | Second chart series, Qualified |
| Tertiary | Coral `#F78C6B`, Midnight text | The same | Third chart series, Proposal |

Cerulean and Raspberry are too light for small white text (3.96:1 and 3.62:1), so in both modes small white text sits on the darker `#0E789A` (5.0:1) and `#C63A5C` (5.1:1) shades instead. The brand shades stay for chart marks, dots and large figures. Sea Green, Marigold and Coral keep Midnight text in both modes, and all pass (6.4, 7.5 and 5.1 to 1). In dark mode, as the brand asks, colors used as text are lighter shades: Sea Green, Cerulean and Raspberry as text become `#4FE0B8`, `#4DB6DB` and `#F47A96`. Text on Sea Green, Marigold and Coral fills stays Midnight in dark mode, even though the ink turns Sea Mist.

**Other surfaces**

| Surface | Light | Dark |
| --- | --- | --- |
| Row stripes, fields, the activity form, hover on list items | `#F3F6F7` | `#0B1A1F` |
| Won and Lost stage headings | `#E7EEF0` | `#0A2B36` |
| Sea Green tint: table row hover, the pipeline's drop gap, stage-change icons | `#DDF7EF` | `#053A2D` |
| Field and checkbox outlines, at least 3:1 against the field | `#7A9098` | `#62808A` (4.2:1) |
| Chart grid lines | `#E3EAEC` | `#1A2F36` |
| The line that follows the pointer on the revenue chart | `#9DB0B6` | `#52707B` |
| The flat fill under the revenue chart's line | Sea Green at 10% | Sea Green at 14% |
| Menus and pickers | White | `#0E3644` |
| Tooltips, chart tooltips and messages at the bottom of the screen | Midnight, Sea Mist and white text | Sea Mist, Midnight text (8.3:1) |
| Dialog backdrop | Midnight at 40% | Black at 60% |

In dark mode, every text color meets 4.5:1 on every one of these surfaces. The lowest is muted ink on the Sea Green tint, at 4.8:1, then muted ink on menus and pickers, at 4.9:1.

**Stage colors,** used as a dot or a short bar beside the stage's name, never as the only sign of the stage. Raspberry is kept for late deals and overdue follow-ups, so no stage uses it. Midnight would disappear on the dark page, so in dark mode Won turns Sea Mist, and Lost a darker gray so the two stay apart.

| Stage | Light | Dark |
| --- | --- | --- |
| New | Sea Green `#06D6A0` | The same |
| Qualified | Marigold `#FFC145` | The same |
| Proposal | Coral `#F78C6B` | The same |
| Negotiation | Cerulean `#118AB2` | The same |
| Won | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Lost | Gray `#8FA3AA` | Gray `#6A8189` |

**Contact status chips:** in light mode, a light tint of the color with text in its darker shade: Lead in Cerulean, Qualified in Marigold, Customer in Sea Green. In dark mode, a dark tint with text in a lighter shade: Lead `#7CCBE6` on `#0B3341` (7.4:1), Qualified `#FFD27A` on `#3A2B05` (9.7:1) and Customer `#5FE3BE` on `#053A2D` (8.0:1).

**Shapes and surfaces**

- Panels are white in light mode and black in dark mode, rounded 18px, with no outline. They sit flat on the page with no shadow. The top bar and the pipeline's cards have a faint shadow, and a card being dragged a deeper one. In dark mode the shadows are black, so they barely show, and panels stand apart from the page by their color. Menus and pickers open over black panels, cards and dialogs, so in dark mode they take the lighter menu color instead of black. No border on one edge of a panel, and no line across the top of the page.
- The pipeline's stage headings are rounded 16px and its cards 12px. Buttons and inputs are rounded 10px. Chips and tags are fully rounded.
- Spacing is on a 4px grid. Pages have 24px of padding at the sides, and panels 24px.
- Table rows are separated by a faint stripe on every other row and a tint on hover, instead of lines.
- Flat color everywhere. A chart may use one faint, flat fill under its line, and no gradients.
- Icons from Lucide, 16 or 20px, in the ink color.

### 2.2 Formats

- Money always shows its currency: `$48,000`. Chart axes shorten large amounts: `$120K`, `$1.2M`. Money fields are labelled "Value (USD)".
- Dates are US style, to go with US dollars: `Dec 11, 2026`. Within the last week, timeline and recent activity show "2 hours ago", "Yesterday" or "Monday".
- Percentages: `50%`.
- Counts and figures in JetBrains Mono, right-aligned in tables.

### 2.3 App shell

- A top bar runs across every page: a panel set in from the edges, which stays in place when the page scrolls.
- At its left is the Accountable wordmark: "Accountable" in Instrument Sans bold beside a small Sea Green mark. Then come the five sections, Dashboard, Organizations, Contacts, Deals and Pipeline, with the current one in a pill in the current item color (2.1). At its right are the mode toggle and a New deal button.
- The mode toggle is a round icon button beside New deal: a Lucide moon in light mode and a sun in dark mode, in the ink color. Its name for screen readers says what it does: "Switch to dark mode" or "Switch to light mode".
  - Clicking it switches the whole app at once, charts included, with no reload.
  - Light mode is the default. The choice is kept in the browser and applied before the page first draws, so a dark page never flashes light. Each browser keeps its own choice, and resetting the data leaves it alone.
  - "Starting Accountable" and the message when the server can't be reached follow the mode too.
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
- The table in a panel, with the columns in 1.5. Stages show their dot and name, statuses their chip, late deals a Late tag and their close date in Raspberry text.
- Edit and Delete as icon buttons at the end of each row, named for screen readers ("Edit Northwind Supply").
- Pages below the table.

**Record pages** (`/organizations/:id`, `/contacts/:id`, `/deals/:id`)

- A header panel with the name, the key facts and the actions: Edit, Delete and, on contacts and deals, Log activity, which takes you to the form for a new activity. Deleting from a record page goes back to its table.
- Organization: website, industry and notes; its contacts and its deals in two compact lists; its timeline.
- Contact: email (a mail link), phone, job title, organization (a link) and status chip; the deals where they're the main contact; their timeline.
- Deal: stage, value, probability, expected revenue (value times probability), close date with the Late tag when late, organization and main contact (links); its timeline.
- The timeline sits in a panel with a form for a new activity at the top: Note, Call or Email as three buttons, the description, the "when" (set to now) and an optional follow-up date. Ctrl+Enter or Cmd+Enter saves it.
- Each timeline entry shows an icon for its type, the description, the time, the record it's on when it comes from another record, and its follow-up date with a Done checkbox. Activities have Edit and Delete in a small menu. Stage changes have neither.

**Pipeline** (`/pipeline`)

- Title with the board's totals: open pipeline value, expected revenue and number of open deals.
- Six columns side by side on the page background, one per stage, sharing the page's width with each at least 210px wide. The board fills the window's height, at least 480px, and each column scrolls its own cards. On a window too narrow for all six columns, the page scrolls sideways.
- Each column starts with a stage heading in its own panel:
  - the stage's dot and name, its number of deals, and a + button that opens the new deal form at that stage
  - its total value in large figures, and its expected revenue under it
  - for open stages, a thin bar in the stage's color showing the column's share of the open pipeline
- The Won and Lost headings are tinted (2.1) instead of panel-colored and say "Closed in the last 90 days". Each of those two columns ends with a link, "All won deals" or "All lost deals", to the Deals table with that stage filter on.
- Each card is a panel showing the deal's name on one line (a long name is cut short with an ellipsis, and the full name is in its tooltip and its name for screen readers), its organization or "No organization", its value and close date, and its probability of close as a thin bar in the stage's color with the percentage beside it. A late deal shows its close date in Raspberry and a Late tag. Won and Lost cards are compact: name, value and close date.
- Each card's height depends only on whether it's open or closed, and late or not, so long columns can draw only the cards on screen.
- Clicking a card opens the deal. A Move to button at each card's top right, shown when the card is hovered or the button has the focus, opens a menu that moves the deal to another stage without dragging.
- When a card is dragged, it lifts and tilts slightly with a deeper shadow, and a Sea Green tinted gap opens where it will land. When it's dropped, the totals change straight away, and if the save fails, the card goes back with a message saying so.

### 2.5 Forms, dialogs and messages

- New and Edit open a dialog titled "New deal" or "Edit deal". Labels sit above their fields. The first field has the focus. Esc or Cancel closes the dialog, and the focus goes back to the button that opened it.
- Organization and contact fields are searchable pickers with a "No organization" or "No main contact" choice.
- In the deal form, picking a stage fills in its usual probability, and for Won or Lost today's close date, with a short note under the field: "Set to Proposal's usual 50%", "Set to today". Picking a main contact fills in that contact's organization when the deal has none.
- Required fields are marked "Required". Errors appear under their field in Raspberry text when you leave it or try to save: "Enter a name", "Enter an email address like name@company.com".
- The Save button names the record: "Save deal". The delete dialog's main button names the action, "Delete organization", in dark Raspberry with white text, and Cancel has the focus when it opens.
- After saving or deleting, a short message shows at the bottom of the screen for a few seconds: "Deal saved", "Contact deleted".
- While the backend is starting, the app shows "Starting Accountable" and keeps trying for 15 seconds, since on the first run the browser can open before the backend is ready.
- If the server can't be reached: "Couldn't reach Accountable. Check it's still running, then try again."
- Labels are short and plain, with no jargon and no exclamation marks.

### 2.6 Keyboard and screen readers

- Tab moves through every control in reading order, with a 2px Cerulean focus ring set off from the control, in both modes (5.3:1 on a black panel, 4.1:1 on the dark page).
- On a table page, `/` goes to the search box.
- Table headings are buttons that say how the column is sorted.
- Dialogs keep the focus inside them until they close.
- On the pipeline, Space picks up the focused card, the arrow keys move it within and between columns, Space drops it and Esc puts it back. Enter opens the deal. Each step is announced to screen readers.
- Charts have a text summary and their figures in a table that screen readers can reach.

## 3. Technical design

### 3.1 How it fits together

- The React frontend, built with Vite, gets all its data from the backend's JSON API under `/api`. In development, Vite passes `/api` on to the backend, so the browser talks to one address.
- The FastAPI backend keeps the data in one SQLite file, `data/accountable.db`, which isn't committed. It uses SQLAlchemy Core with no raw SQL, and Alembic for changes to the tables. On start it brings the tables up to date, and fills them with the sample data if the database is new: one with no Alembic revision yet.
- The backend does the searching, sorting, paging, dashboard figures, stage rules and timelines, so the rules live in one place and are tested with pytest. It also decides what's late and overdue, so there's one "today": only `config.today()` and `config.now()` know the date.
- The stage rules are one function, `apply_stage_change` in `deals.py`. Moving a card, updating a deal and creating a deal at Won all go through it. When an update changes the stage and leaves out the probability or close date, the server fills them in. When it sends them, as the edit form does, they're kept.
- After any change, the frontend fetches again whatever is on screen, and it does the same when the window gets the focus back.
- The pipeline is the exception. A dropped card moves on the board straight away, the moves go to the server one at a time in order, and the board fetches again only after the last one. If a move fails, the board goes back to how it was.

**Light and dark mode**

- Every color in 2.1 is a token: a CSS variable in `frontend/src/index.css`, set to its light value, and to its dark value when `<html>` has the `dark` class. Components, charts and stage colors use only these tokens, with no colors of their own and no dark-mode overrides elsewhere.
- The charts give Recharts `var(--color-…)` values, so they change with the page without drawing again.
- The mode is saved in the browser's localStorage under `accountable-theme`, as `light` or `dark`. A short script in `frontend/index.html` reads it and sets the `dark` class and the matching `color-scheme` on `<html>` before the page first draws. A missing or unknown value means light.
- The mode is frontend only: the backend and the database know nothing about it.

### 3.2 Libraries

**Frontend:** React 19, React Router, TanStack Query (data loading and caching), TanStack Table (tables, with the server doing the sorting and paging), React Hook Form with Zod (forms and validation), Radix UI through shadcn/ui components (dialogs, menus, pickers), Tailwind CSS, Recharts (charts), @hello-pangea/dnd (the pipeline's drag and drop, with keyboard dragging and screen reader announcements) with react-window (drawing only the cards on screen), date-fns (dates), Sonner (messages), Lucide (icons) and Fontsource (fonts).

**Backend:** FastAPI, Uvicorn, SQLAlchemy 2 Core, Alembic, Pydantic 2 and Faker (people's names in the sample data).

**Tools:** concurrently (runs the backend and the frontend together), Vitest with Testing Library, pytest with FastAPI's test client, Playwright Test with the installed Google Chrome, and axe-core for Playwright (accessibility checks).

**Checks:** Prettier and ESLint, with the recommended rules of typescript-eslint, React Hooks and jsx-a11y-x (the ESLint community's accessibility plugin, which supports ESLint 10), for the frontend, the end-to-end tests and the scripts; ruff (format and check) and ty for the backend; tsc; gitleaks; and coverage from pytest-cov and Vitest's V8 provider. TypeScript 7 has no API yet, so typescript-eslint uses Microsoft's TypeScript 6 package, `@typescript/typescript6`, installed at the root under the name `typescript`, while the frontend's `tsc` is TypeScript 7.

### 3.3 Folders

```
package.json            npm scripts; frontend/ is a workspace
pyproject.toml, uv.lock Python project
backend/accountable/    FastAPI app: one module per record or screen, with its routes, models and queries
backend/migrations/     Alembic
backend/tests/          pytest
frontend/src/           app shell, API client, one folder per section in features/, shared UI in components/
e2e/                    Playwright tests and their config
scripts/                first-run setup, and the runners for the tests and the checks
data/                   the database (not committed)
docs/                   this spec, the stack, status, review policy, mockups, and a folder per change in changes/
```

### 3.4 Data model

Foreign keys are switched on for every SQLite connection, and the database runs in WAL mode with a 5-second busy timeout, so a reset can happen while the app is running.

**organizations:** id, name, website, industry, notes, created_at, updated_at

**contacts:** id, name, email, phone, job_title, organization_id (set to empty when the organization is deleted), status (`lead`, `qualified` or `customer`), created_at, updated_at

**deals:** id, name, organization_id (set to empty when the organization is deleted), contact_id (set to empty when the contact is deleted), stage (`new`, `qualified`, `proposal`, `negotiation`, `won` or `lost`), value (whole dollars), probability (0 to 100), close_date, position (its place in its column), furthest_stage, created_at, updated_at

**activities:** id, type (`note`, `call`, `email` or `stage_change`), contact_id (deleted with the contact), deal_id (deleted with the deal), with exactly one of the two set; description, from_stage and to_stage (stage changes only), happened_at, follow_up_date, done, created_at, updated_at

Indexes: deals by stage and position; contacts and deals by organization; deals by contact; activities by contact, by deal, by happened_at, and by follow-up date and done; and the name columns, for sorting.

A deal's position is a whole number within its stage. A new deal takes one less than the column's lowest, so it lands at the top without renumbering.

Times are stored in UTC and shown in the computer's time zone. Close dates and follow-up dates are plain dates.

### 3.5 API

All JSON, under `/api`. Lists return `{items, total, page, page_size}`. Validation errors return 422 as `{"errors": {"field": "message"}}`, and the screen shows each message under its field. A missing record returns 404.

| Method and path | What it does |
| --- | --- |
| `GET /api/health` | Answers once the backend is ready |
| `GET /api/dashboard` | Every dashboard figure in one response |
| `GET /api/organizations?q=&sort=&dir=&page=&page_size=` | One page of organizations, searched and sorted |
| `GET /api/organizations/industries` | The industries already in use, for the form's suggestions |
| `POST /api/organizations` | Add an organization |
| `GET /api/organizations/{id}` | An organization with its contacts and deals |
| `PATCH /api/organizations/{id}` | Change an organization |
| `DELETE /api/organizations/{id}` | Delete an organization |
| `GET /api/organizations/{id}/delete-impact` | The counts the delete dialog shows |
| `GET /api/organizations/{id}/timeline?before=&limit=` | The timeline, 50 entries at a time, as `{items, next_cursor}`. `before` takes the last page's `next_cursor` |
| Contacts and deals | The same routes under `/api/contacts` (with `&status=`) and `/api/deals` (with `&stage=open`, `won` or `lost`) |
| `POST /api/deals/{id}/move` | Move a deal to a stage and a place: `{stage, after_id}`, where `after_id` is the card it now sits below, or empty for the top |
| `GET /api/pipeline` | Every open deal, and the Won and Lost deals closed in the last 90 days, as cards by stage in order, with the board's and each column's totals |
| `POST /api/activities` | Log an activity on a contact or a deal |
| `PATCH /api/activities/{id}` | Change an activity or mark it done |
| `DELETE /api/activities/{id}` | Delete an activity |

The contacts list also returns its filter's counts as `counts: {all, lead, qualified, customer}`, and the deals list as `counts: {all, open, won, lost}`. The pickers use the lists, 20 at a time.

Each list accepts only its own columns for `sort`. A move checks that `after_id` is in the target column, and renumbers the column in one transaction.

### 3.6 Commands and settings

- `npm run dev`: first-run setup (npm packages if missing, `uv sync`), then the backend on port 8000 and the frontend on port 5173, together, opening the browser. Ctrl+C stops both. `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT` change the ports.
- `npm run seed`: resets the data, after asking. `--bulk N` adds N records to each table on top of the sample data, for the speed tests.
- `npm test`: the backend tests, the frontend tests (type check, then Vitest), then the end-to-end tests. It runs every suite even when an earlier one fails, prints a PASS or FAIL summary, and exits non-zero if any test fails. `npm run test:backend`, `npm run test:frontend` and `npm run test:e2e` run one suite. The unit suites fail below 80% line coverage.
- `npm run check`: Prettier and ESLint, ruff format and ruff check, tsc and ty, gitleaks, then the three test suites. Like `npm test` it runs every step, prints a PASS or FAIL summary and exits non-zero if any step failed. `npm run check:quick` leaves out the end-to-end tests.
  - ESLint and ruff limit each function's cyclomatic complexity to 15.
  - gitleaks scans the git history and every file in the folder, with its default rules. It skips the git-ignored `.env` and `.venv` (the installed Python packages).
- `npm run format`: Prettier and ruff format fix the formatting.
- Hooks:
  - Git pre-commit, run by lefthook (`lefthook.yml`), which `npm install` sets up: Prettier and ruff format fix the staged files and stage the result, then ESLint, ruff check, tsc, ty and gitleaks run in parallel. gitleaks scans only the staged changes (`scripts/secrets-staged.mjs`). There are no tests, so a commit takes about 20 seconds. `git commit --no-verify` skips it.
  - Claude Code, in `.claude/settings.json` with the scripts in `.claude/hooks/`. When Claude finishes a turn, `check-on-stop.mjs` runs `npm run check:quick`. If it fails, Claude gets the failed checks' output and carries on, once a turn: Claude Code marks the next stop with `stop_hook_active`, and the hook lets that one through. `protect-env.mjs` blocks Claude from editing `.env` or `.env.*` (other than `.env.example`), and from running a shell command that names one.
- CI: `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch, on GitHub's Ubuntu runner. First it installs gitleaks and scans the history of every branch and the files, so a leaked secret fails the run before anything else is installed. Then it installs Node 24 and the latest uv, runs `npm ci` and `npm run check`. The end-to-end tests use the Google Chrome already on the runner. In CI the end-to-end tests also write an HTML report to `playwright-report/`, and a failed run uploads it to the run's artifacts. The workflow uses no secrets.
- `ACCOUNTABLE_DB_PATH` points the backend at another database file. The backend tests use a fresh one in a temporary folder.
- `ACCOUNTABLE_TODAY` fixes the backend's date, so the backend tests give the same answers on any day.
- The end-to-end tests start the app themselves on ports 8010, 8011 and 5174, with their own database, so nothing else needs to be running.

### 3.7 Tests

| Area | Proof |
| --- | --- |
| Starting | End-to-end: the app opens on the dashboard with sample data on every page. pytest: a new database gets the sample data, an emptied one stays empty, and records survive a new app instance. Vitest: "Starting Accountable" while the backend starts, and Try again once it gives up |
| Tables, forms and deleting | End-to-end for each table: add, search, sort, edit and delete, each delete dialog's wording, the filters, "New lead", and links between record pages. pytest for the field rules, search, sorting, paging, filter counts and the delete rules. Vitest for the table, search box, delete dialog wording, deal form, each table page and each record page, including a link in a row opening its own record |
| Saving and reset | End-to-end: changes are still there after a reload and a backend restart, and the reset brings back the sample data. pytest for the reset, including while the database is open |
| Stage rules | pytest through both a deal update and a move: probability, close date, customer status, stage-change entry, furthest stage and place in the column |
| Pipeline | End-to-end: drag with the mouse and with the keyboard, between columns and within one; the order after a reload; the totals; the Move to menu; adding in a column; Late tags; the links from Won and Lost to the Deals table; a deal dragged to Won raising this month's revenue. pytest for moves, positions and the 90-day edge. Vitest for the board's moves and totals, and the board page: its columns, opening a card, the Move to menu, a failed move and adding in a column |
| Timelines and follow-ups | End-to-end: log activities with a follow-up, see them in each timeline and on the dashboard, mark one done, edit and delete. pytest for the roll-ups, order and cursor paging. Vitest for logging with Ctrl+Enter, marking a follow-up done, editing, deleting and older pages |
| Dashboard | pytest: every figure against a known set of data on fixed dates, including month edges. End-to-end: the figures match the API's, and a won deal or new follow-up shows up. Vitest for the figures, follow-up groups and chart summaries |
| Sample data | pytest: counts, every status and stage, won deals in every month, customers, stage paths, follow-ups, and the same data twice on one day |
| Speed | pytest: API timings with 3,000 rows in each table. Still to write (see `docs/STATUS.md`): end-to-end timings of the board and a search with 3,000 deals, within the budgets in 1.8 |
| Light and dark mode | End-to-end: light with nothing saved; the toggle switches every page; the choice is still there after a reload and after a data reset; the mode is set before the page's body is parsed; the charts change color. Vitest for the toggle: its name for screen readers in each mode, what it saves, and switching when the browser can't save. Vitest also checks that no color is written outside `index.css`, that every token the code names exists there or in Tailwind's theme, and that every token in `index.css` is used |
| Keyboard and contrast | End-to-end: keyboard dragging on the pipeline, and an axe-core contrast scan of every page in light and dark mode with no failures. Still to write (see `docs/STATUS.md`): add, edit and delete with the keyboard alone, and an axe-core scan of every open dialog, and of labelling on every page |
| Formats and API client | Vitest for money, dates, relative times, days late, stages, and how the API client turns errors into messages |
| Console and offline | Every end-to-end test fails on any console error or warning, or any request beyond localhost |
| Look | By eye, against mockup 4 and the brand, with screenshots of every page in both modes |
| Use | A person uses every section and action in a real browser, the way a salesperson would. Passing tests is necessary, but it isn't enough |

## 4. Not in Accountable yet

- Sign-in, user accounts, several people sharing the same data, and a record of who did what.
- Making Accountable available beyond the computer it runs on. `docs/TECH_STACK.md` names Supabase and Render for later.
- Following the device's own dark mode setting.
- A layout for phones.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.

## 5. Chosen mockup

**Mockup 4**, `docs/mockups/4-chosen.html`, with its screenshots `4-chosen-dashboard.png` and `4-chosen-pipeline.png`, is the reference for the look. It was chosen on Dec 12, 2026, from three mockups, and puts mockup 3's pipeline into mockup 2's top bar and dashboard.

- **From mockup 2, the top bar and the dashboard:** follow-ups and recent activity in a panel on the right, the three main figures with the open pipeline split by stage, the full-width revenue chart, and the funnel with the share that reached each stage.
- **From mockup 3, the pipeline:** a heading panel on each column with its share of the open pipeline, white cards on the page background with a probability bar, and compact Won and Lost cards.

Where the app differs from mockup 4, this spec wins: card names stay on one line, each card has a Move to button, recent activity shows 10 entries, and the top bar has the mode toggle. Mockups 1 to 3 stay in `docs/mockups/` for reference. All four use the same sample figures, from `docs/mockups/shared.js`, as of Friday, Dec 11, 2026.

Mockup 4 shows light mode only. Dark mode has no mockup: it follows the brand's dark surfaces and the dark colors in 2.1.
