# Eligible activity policy

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

December 31 update: the owner approved [separate running and walking coverage](activity-coverage-fix.md).
The correction is repository-verified, not deployed. Qualifying badges are counted
individually, with explicit unresolved coverage; the dated December 30 baseline
and original requirements below remain historical context.


HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

Running metrics accept run, trail_run and treadmill records after ownership, approval, provenance and date checks. Step counts never become inferred distance; they may participate in independent event-completion thresholds. Unknown timing stays unavailable.

[Implementation source](../../../src/services/year-in-motion-aggregate.service.js) · [Focused tests](../../../tests/year-in-motion-aggregate.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Only approved, eligible, non-deleted HelloRun first-party activity proofs/records with valid activity date, supported activity type and positive finite distance contribute to running metrics. Use repository's authoritative status transitions, not guessed field names. Pending, rejected, revoked, suspicious/unverified where policy excludes, test/demo, cancelled/deleted and provider-restricted records do not count.
- Distinguish first-party user-submitted proof metrics from provider API-connected content. Never launder restricted provider data through duplicated source rows, screenshots generated from API records, summaries or analytics.
- Non-running/step-based activities are excluded from running distance and records unless existing product policy explicitly permits and separately labels them. No step-to-distance guess.
- Missing or invalid time permits distance/count only if authoritative policy allows approval; exclude from timed metrics and show coverage. Do not invent pace or elevation.
- Source changes after approval trigger recomputation of all affected years, including previous year after date correction.
- Record reason codes for exclusion, not sensitive screenshot content. Existing moderation policy governs disputes.
## Test
Approved 5 km + pending 10 km + revoked 3 km + restricted API 20 km -> 5 km (assuming no other eligible activities). Test invalid numbers, time units, deletion, ownership and event scope.
