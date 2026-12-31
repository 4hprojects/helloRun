# User journeys and requirements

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

Dashboard, year history, recap, settings, goals, explicit sharing and admin operations are implemented. No hosted personal artifact exists to revoke. The generic campaign CTA redirects to the runner feature, but signed-out login return-to-year behavior is not established by production evidence.

[Implementation source](../../../src/routes/year-in-motion.routes.js) · [Focused tests](../../../tests/year-in-motion.integration.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

| ID | Story | Acceptance |
|---|---|---|
| YIM-01 | As a runner I choose a year | Default current year; 2026 and future years accessible when supported; explicit selected year and timezone |
| YIM-02 | I see correct activity totals | Same approved run accepted by two events contributes once; each legitimately completed event can still count |
| YIM-03 | I review monthly progress | All 12 months shown with zero vs unavailable distinctions |
| YIM-04 | I view my recap | Mobile accessible, replayable, no forced animation |
| YIM-05 | I personalize a graphic | Only allowed metrics and display name; preview equals export |
| YIM-06 | I share or download | Explicit action, PNG download fallback, QR points to public campaign only |
| YIM-07 | I set an annual goal | Valid positive target, progress based on annual unique distance, edit/reset with consent |
| YIM-08 | I discover a challenge | Links existing eligible events, no automatic registration |
| YIM-09 | I control my data | Private default, revoke any optional public content and delete saved designs |
| YIM-10 | Admin operates feature | Scoped permissions, audit trail, no routine private recap browsing |
| YIM-11 | Visitor scans QR | Generic campaign landing works logged out; login returns to intended page safely |
| YIM-12 | Owner measures adoption | Aggregate landing, sign-up and recap creation funnel without exposing athlete data |
