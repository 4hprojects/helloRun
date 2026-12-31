# Personal goals and challenge separation

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

Private targets accept 0.1–100,000 km with up to three decimal places. Saves/removals require owner authorization, CSRF and optimistic version checks. Goal removal stores a null target with a new version; it is not an activity deletion.

[Implementation source](../../../src/services/year-in-motion.service.js) · [Focused tests](../../../tests/year-in-motion.integration.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Let a runner choose a year and set/edit/remove a private positive finite distance target in km. Use reasonable product bounds confirmed in audit; reject invalid/negative values. Track annual eligible distance and percentage; do not cap actual progress, visually cap progress bar at 100% and show exceeded status. Default no goal. Never preselect a target as health advice.
- Goal owner only, retain change history minimally if useful, update version on concurrent saves, explicit reset.
- Offer discoverable existing HelloRun challenges, including Active Quest and 2027K where eligible; link to real event page and normal registration.
- 2027K is a separate 2,027 km 2027 event with its own registered participation, eligibility window, rules and progress. Year in Motion goal of 2,027 km does not enroll or credit event; event counters are not replaced by annual summary. Existing dual counting policy unaffected.
- A runner can see both personal and event progress with clear labels. No goals inferred from private external activity.
- Test goal ownership, no target, edits, year change, progress decrease after reversal, event not joined, challenge completion differing from annual mileage.
