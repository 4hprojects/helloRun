# Logical data model and migration plan

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Confirm actual datastore and entity paths in audit. Keep MongoDB as auth source and existing activity stores authoritative. Proposed logical structures (not mandatory new collections):
- AnnualSummary: runnerRef, year, timezone/attributionVersion, policyVersion, revision, calculatedAt, metrics, months[12], coverage, sourceRevision. Unique runner/year/policy/timezone key or equivalent. Avoid raw screenshots and restricted data.
- AnnualGoal: runnerRef, year, targetMeters, version, createdAt, updatedAt; unique runner/year.
- SummaryDesign: runnerRef, year, templateKey/version, allowed field toggles, allowed display alias, theme, revision; store no third-party data.
- ShareArtifact only if server storage required: random ID, owner, version, private object key, allowlisted payload or hash, expiration/revocation marker. No public default.
- Campaign: stable non-personal code, destination/year, state, attribution window; CampaignEvent: minimal event type/time bucket/campaign/session dedup key, consent status where needed.
Add bounded indexes for runner/date/status, unique identifiers, and expiry where appropriate. Validate on writes. Use additive, backwards-compatible migration, dry-run counts, resumable batches/checkpoints, staging proof, owner approval for production writes. Rollback flags first; derived data can safely be rebuilt. Never duplicate immutable activity authority.
