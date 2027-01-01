# January 2027 Changelog

## January 1 — Unified leaderboard engine

Published standings with a rebuild worker, homepage top ten with the runner's own rank, directory
summaries and live refresh, each behind a default-off `LEADERBOARD_*` flag; not deployed. Unflagged:
`registered_only` and `private_until_published` are now enforced on every leaderboard route, and
runners ranked past 500 now get a standing. Verified with 3,619 DB-free unit tests and 636
integration tests (635 passed, 1 skipped) on isolated local databases. See the
[release report](../implementation/unified-leaderboard/RELEASE-REPORT.md).
