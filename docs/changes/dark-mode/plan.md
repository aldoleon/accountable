# Plan: dark mode

How the change in `intent.md` gets built. `docs/spec.md` already describes the result: the colors in 2.1, the toggle in 2.3, the technical design in 3.1 ("Light and dark mode") and the tests in 3.7.

The idea: first move every color into tokens with no visible change, then give the tokens dark values and add the toggle, then prove the contrast.

## Files that change

| File | Change |
| --- | --- |
| `frontend/src/index.css` | New tokens for the colors that are used in more than one way today (listed below), stage and chart tokens, and an `html.dark` block with the dark value of every token that changes, shadows included. The "Light mode only" comment goes |
| `frontend/index.html` | A short inline script in `<head>` that reads `accountable-theme` from localStorage and sets the `dark` class and `color-scheme` on `<html>` before the body is parsed |
| `frontend/src/app/theme.ts` (new) | Reads the current mode from `<html>`, and switches it: sets the class and `color-scheme`, and saves the choice. A storage error leaves the page working, just not remembered |
| `frontend/src/app/ThemeToggle.tsx` (new) | The round icon button: Lucide `Moon` in light mode, `Sun` in dark mode, named "Switch to dark mode" or "Switch to light mode" |
| `frontend/src/app/TopBar.tsx` | Puts the toggle before New deal. The mark and New deal use `on-bright` text, the current section the `selected` tokens |
| `frontend/src/app/App.tsx` | The start screen's mark uses `on-bright` text. Today it inherits the ink, which turns Sea Mist in dark mode |
| `frontend/src/main.tsx` | Messages use the `inverse` tokens. Error messages use `alert-fill` and keep white text |
| `frontend/src/lib/stages.ts` | Stage colors become `var(--color-stage-…)`, Negotiation's fill `var(--color-cerulean-fill)`, and the text on fills `on-bright` or white tokens |
| `frontend/src/features/dashboard/ChartTable.tsx` | Axis labels, point labels and the chart tooltip use tokens |
| `frontend/src/features/dashboard/RevenueChart.tsx`, `DealsWonChart.tsx` | Grid, cursor, line, fill, bars and the dots' rings use tokens. The rings take the panel color |
| `frontend/src/components/Badges.tsx` | The Late tag uses `alert-fill` |
| `frontend/src/components/FilterButtons.tsx` | The pressed button and its count use the `selected` tokens |
| `frontend/src/components/ui/button.tsx` | Primary uses `on-bright` text, danger uses `alert-fill` |
| `frontend/src/components/ui/checkbox.tsx` | The tick uses `on-bright` |
| `frontend/src/components/ui/dialog.tsx` | The backdrop uses `scrim` |
| `frontend/src/components/ui/tooltip.tsx` | Uses the `inverse` tokens |
| `frontend/src/test/setup.ts` | Clears localStorage and the `<html>` class after each test, so no test passes its mode on to the next |
| `frontend/src/app/ThemeToggle.test.tsx` (new), `TopBar.test.tsx` | Unit tests, see Proof |
| `e2e/theme.spec.ts` (new) | End-to-end tests of the toggle, see Proof |
| `e2e/accessibility.spec.ts` (new) | The axe-core contrast scan of every page in both modes. The name is the one `docs/STATUS.md` already gives for the accessibility scan |
| `docs/spec.md` | Only if the build changes a color, or settles one the spec doesn't give yet |
| `docs/STATUS.md` | An entry for each phase |

New tokens, so that each token has one job:

| Token | Light | Dark | Replaces |
| --- | --- | --- | --- |
| `on-bright` | Midnight | Midnight | `text-ink` on Sea Green, Marigold and Coral fills |
| `selected`, `on-selected`, `on-selected-quiet` | Midnight, white, Sea Mist | Sea Mist, Midnight, a darker shade picked in phase 2 | `bg-ink text-white` on the current section and the pressed filter, and `text-mist` on the pressed filter's count |
| `inverse`, `on-inverse`, `on-inverse-strong` | Midnight, Sea Mist, white | Sea Mist, Midnight, Midnight | `bg-ink` with `text-mist` and `text-white` on tooltips, chart tooltips and messages |
| `scrim` | Midnight at 40% | Black at 60% | `bg-ink/40` |
| `cerulean-fill` | `#0E789A` | `#0E789A` | `#0E789A` in `stages.ts` |
| `alert-fill` | `#C63A5C` | `#C63A5C` | `bg-raspberry-text` |
| `stage-new` to `stage-lost` | As spec 2.1 | As spec 2.1 | The hex values in `stages.ts` |
| `chart-wash` | Sea Green at 10% | Picked in phase 2 | `rgba(6, 214, 160, 0.10)` in `RevenueChart.tsx` |

