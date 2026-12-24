# Architecture and integration boundaries

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Use existing Express/EJS MVC, vanilla JS, established auth and data boundaries. No new framework or service unless Phase 0 proves necessary.
- Source adapter reads only eligible HelloRun-owned verified activities and provenance, returning normalized records.
- Pure aggregation service accepts runner ID, year, timezone, data revision and eligibility policy version; it cannot access other runners.
- Dashboard, history, recap and Studio consume the same canonical summary. Separate share-safe summary with strict allowlist; do not inherit provider-only data.
- Existing database is authoritative. Materialized summaries/cache are derived, disposable and versioned. Recompute from source when stale.
- Reuse Redis workers and application rate limiting if present; no new infrastructure dependency solely for this feature. Sharp/QR tools may be reusable for export.
- Existing event registration, approval, 2027K counter, organizer permissions and Strava viewer remain unchanged.
- Logical flow: accepted source -> provenance and canonical identity -> annual aggregate -> private dashboard -> share-safe projection -> preview/export. Campaign events use separate minimal tracking.
## Failure isolation
Missing cache falls back to bounded query, failed render returns retryable error, analytics outage does not block runner actions, feature flags disable entry points and jobs without impacting core event functions.
