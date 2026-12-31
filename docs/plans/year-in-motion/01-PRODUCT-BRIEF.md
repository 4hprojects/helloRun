# Product brief and success criteria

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

Implemented baseline; production acceptance remains incomplete. The private dashboard, recap, goals, Studio and consent-aware campaign services exist. Challenge discovery links to normal registration; neither goals nor annual totals enroll a runner in 2027K.

[Implementation source](../../../src/services/year-in-motion.service.js) · [Focused tests](../../../tests/year-in-motion.integration.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

## Purpose
Let runners understand their HelloRun activity over a calendar year and create a personal recap they can choose to share. Encourage returning runners without requiring a paid event or a premium subscription.
## Included
- Annual dashboard, year picker/history, monthly activity breakdown, personal records (where supported), achievements, event completions and badge counts.
- Interactive year-end recap and Summary Studio with customizable, downloadable branded graphics.
- Promotional QR destination, campaign analytics and acquisition funnel.
- Yearly personal goals, progress and compatible challenge discovery, with 2027K event participation separately governed.
- Admin controls, operational monitoring, privacy, accessibility, security and regression coverage.
## Excluded
New provider integrations, global fitness-tracking replacement, fabricated or unreviewed activity, public-by-default profiles, automatic social posting, new fees, native apps, new AI features, invasive tracking.
## Success
Correct unique approved totals across events; all first-party data accessible to the proper runner only; useful zero-data experience; accurate exports with no private fields inadvertently published; recoverable feature rollout.
