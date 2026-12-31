# Personal records, trends and recap narrative

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

Longest run/date/private source and best month are derived deterministically. Exact-distance race PRs, best-pace records and year-over-year comparisons are not implemented; do not describe them as delivered capabilities.

[Implementation source](../../../src/services/year-in-motion-aggregate.service.js) · [Focused tests](../../../tests/year-in-motion-aggregate.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Display evidence-backed longest eligible run, best month by distance, active days and other reliable derived highlights. Best pace should be labeled with distance and comparable timing, not claimed as a race PR. 5K/10K/half/marathon fastest times require authoritative exact-distance race/split records. Never extrapolate a 5K PR from average pace of a longer run.
- For each personal record display value, qualifying date and private source link where permitted. Hide if absent.
- Monthly trend chart with accessible table; use consistent axes and truthful zero bars.
- Optional same-period year-on-year insight when data comparable. Explicit sample coverage and no causal training claims.
- Deterministic copy from verified metrics, not AI-generated claims. Avoid streak pressure, excessive exercise prompts or ranking users.
- Test ties, partial history, zero distance, mixed time semantics, missing splits and revoked PR record.
