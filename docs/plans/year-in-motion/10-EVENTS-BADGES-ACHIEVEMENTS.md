# Event completion and achievements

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

Completion records derive qualifying participation from approved source rows and event distance/step thresholds, attributed to review time or submission-time fallback. Badge counts read verified PostgreSQL awards and validate provenance. There is no new Year in Motion milestone-award catalog.

[Implementation source](../../../src/services/year-in-motion-source.service.js) · [Focused tests](../../../tests/year-in-motion-operations.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Reuse the event/results completion authority. Event registered != event completed. Count distinct qualifying participation/event combinations as established by repository rules; one run can legitimately satisfy several events but is one run in personal distance. A cancelled/reversed completion must be excluded. Use completion date for completion/year attribution, document authoritative date fallback distinctly from activity-date metrics. Badge counts use earned/awarded date and stable award IDs; do not double count repeated display records.
- Reuse existing badge catalog and award services. If additional Year in Motion milestones are necessary, define versioned keys and deterministic eligibility, e.g. first eligible run, progress milestones, year distance, active months. Do not promise physical rewards or paid benefits.
- Achievements link back to private qualifying evidence. Rules must be idempotent and support revocation/correction.
- Do not synthesize events completed from a distance total. Use screenshots and demo values only as illustrative placeholders.
## Acceptance
Two valid completion records for distinct events on same activity = two events, one run. One reversed completion = one event. Badge duplicated in presentation still counts once.