The existing tokens keep their names: `ink`, `muted`, `link`, `raspberry-text`, `sea-text`, the surfaces and the chips get their dark values from spec 2.1. Nothing gets a `dark:` class: dark mode lives in one block in `index.css`.

## Order of work

Each phase ends with `npm run check` passing and an entry in `docs/STATUS.md`.

### Phase 1: every color is a token, light mode unchanged (done)

1. Before changing anything, take a screenshot of each page in light mode with a temporary Playwright spec using `toHaveScreenshot`, at 1600 by 1000: `/`, `/organizations`, an organization, `/contacts`, a contact, `/deals`, a deal and `/pipeline`. Mask the relative times ("2 hours ago"). These baselines aren't committed.
2. Add the new tokens to `index.css`, with their light values only.
3. Move every hard-coded color into tokens: `stages.ts`, `ChartTable.tsx`, `RevenueChart.tsx`, `DealsWonChart.tsx`.
4. Change each mixed use in the files table to its new token.
5. Check the built CSS: every token is there, including those used only from TypeScript, and shadows read their variables (see Risks 1).

Done when the screenshots match the baselines pixel for pixel, and no hex or `rgb()` color is left in `frontend/src` outside `index.css`.

### Phase 2: dark values and the toggle (done)

1. Add the `html.dark` block to `index.css` with every dark value from spec 2.1, and black shadows. Pick the values the spec doesn't give (`on-selected-quiet`, `chart-wash`, the chart cursor line), check their contrast, and add them to spec 2.1.
2. Add the script to `frontend/index.html`, then `theme.ts` and `ThemeToggle.tsx`, and put the toggle in `TopBar.tsx`.
3. Write `ThemeToggle.test.tsx`, add to `TopBar.test.tsx`, and write `e2e/theme.spec.ts`.
4. Take screenshots of every page in dark mode and compare them with the brand and spec 2.1 by eye.

Done when the toggle works on every page, the choice survives a reload, and light mode's screenshots match the baselines apart from the toggle.

### Phase 3: the contrast scan (done)

1. Write `e2e/accessibility.spec.ts`: an axe-core `color-contrast` scan of each of the eight pages, in light mode and in dark mode, after its data has loaded.
2. Fix every failure in the token values in `index.css`, never in a component. Record any changed value in spec 2.1. A light-mode fix also goes in `docs/STATUS.md`, since it changes light mode.
3. Look at each item axe reports as "incomplete", where it couldn't tell the background, and check it by eye.

Done when the scan passes in both modes and the light screenshots differ from the baselines only by the toggle and the recorded fixes.

### Phase 4: by hand, in a real browser (done, apart from a person using the app in step 2)

1. In dark mode, open what the scan doesn't reach: the New deal and Edit dialogs, the delete dialog, the record pickers, the Move to menu, the activity menu, a card's tooltip, the chart tooltips, a saved message and an error message, the date pickers, row hover, keyboard focus, a dragged card, and the start screen (stop the backend and reload).
2. Use the app in dark mode the way a salesperson would, then reload and restart `npm run dev`. Check that the choice is kept and that nothing flashes light.
3. Fix what's found in `index.css`. If something needs more than a token value, such as a new raised color for menus (Risks 6), ask before changing the spec.
4. Delete the temporary screenshot spec and its baselines.

Done when every step above has been checked and noted in `docs/STATUS.md`.

## Risks

