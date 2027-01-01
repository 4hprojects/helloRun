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

## 2027-01-01, P02: shared cache design

- Options: Redis with memory fallback; memory only, validated by a database stamp.
- Selection: memory only behind `LEADERBOARD_SHARED_CACHE_ENABLED`. Each read checks a revision counter (`leaderboardrevisions`) and, where relevant, event `updatedAt`.
- Rationale: production has no Redis, and a Redis entry carries no stamp. With the flag on, Redis is not used; with it off, behaviour is unchanged. This departs from "optional Redis" in the design.
- Cost: one to three small indexed reads per warm request. Each invalidation writes one counter, also with the flag off, so an instance with the flag on sees changes made by one with it off.
- Limits: 60 s TTL, 200 entries, 32 MB. Per process. Mutations without an invalidation call (AUDIT.md) stay stale for up to 60 s, as with the existing Redis cache.
- Rollback: unset the flag. The counter collection is additive.
