# Phase tracker

**Status:** Implemented and deployed with integrations off; live provider verification pending
**Last reconciled:** December 25, 2026
**Branch:** `feat/activity-integration-framework`, from `origin/main` `26efd41`

| Phase | Status | Commit | Evidence and blockers |
|---|---|---|---|
| 0. Audit | Completed | `65301cc` | [Audit report](16-AUDIT-REPORT.md). COROS support pages could not be read (O7) |
| 1. Provider policy | Completed | `f654839` | 8 tests cover every denied capability |
| 2. Shared OAuth and requests | Completed | `34dbd2e` | 9 tests: replay, expiry, wrong account, redirects, private hosts, redaction |
| 3. Strava compatibility | Completed | `9e15c71` | 6 unit tests, and 8 integration tests on local MongoDB with Strava mocked |
| 4. COROS MCP feasibility | Blocked | `a569588` | Client and 7 mock tests completed. Public metadata was read live. Signed-in test blocked by O1 and O7 |
| 5. Connections UI | Completed | `05d7a4b` | Render tests and a Chrome check at 375 and 1280 pixels |
| 6. Monitoring | Completed | `05d7a4b` | Counts only. A runner receives 403 |
| 7. Security and regression | Completed | This commit | [Threat model](18-THREAT-MODEL.md) and the results below |
| 8. Release preparation | Blocked | This commit | [Release steps](19-RELEASE-AND-ROLLBACK.md) are written. Release needs `REL-04`, O2 and O6 |
| 9. COROS Partner API | Blocked | None | O3, O4 and O5. The readiness document is updated |
| 10. Event submission | Blocked | None | O4. [Design only](20-EVENT-VALIDATION-DESIGN.md) |

## Test results

| Check | Before | After |
|---|---|---|
| Unit tests | 2,861 of 2,863 passed | 2,896 of 2,898 passed |
| Integration tests | 553 of 556 passed | 564 of 567 passed |

The five remaining failures are the same ones that failed before the work. They are listed in
the [audit report](16-AUDIT-REPORT.md). The full runs include every file in `test:auth` and
`test:runner`. Smoke tests were not run.

The Chrome check used a throwaway local database and invented connections. It covered no
connection, connected and reconnect-needed states; opening, closing and confirming the delete
dialog by keyboard; and disconnecting while the feature was off.

## Not verified

- Nothing was tested against a real Strava account or a signed-in COROS account.
- PR #79 was merged as `f411c71` and deployed on December 25, 2026. The release was matched by a
  changed file, because `/healthz` does not report a commit.
- The documented form of Strava's deauthorization event was tested. A real event was not.

## Handover

Everything left depends on the [owner tasks](14-OWNER-TASKS.md). O7 and O8
can start now. O10 is done.
