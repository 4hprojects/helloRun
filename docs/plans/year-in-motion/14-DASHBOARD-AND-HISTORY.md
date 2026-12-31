# Runner dashboard and history UI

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

The dashboard includes the year form, monthly table, longest-run source link, goal controls and existing challenge links. The runner-dashboard header button requires the operator and stored feature switches. A distinct user-visible recomputing/pending state is not implemented; temporary failures return retry messages.

[Implementation source](../../../src/views/runner/year-in-motion/dashboard.ejs) · [Focused tests](../../../tests/year-in-motion-ui.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Integrate into current runner navigation without clutter. Mobile first: year picker, title/status and as-of, primary total km, compact metric cards, 12-month chart/table, highlights, event/badges, annual goal and actions View Recap / Create My Summary.
- Empty year: explain approved HelloRun activity is needed, link normal event discovery/submission only where available. No fabricated chart or sample data presented as actual.
- Pending or stale state: show pending/recomputing notice and retry; never expose another runner's cached response.
- History switch preserves year query; browser back works. Year-to-date label and timezone.
- Existing styles and real HelloRun identity, no unrelated navigation refactor. Keyboard and screen-reader access, readable numbers, reduced motion, chart alternative, responsive at 320px and desktop.
- Show upcoming feature only if flag and scope allow. No forced onboarding or sharing.
