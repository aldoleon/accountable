# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected or chose when asked, and what the checks caught.
   - `docs/STATUS.md` has this branch's entries: the review's findings, and the "Test changed", "Not fixed" and "Flake" notes. `git log main..HEAD` shows which stages ran.
   - If the review's session has ended and STATUS.md doesn't list its findings, read them in the coding agent's saved sessions (Claude Code keeps them in `~/.claude/projects/`), or ask the person.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Search STATUS.md for an earlier case before calling a mistake new.
3. Prove each new check: plant the mistake and see the check fail, then fix what it finds in the code.
4. Remove anything out of date.
5. Add an entry to `docs/STATUS.md` with what changed, and tell the person what's left for them: suggested STANDARDS.md changes, and anything that needs their OK, such as changing a test.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.