1. **Tailwind may not pick up some tokens.** Tailwind 4 only outputs the theme variables its classes use, so the stage and chart tokens, used only from TypeScript as `var(--color-…)`, could be missing. It also copies shadow values into the shadow classes, so a dark `--shadow-bar` may never apply. Phase 1 checks the built CSS. The fixes are `@theme static` for the first problem and `shadow-(--shadow-bar)` classes for the second.
2. **A use of `ink` gets missed.** Today `ink` is also the text on Sea Green buttons and the background of pills, tooltips, messages and the dialog backdrop. If one of those is missed, dark mode shows Sea Mist on Sea Green. Phase 1 replaces them all before any dark value exists, and the contrast scan catches text that was missed.
3. **The page flashes light while it loads.** The app runs on the Vite dev server, which loads the CSS with the JavaScript, so the page has no styles for a moment. Setting `color-scheme: dark` from the script makes the browser's own blank page dark for that moment. It's the browser's dark gray, not `#04232E`, but it never flashes light. `e2e/theme.spec.ts` checks that the class is set before the body is parsed.
4. **The script and `theme.ts` drift apart.** They both use the `accountable-theme` key and the same rule, and the script can't import TypeScript. Each says so in a short comment, and the end-to-end tests catch a mismatch: the toggle saves through `theme.ts` and the reload reads through the script.
5. **The charts don't change color.** The colors reach SVG attributes as `var(--color-…)`. Current Chrome, Edge, Firefox and Safari accept that, but if any doesn't, the color goes through the `style` prop instead. `e2e/theme.spec.ts` checks that the revenue line changes color.
6. **Black panels and floating surfaces blend together.** Dark mode puts black panels on a `#04232E` page (1.3:1), and shadows don't show there. Menus, pickers and dialogs are black too, so the Move to menu on a black card, or a picker over a black dialog, may have no visible edge. Phase 4 checks this by eye. A fix would need a new raised color, which is a spec change for the user to decide.
7. **The scan misses some things.** axe checks the page as it stands, so it doesn't check hover, focus, open dialogs or menus. It doesn't reliably check text inside the SVG charts, and it reports "incomplete" when it can't tell the background. Phase 3 checks the incomplete items and phase 4 checks the rest by eye. The chart text's ratios are in spec 2.1.
8. **Fixes change light mode.** A few light pairs are close to 4.5:1. Link `#0E789A` is 4.3:1 on the Won/Lost heading tint and 4.46:1 on the Sea Green tint, and alert text `#C63A5C` is 4.3:1 on the heading tint. If the scan fails there, the fix changes light mode. The intent allows that, and each fix is recorded in the spec and `docs/STATUS.md`.
9. **The screenshot comparison isn't stable.** Relative times, today's date and font loading change the screenshots. The comparison runs on the same day as the baselines, waits for the fonts and masks the relative times. It's a temporary check, not a committed test, because screenshots differ between Windows and CI's Ubuntu.
10. **Browser-drawn controls follow `color-scheme`.** The date pickers and native select menus are drawn by the browser and can't be styled. Phase 4 checks that they're readable in dark mode.

## Proof

### Unit tests (Vitest)

`frontend/src/app/ThemeToggle.test.tsx`:

- With nothing saved, it's named "Switch to dark mode" and `<html>` has no `dark` class.
- Clicking it adds the `dark` class, saves `dark`, and renames it "Switch to light mode". Clicking again goes back to light and saves `light`.
- When the page is already dark, because the script set it before the app started, it starts as "Switch to light mode".
- When localStorage throws, clicking it still switches the page.

`frontend/src/app/TopBar.test.tsx`: the toggle is in the top bar, alongside the sections and New deal.

### End-to-end tests (Playwright)

`e2e/theme.spec.ts`:

- **Light by default:** with nothing saved, the page background is `#F0F4F5` and the toggle says "Switch to dark mode".
- **Every page:** on each of the eight pages, the toggle turns the page background `#04232E` and the panels black, and turns them back.
- **Remembered:** after switching to dark and reloading, the page is still dark and the toggle says "Switch to light mode". The same works the other way.
- **No flash:** an init script records whether `<html>` had the `dark` class when `<body>` appeared. It had.
- **Kept across a reset:** after the sample data is reset and the page reloaded, it's still dark.
- **Charts follow:** the revenue chart's line has a different color in each mode.

`e2e/accessibility.spec.ts`: an axe-core `color-contrast` scan of each of the eight pages, in light and dark mode, finds no violations. It prints any incomplete items for the check in phase 3.

### Existing tests

Every existing unit and end-to-end test passes. Every end-to-end test still fails on any console error or warning, or any request beyond localhost, so the toggle and the script add neither. Any test that has to change is named, with the reason, in `docs/STATUS.md`.

### By hand

- After phase 1, light mode's screenshots match the baselines pixel for pixel.
- After phases 2 and 3, they differ only by the toggle and the recorded contrast fixes.
- No hex or `rgb()` color is left in `frontend/src` outside `index.css`, and there are no `dark:` classes.
- The phase 4 walk-through of dialogs, menus, tooltips, messages, date pickers, hover, focus, dragging and the start screen in dark mode.
- A person uses the app in dark mode in a real browser, reloads it and restarts it.

`npm run check` passes at the end of every phase.
