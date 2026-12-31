# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong, and when a second click or keystroke lands before the first one's result has drawn. Twice now, code worked out the next change from what the last render showed, not from the newest state, and lost one of two quick changes.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what those documents say, with nothing missing and nothing extra.
- **Follows STANDARDS.md:** the change's code and tests follow the standards in `docs/STANDARDS.md`.
- **Described in spec.md:** flag any code that `docs/spec.md` doesn't describe. The spec describes the whole product, so behavior it leaves out is either missing from the spec or shouldn't be there.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.