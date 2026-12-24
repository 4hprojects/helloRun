# Analytics and measurement plan

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Use first-party minimal telemetry or existing consent-aware system. Define events: campaign_landing_view, CTA_click, signup_completed, dashboard_opened, recap_started/completed, studio_opened, export_succeeded, share_requested. Do not collect source activity metrics, aliases, screenshots or IP histories in marketing events. Track campaign code, year, coarse timestamp and short-lived pseudonymous dedup/session key where permitted.
- Landing views vs unique eligible sessions, conversion definitions and denominator explicit; signup conversion only on actual completed registration; existing accounts separate activation. Share requested is not guaranteed posting.
- Attribution: proposed first eligible campaign touch stored for a short configurable window (e.g. 7 days), no cross-device fingerprinting. Validate consent and retention with existing privacy policy; opt-out does not block feature.
- Dedup repeat requests and idempotency keys; bot filtering documented; aggregate when possible, expire raw events per approved retention. No third-party activity data in analytics.
- Admin aggregate counts by time/campaign, small-cohort suppression if needed. No athlete-level browsing. Document disabled/unknown tracking rather than treating as zero.
- Test retries, unauthenticated and consent-off, expired attribution, QR links, bot traffic, analytics outage.
