# Metric contracts and worked examples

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

Integer-meter aggregation, elapsed-time cohorts, weighted pace, twelve months and deterministic ties are implemented. Missing time or award evidence is displayed as unavailable. The metric palette exposes eight optional metrics; total distance is the separate hero value.

[Implementation source](../../../src/services/year-in-motion-aggregate.service.js) · [Focused tests](../../../tests/year-in-motion-aggregate.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Compute with integer meters and seconds (or validated authoritative precision); convert for display only. Use a single formatter shared with exports.
| Metric | Formula / rule |
|---|---|
| Total distance | Sum unique eligible meters / 1000 |
| Total runs | Count of unique eligible runs |
| Average distance | total km / count; null if no runs |
| Total time | Sum valid comparable seconds only |
| Average time | valid comparable seconds / count with valid comparable time |
| Average pace | total valid comparable seconds / total corresponding km; weighted, not arithmetic average of paces |
| Longest run | max eligible distance; tie deterministically by date then ID |
| Active days | count distinct attributed activity dates |
| Active months | count distinct months containing runs |
| Busiest month | highest eligible distance; earlier month on ties; null when none |
| Completed events | distinct qualifying event participation completions as in 10 |
| Badges | distinct qualifying earned badge instances as in 10 |
| Monthly | counts, distance and comparable time for each month |
Do not combine moving time with elapsed time without documented policy. Show unavailable instead of zero for unknown time. Use `m:ss/km`, carry seconds on rounding, meaningful precision and thousands separators. For 5 km/1800s and 10 km/4200s: 15 km, 2 runs, 7.5 km average, 100 min total, 50 min average, 6:40/km. With one untimed run only, timed cohort excludes that run and indicates partial coverage.
