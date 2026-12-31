# Interactive annual recap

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

Recap navigation uses Back, Next, Replay and Studio links with keyboard support and no autoplay. It shows a summary revision; preview/export enforce freshness and Studio explains a changed revision. Pages compute fresh summaries rather than storing a permanent annual snapshot.

[Implementation source](../../../src/views/runner/year-in-motion/recap.ejs) · [Focused tests](../../../tests/year-in-motion-ui.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Build original HelloRun-branded recap with a clear sequential flow: opening/year, total distance/runs, rhythm/months, highlights and events/achievements, goal if present, final summary and Studio CTA. Skip unavailable slides, allow back/next/skip/replay, close returns to dashboard. User can pause any animation; reduced-motion mode uses static cards. Do not require video, audio or automatic advancement.
- Snapshot same version of aggregate when opening. If underlying revision changes, offer refresh before export; never silently mix versions.
- Meaningful headlines come directly from metrics. Recap can be visited any time, not tied to December.
- Support no-data states and prior years. Ensure keyboard focus, progress indicator with accessible labels, mobile layout and no horizontal scroll.
- Acceptance: exact displayed numbers match dashboard fixture; navigation usable with keyboard/touch; no data leakage through HTML metadata or cache.
