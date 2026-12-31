# Logical data model and migration plan

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

Actual derived MongoDB models are AnnualGoal, SummaryDesign, YearInMotionSettings, YearInMotionTelemetry and YearInMotionJob, plus announcement delivery/quota models. There is no persisted AnnualSummary, ShareArtifact or separate Campaign model and no feature-specific PostgreSQL migration.

[Implementation source](../../../src/models/YearInMotion.js) · [Focused tests](../../../tests/year-in-motion-operations.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Confirm actual datastore and entity paths in audit. Keep MongoDB as auth source and existing activity stores authoritative. Proposed logical structures (not mandatory new collections):
- AnnualSummary: runnerRef, year, timezone/attributionVersion, policyVersion, revision, calculatedAt, metrics, months[12], coverage, sourceRevision. Unique runner/year/policy/timezone key or equivalent. Avoid raw screenshots and restricted data.
- AnnualGoal: runnerRef, year, targetMeters, version, createdAt, updatedAt; unique runner/year.
- SummaryDesign: runnerRef, year, templateKey/version, allowed field toggles, allowed display alias, theme, revision; store no third-party data.
- ShareArtifact only if server storage required: random ID, owner, version, private object key, allowlisted payload or hash, expiration/revocation marker. No public default.
- Campaign: stable non-personal code, destination/year, state, attribution window; CampaignEvent: minimal event type/time bucket/campaign/session dedup key, consent status where needed.
Add bounded indexes for runner/date/status, unique identifiers, and expiry where appropriate. Validate on writes. Use additive, backwards-compatible migration, dry-run counts, resumable batches/checkpoints, staging proof, owner approval for production writes. Rollback flags first; derived data can safely be rebuilt. Never duplicate immutable activity authority.
