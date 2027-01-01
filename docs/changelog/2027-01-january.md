# January 2027 Changelog

## January 2 — PWA install guide article

Added the article `what-is-pwa-how-hellorun-works` with cover, screenshots and an
install button, and centred the iOS install dialog. Not deployed or published. See the
[release record](../implementation/pwa-blog-guide.md).

## January 2 — Suggested edits moved to the Clarify tab

On the run-proof review page the suggestion form, its status and Withdraw are in the
Decision column. The Clarify tab now appears for standard run results too. No data or
route change. See
[phase 3](../plans/run-proof-suggested-edits/03-reviewer-ui-direct-edit.md).

## January 1 — Unified leaderboard engine

Published standings with a rebuild worker, homepage top ten with the runner's own rank, directory
summaries and live refresh, each behind a default-off `LEADERBOARD_*` flag; not deployed. Unflagged:
`registered_only` and `private_until_published` are now enforced on every leaderboard route, and
runners ranked past 500 now get a standing. Verified with 3,619 DB-free unit tests and 636
integration tests (635 passed, 1 skipped) on isolated local databases. See the
[release report](../implementation/unified-leaderboard/RELEASE-REPORT.md).
