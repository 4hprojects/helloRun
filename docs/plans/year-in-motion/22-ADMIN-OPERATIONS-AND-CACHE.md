# Administration, freshness and reliability

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

Full admins use audited settings/recompute/identity controls; support admins cannot access them. Summary cache TTL is 900 seconds with source fingerprint checks on every read. Limits, leases, process-local counters and troubleshooting are described in the operational runbook. Staged cohorts/template administration are not implemented.

[Implementation source](../../../src/routes/year-in-motion-admin.routes.js) · [Focused tests](../../../tests/year-in-motion-admin.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Admin uses existing access-control system. Feature flag global off/on, staged cohorts if supported, templates/campaign status, aggregate health and diagnostics, bounded recompute requests, audited actions. No admin impersonation or private recap list by default. Separate support permission and redact output.
- Cache key includes owner, year, timezone/attribution and policy/source revision; TTL proposed short (e.g. 15 min) as safety net, not primary correctness. Invalidate on approval/reversal/edit/deletion/merge, event completion or badge changes, timezone changes, user deletion. Goals and design settings versioned separately.
- Cross-year changes invalidate both partitions. Retry idempotently, skip superseded jobs, lease/lock existing queue semantics, bounded job payloads. Never generate stale public exports. Invalidate downstream artifacts when policy or revision changes.
- On Redis unavailable use safe bounded read-through or temporary retry; no unbounded full-table scans. Lazy compute + optional batched prewarm, checkpoint/dry run. Test existing infra failure paths.
- Observe compute duration, data freshness, failed jobs, queue depth, hit rate, export latency/failure, 429s, privacy incidents, campaign health and existing service latency. No user IDs in metric labels. Admin displays status/retry and incident runbook.
