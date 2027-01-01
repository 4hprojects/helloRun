# Decision and change log

For each decision record UTC, phase, issue, options, selection, rationale, evidence, risks, rollback and affected files. Append only.

## 2027-01-01, P01: package location and branch

- Copied the package from `docs/archive/todo-refinement/` to `docs/implementation/unified-leaderboard/`, as the package README asks. The original is left untouched and untracked.
- One branch, `feat/unified-leaderboard`, one commit per phase. Rollback: delete the branch; nothing is merged.

## 2027-01-01, P01: production scale

- Evidence: the largest ranked population is 44 registrations, and Redis is not configured.
- Options: full P01 to P10; or stop after shared cache, homepage and direct standings.
- Selection: full P01 to P10, as the approved plan states.
- Consequence: P03 and P04 are well ahead of current volume. Their flags stay off until measurements justify them. The in-process cache is the primary cache.

## 2027-01-01, P01: failing test for the 500 limit

- The plan asked for a failing test in P01. A failing test would block the phase gate, so the benchmark's `standingByExpectedRank` output is the reproduction. The regression test arrives with the fix in P08.

## 2027-01-01, P01: private leaderboard exposure

- Found live (see AUDIT.md). The package places authorization in P07.
- Selection: fix it as its own commit at the start of P02, so it can be released separately if the owner wants.
