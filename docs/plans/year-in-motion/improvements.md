# Year in Motion improvement acceptance details

Reconciled December 30, 2026. Status: **Operational work pending**.
This assessment supports [ROADMAP YIM-01](../../ROADMAP.md#phase-5--p3-strategic-debt-and-product-expansion)
and existing OPS-01/OPS-03 dependencies. ROADMAP owns priority and scheduling;
the order below elaborates its acceptance work, not a separate project backlog.
No code, switch, policy approval or production-data change is authorized by this
document alone. Distinguish confirmed gaps from candidate improvements.

## 1. Complete release acceptance

**Evidence:** [Activation record](production-activation.md),
[full-admin controls](../../../src/routes/year-in-motion-admin.routes.js) and
the December 30 read-only inventory show all four stored switches on. The approved
plan enables feature/export and leaves campaign/analytics off. Public health and
CTA checks do not exercise an authenticated runner's results.

**Impact:** Current settings differ from the rollout decision, and end-to-end
production usability/correctness remains unproved. Enabled analytics still
requires consent and attribution; a switch alone does not prove data collection.

**Action:** Through audited full-admin controls, keep feature/export on and turn
campaign/analytics off with the current version and reason. Preserve the audit
record. Then use authorized runner sessions for 2026 results, recap, Studio,
preview, download/share fallback and goal settings. Check empty and incomplete
coverage without fabricating activities or altering source records in production.

**Acceptance:** Read-back switches match the approved plan; audit evidence exists;
eligible complete results match the authorized source; empty/incomplete exports
are blocked; stale revision is rejected; normal runner/event tools still work.
Record manual outcomes separately from automated/local checks. No personal results
or credentials are committed to docs.

**Dependencies:** Authenticated full-admin and runner access, approved use of the
accounts, existing audit ledger availability. Policy review remains O03; feature
verification does not grant campaign/analytics approval.

## 2. Establish trustworthy deployment identity

**Evidence:** `/healthz` still returns commit `unknown` after the new deployment.
[Build capture](../../../src/scripts/capture-build-info.js) supports HelloDeploy
commit variables and an artifact; [runtime resolution](../../../src/utils/build-info.js)
does not directly include those two HelloDeploy commit variable names. The platform
build logs and active release record are unavailable here; the root cause is
not established.

**Impact:** Restart timestamps and matching static assets cannot prove which
complete revision serves traffic or establish an exact rollback target.

**Action:** Under existing OPS-01, inspect the active deployment's full SHA,
install/build metadata capture, final artifact and runtime inputs. Repair the
actual metadata path, rather than hardcoding a stale SHA. Record the previous
healthy release and the configured Render/Cloudflare backup identity.

**Acceptance:** Public `/healthz` full commit matches the independently recorded
active release SHA and captured `origin/main` target; the rollback target and
backup-origin environment are verified through the deployment runbook.

**Dependencies:** HelloDeploy operator access, exact release/build logs and
backup-provider configuration. This supports OPS-01 and does not close REL-01's
separate OCR-specific acceptance.

## 3. Prove compatible backup restoration

**Evidence:** The production archive checksum and gzip integrity pass. A metadata
dry run against local MongoDB 7 succeeds but warns that the production MongoDB 8
source is incompatible. The successful December 28 synthetic restore is a
different dataset and cannot prove restoration of this archive.

**Impact:** A readable archive is not a tested recovery procedure or measured
recovery time. The logical dump is not an oplog/point-in-time backup.

**Action:** Under OPS-03, arrange separately approved, restricted isolated
infrastructure compatible with the source version. Restore and reconcile with
outbound workers/email disabled. Protect private data, define retention and
cleanup, and use the approved production-data handling procedure.

**Acceptance:** Full restore finishes on a compatible version, reviewed collection
counts/indexes/derived settings reconcile, and elapsed time and snapshot limitations
are recorded without athlete content. Record PostgreSQL/R2 dependencies separately;
a Mongo-only restore does not close cross-store recovery work.

**Dependencies:** Approved isolated target, appropriate Mongo tools/version,
restricted backup access, capacity and recovery-data handling approval. No restore
is performed as part of this documentation task.

## 4. Make runner entry messaging truthful

December 31 state: **Implemented; production verification pending** in the
[personalized recap release](personalized-recap.md). The public CTA now follows
private feature availability; normal sign-in preserves the selected year.
Campaign/analytics controls remain separate. Isolated integration coverage passes.
The diagnosis and recommendation below describe the superseded December 30 code;
remaining action is deployment and authenticated acceptance, not another implementation.

**Evidence:** [Public route](../../../src/routes/year-in-motion-public.routes.js)
requires operator, feature and campaign switches for its CTA. The private runner
guard needs operator and feature only. Disabling campaign therefore produces a
preparation message even when private results are available. The original proposal
also describes an illustrative image that the current landing does not include.

**Impact:** Runners following a shared QR may conclude their results are unavailable.

**Recommendation:** In a separately scoped change, base the sign-in/results CTA
on private feature availability. Keep campaign promotion and consent-qualified
telemetry controlled separately. Describe or remove the unimplemented illustrative
image requirement rather than silently treating it as shipped. Verify safe login
return-to-selected-year behavior before documenting it as supported.

**Acceptance:** Cover feature off/on, campaign off/on, consent off/on and analytics
off/on. An available private feature has an accurate entry CTA without causing
unapproved attribution/telemetry. Anonymous users see no personal data. Old QR
links remain valid. Any login return target is internal and preserves the intended
year where supported.

**Dependencies:** A scoped product/copy decision and focused route/browser tests.
No UI behavior changes accompany this documentation update.

## 5. Assess operational limits before expansion

**Evidence:** The [announcement service](../../../src/services/year-in-motion-announcement.service.js)
atomically caps attempts at 30 per Manila day, but shared provider-budget checks
are not atomic across all senders. [Source reads](../../../src/services/year-in-motion-source.service.js)
cap each source at 10,000 rows and three seconds; renders are limited to two per
process. Production has no configured Redis. Local timing samples are not
production SLO measurements, and in-memory counters reset on restart.

**Impact:** Pending deliveries can be expected at the daily cap, yet growing queues,
provider contention and repeated 429/503s need different responses. Larger runner
histories cannot be solved by repeatedly requesting recompute.

**Action:** First measure queue states, daily attempt usage, shared provider usage,
representative summary/export latency and process memory using approved aggregate
observability. Assess an atomic shared provider reservation, persistent aggregate
monitoring, bounded announcement scanning, consistent announcement-model DDL
policy and a support procedure for over-limit histories. Do not raise limits or enable Redis without measurements and scope.

**Acceptance:** Distinguish quota waits from provider outages, expired windows and
unresolved sends; document response ownership and escalation thresholds from an
observed baseline. Any later budget change must have concurrent-sender tests.
Any source-limit increase must preserve eligibility and demonstrate bounded latency
and memory. Production monitoring must avoid runner IDs as metric labels.

**Dependencies:** Authorized operator/provider visibility and separately approved
performance or implementation work. Existing 30-attempt behavior remains unchanged.

## Other specification differences and deferred ideas

The [implementation matrix](implementation-matrix.md) records exact-distance PRs,
year-over-year comparisons, staged cohorts, template administration, a distinct
pending/recomputing presentation and the public illustrative image as absent or
deferred. They are not newly approved release requirements. Future hosted artifacts,
localization and richer achievements remain in [future scope](24-FUTURE-ENHANCEMENTS.md).
Operational acceptance should close before optional scope expands.
