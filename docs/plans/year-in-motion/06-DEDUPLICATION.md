# Canonical activity and deduplication

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

Canonical references or the shared owner/proof/attempt fallback identify activities. Equal distance, date or pace alone never merges records. Conflicts and unresolved duplicate signals mark coverage incomplete and block export. Backfill remains guarded and unavailable for production use.

[Implementation source](../../../src/utils/year-in-motion-identity.js) · [Focused tests](../../../tests/year-in-motion-aggregate.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Count physical activities, not submissions. Group only within the same runner. Use existing canonical activity ID first; stable non-restricted source identifier or explicit approved duplicate linkage next. Exact repeated proof hash can be a signal only when existing policy establishes identity. Filename, equal distance, same day or similar pace alone are not proof.
1. Map approved event submission to normalized identity, retain approved event relationships.
2. Collapse confirmed duplicate appearances. For conflicting metrics use authoritative canonical record; quarantine unresolved conflicts from disputed totals or label incomplete per existing moderation rules. Never sum duplicate distances.
3. Preserve distinct runs on same day. Never join across users. Do not rewrite evidence or silently change event credit.
4. Dedup decisions are deterministic, idempotent and traceable. Store policy version and confidence/reason; enable scoped correction via existing moderation paths.
5. Migration/backfill begins dry-run with unmatched/ambiguous counts and sampled synthetic examples. Avoid heuristic auto-merging.
## Fixtures
A 7 km run credited to two events + another 7 km same day = 14 km, 2 runs, up to 2 completions if event rules satisfied. A duplicate loses one approval but remains eligible through another approved link; all links revoked -> removed. Duplicate conflicts and backfill reruns tested.
