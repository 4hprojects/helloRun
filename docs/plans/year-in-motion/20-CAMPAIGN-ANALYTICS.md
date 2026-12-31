# Analytics and measurement plan

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

First eligible session attribution lasts seven days; raw events expire after 30 days through an expiresAt TTL index. Event/day/session keys deduplicate, known bots are skipped and counts below five are suppressed. Tracking requires analytics consent, operator/feature/analytics switches and valid attribution; campaignEnabled is not a general tracking kill switch.

[Implementation source](../../../src/services/year-in-motion-campaign.service.js) · [Focused tests](../../../tests/year-in-motion-operations.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Use first-party minimal telemetry or existing consent-aware system. Define events: campaign_landing_view, CTA_click, signup_completed, dashboard_opened, recap_started/completed, studio_opened, export_succeeded, share_requested. Do not collect source activity metrics, aliases, screenshots or IP histories in marketing events. Track campaign code, year, coarse timestamp and short-lived pseudonymous dedup/session key where permitted.
- Landing views vs unique eligible sessions, conversion definitions and denominator explicit; signup conversion only on actual completed registration; existing accounts separate activation. Share requested is not guaranteed posting.
- Attribution: proposed first eligible campaign touch stored for a short configurable window (e.g. 7 days), no cross-device fingerprinting. Validate consent and retention with existing privacy policy; opt-out does not block feature.
- Dedup repeat requests and idempotency keys; bot filtering documented; aggregate when possible, expire raw events per approved retention. No third-party activity data in analytics.
- Admin aggregate counts by time/campaign, small-cohort suppression if needed. No athlete-level browsing. Document disabled/unknown tracking rather than treating as zero.
- Test retries, unauthenticated and consent-off, expired attribution, QR links, bot traffic, analytics outage.
