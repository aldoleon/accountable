# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A toggle in the top bar switches every page between light and dark mode.

The toggle is a round icon button at the right of the top bar, beside New deal: a moon in light mode and a sun in dark mode, from Lucide. Screen readers hear what it does, such as "Switch to dark mode".

## Constraints

- Light mode stays the default, and the app remembers the choice after a reload.
- The choice is kept in the browser's localStorage, with no backend change. It's applied before the page first draws, so a dark page never flashes light. Each browser keeps its own choice, and resetting the data leaves it alone.
- Light mode looks exactly as it does today, apart from the toggle and any contrast failures the scan in success criterion 4 turns up.
- Colors stay in one place, as tokens, with no scattered overrides.
- The charts follow the mode too.
- No new dependencies.

## Not in this change

- Following the device's own dark mode setting.

## Success criteria

1. npm run check passes.
2. The toggle works on every page, and the choice is remembered after a reload.
3. A test checks that the choice is remembered.
4. Text is easy to read in both modes: all text meets WCAG AA (4.5:1, or 3:1 for large text), proven by an end-to-end axe-core contrast scan of every page in both modes. Any light-mode failure the scan finds is fixed in this change.
