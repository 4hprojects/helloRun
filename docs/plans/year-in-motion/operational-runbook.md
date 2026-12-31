# Year in Motion operational runbook

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

Reconciled: 2026-12-30. Canonical owner: ROADMAP YIM-01.
Status: Production feature enabled after the owner's December 30 environment
update and deployment. Campaign/analytics correction, authenticated runner/export,
exact release identity and backup-origin verification remain pending. See the
[December 30 activation record](production-activation.md) for observed switches,
backup limitations and access blockers. [Runner instructions](runner-guide.md) and
[implementation contracts](implementation-matrix.md) complement this runbook.
Status classification: **Operational work pending**.

## Pending running/walking correction — December 31

The [coverage correction](activity-coverage-fix.md) is implemented locally, not
live. Policy `yim-1.2.0` invalidates older summary cache keys without a migration.
Running metrics/goal semantics remain running-only; walking gains separate
metrics/monthly rows and can independently qualify a complete summary for export.
Badge coverage separates a readable ledger from complete qualifying evidence.
Partial counts must be labeled confirmed in every page/export; global unlinked
awards still need review. Existing production acceptance and switch approvals
remain separate from deploying this fix.

## Environment and ownership

Use Node >=22. Local validation used Node 22.23.1, loopback MongoDB replica set
on port 27018 and PostgreSQL on port 5433. Do not use an implicit `.env` for tests.
The December 28 rehearsal used isolated services only. December 30 production
configuration/index/aggregate checks were read-only; the owner performed the
environment update and deployment. This documentation task changes no runtime,
switches or database records.

Mongo Submission and AccumulatedActivitySubmission retain activity authority.
Registration/Event retain event eligibility. PostgreSQL user_badges retains award
authority. New Mongo collections hold only private goals, designs, rollout settings,
minimal telemetry, recompute jobs and announcement delivery/quota state. There is
no feature-specific PostgreSQL schema migration.

## Expand and migrate

The source schemas add optional identity, attribution, timing and identity-review
fields. Old code ignores them. New code accepts unmigrated records conservatively.
New compound indexes are runnerId/status/runDate and runnerId/_id; private settings
have unique runner/year keys. Telemetry stores an expiresAt value 30 days after insertion; its TTL index uses
expireAfterSeconds=0. MongoDB TTL cleanup is asynchronous, not an exact-time deletion
guarantee.
Production disables automatic collection/index creation for AnnualGoal, SummaryDesign,
YearInMotionSettings, YearInMotionTelemetry, YearInMotionJob, Submission and
AccumulatedActivitySubmission. Definitions remain additive. Announcement delivery/quota schemas are separate and
retain Mongoose defaults rather than the explicit production DDL overrides above.
The explicit index tool includes all seven derived models plus source indexes.
For a new target, an approved operator must ensure all required collections and
indexes exist, including unique owner/year keys and telemetry TTL. December 30
production inventory found them already present; do not repeat creation because
an old checklist was unchecked. Do not call syncIndexes: it may
drop unrelated indexes. Review model indexes and use explicit createIndexes only
against verified targets after backup and owner approval. Existing source authority
and unrelated model behavior remain intact.

Start with an explicit isolated target:

```bash
export PATH=/home/henz/.nvm/versions/node/v22.23.1/bin:$PATH
DOTENV_CONFIG_PATH=.env.development node src/scripts/backfill-year-in-motion.js
DOTENV_CONFIG_PATH=.env.development node src/scripts/backfill-year-in-motion.js --apply
```

Each invocation processes at most 500 rows per model. Resume each model independently
using its reported checkpoint:

```bash
DOTENV_CONFIG_PATH=.env.development node src/scripts/backfill-year-in-motion.js --model=Submission --after=REVIEWED_OBJECT_ID
```

Dry-run is the default. The existing database guard refuses unsafe targets. Never
override it for production. Existing production migration is a separate owner/operator
gate; this development script is not authorization to write to a live database.

Migration adds references only when runner, shared attempt and stored proof identity
exist. Aggregation quarantines conflicting metrics. It preserves review decisions,
proof, distances, timestamps and unknown legacy timing. Repeated apply is idempotent.
Partial migration uses the same identity as the unmigrated fallback. Retain each
model's checkpoint and aggregate unmatched/conflict counts; never log screenshot data.

## Flags and activation

The operator kill switch is `YEAR_IN_MOTION_ENABLED=false`. Stored switches
`enabled`, `exportEnabled`, `campaignEnabled` and `analyticsEnabled` all default off.
Full admins manage stored switches at `/admin/year-in-motion`. A reason, CSRF,
current settings version and successful existing audit-ledger write are required.
Requested and applied changes have distinct audit actions. Support admins cannot
change or browse these controls. Admin operations do not list private recaps.

Record the actual deployment SHA, approvals, backup/index state and observed
switch values for every activation. The owner approved the isolated rehearsal on
December 28, confirmed device/screen-reader checks December 29 and authorized
activation December 30. O03 campaign/retention policy review remains separate;
do not treat feature activation as policy approval.

| Control | Effect and dependency |
|---|---|
| `YEAR_IN_MOTION_ENABLED` | Production environment switch; only the exact string `true` enables it. Set in HelloDeploy and redeploy/restart. Editing this workstation's `.env` does not change the live container. |
| Stored `enabled` | With the environment switch, enables private routes, runner navigation, recompute and annual announcements |
| Stored `exportEnabled` | With feature availability and complete eligible data, permits preview/export. Enable with the feature for the intended dashboard experience. |
| Stored `campaignEnabled` | Additionally gates the generic landing CTA and landing-view event; it does not govern private runner results or all telemetry calls |
| Stored `analyticsEnabled` | Gates telemetry together with environment/feature switches, Analytics consent and valid session attribution |

All stored switches default off when no settings document exists. Defaults are
not proof of live values. The December 30 observed all-on values differ from the
approved feature/export-only rollout. Use the audited full-admin form to turn
campaign and analytics off; do not edit the settings document directly.

The form requires the current version, a reason of 5–500 characters and nonempty
plain campaign copy of at most 500 characters. A critical-audit request write must
succeed before settings change. Version conflicts require reloading; an audit
outage blocks the operation. The applied-change event is recorded separately in
the background, so verify saved settings and audit completion rather than assuming
that one successful requested-change event proves the whole operation.

## Activation acceptance and subsequent releases

| Check | December 30 state / next action |
|---|---|
| Backup | Logical MongoDB dump complete; checksum/gzip integrity pass. Full compatible restore remains unverified; see the activation record. |
| Source identity | Public app is healthy, but served commit is unknown. Establish active release SHA/ID under OPS-01. |
| Collections/indexes | Existing production index dry run reports nothing to do. TTL options were also read back; no apply needed for that inventory. |
| Device checks | Owner confirmed physical Safari and human screen-reader checks December 29. Original automated AT-SPI block remains historical. |
| Environment | Owner updated production and deployed. Public CTA verifies the environment switch is effective; Render backup alignment is unverified. |
| Stored controls | Feature/export on; campaign/analytics correction remains pending through audited controls. |
| Authenticated runner | Dashboard button, 2026 totals, recap, preview/download/share fallback and goal settings remain unverified. Empty/incomplete exports must be blocked. |

For later releases, capture the full current target SHA and retain the previous
healthy release. Reconfirm backup suitability and read-only index inventory before
any separately authorized writes. Use the existing additive tool only if changes
are actually pending:

```bash
DOTENV_CONFIG_PATH=.env node src/scripts/create-year-in-motion-indexes.js
# Apply only after reviewing the explicit target, backup and authorized pending changes:
DOTENV_CONFIG_PATH=.env node src/scripts/create-year-in-motion-indexes.js --apply --confirm=<database>
```

The index tool checks key presence and required uniqueness, but does not establish
all existing TTL/other option equivalence. Read back required options explicitly;
`Nothing to do.` alone is not comprehensive schema validation. It never drops
indexes; do not replace it with syncIndexes.

Authenticate through the normal full-admin and runner mechanisms. Do not fabricate
sessions or create synthetic activity records in production for smoke tests. Use
approved accounts and preserve private results outside public docs. On January 1,
explicitly test 2026 selected-year links: the default private page moves to 2027,
while January announcements link to the 2026 full-year recap.

Turning on `enabled` starts the announcements described below: in-app notices, plus up to 30
emails per day. Sent messages cannot be recalled. Enabling before January 1 sends the
year-to-date preview, and January 1 then starts a second, full-year message.

The production backfill is not available (`backfill-year-in-motion.js` refuses production).
A runner whose older records have unclear dates or identity sees an incomplete summary and
cannot export it.

## Dashboard announcement card

`src/config/platform-announcements.js` holds the runner dashboard hero announcements. The
first active entry is shown. Adding one needs a code change and a deployment. The year
summary entry appears in December and January while Year in Motion is enabled.

## Freshness and failure handling

Every summary read validates current account capability, source records, registration
and event state, awards and timezone. Their fingerprint is part of the Redis key and
export revision. Approval, reversal, correction, deletion, ownership, badge and
cross-year changes logically invalidate all older keys even if a writer misses a
notification. Old keys expire after 15 minutes when Redis is available. Production
reports Redis not configured, so local fallback behavior and process boundaries
matter. Goals/designs have separate optimistic versions. Export checks source revision again after rendering.

Redis commands time out after 1,000 ms; a stalled connection cannot wait indefinitely.
Redis failure uses a bounded authoritative read. Each source is capped at 10,000
rows with a three-second Mongo query bound. Larger histories return an explicit
support-review state; increasing this limit needs measured operational work.
Recompute uses the same bounded summary calculation and can warm the optional
Redis cache; it cannot bypass eligibility or source limits.
Jobs use atomic claims, a 60-second lease, at most three attempts and five jobs per
cycle. Exhausted leases become failed. Flags stop future claims.

For incomplete identity, use normal submission correction/reversal first. The full-admin
identity form can link confirmed matching groups, or mark a two-record group distinct,
with a reason and existing audit service. It changes references only, within one owner.
MongoDB transactions are required; unavailable transactions or audit failures abort.
It never changes event credit. Larger group separation needs a complete operator case.

Connected Strava data and legacy API residues remain excluded. Do not bypass model
provider scope or run the existing remediation command as part of this feature.
Unproven award provenance displays unavailable instead of fabricating zero.

## Export, consent and monitoring

Only fixed template settings and allowlisted metrics reach the image renderer. It uses
existing local licensed fonts, logo, Sharp and qrcode. Preview/export use one renderer;
no external asset fetching or personal image storage occurs. Unsupported alias glyphs
return a user-visible correction request. A maximum of two renders run per process.
Export quota is 10 per runner per 10 minutes; preview quota is 60 per 10 minutes.
Reads allow 30 per runner/minute and goal/design mutations 30 per 10 minutes.
Without Redis, shared rate limiters use their in-memory fallback; do not infer a
fleet-wide rendering or request limit from per-process behavior.
The QR contains only `https://hellorun.online/year-in-motion`.

Marketing telemetry requires the existing Analytics consent and an eligible
first-touch session. The event bucket/dedup day uses UTC; the announcement quota
uses Asia/Manila. They are different clocks for different purposes.
Marketing telemetry requires the environment/feature/analytics switches; do not
use campaignEnabled as a universal analytics kill switch. Opt-out removes session
attribution. Only the first eligible campaign touch persists for seven days, with a
random session key; no IP, alias, source metrics, proof or email are stored. Events
deduplicate per session/event/day. Counts under five are suppressed. Known bots are
excluded; unknown bots remain a documented measurement limitation. Signup events
follow actual account persistence. Share requested is not proof of publication.

The diagnostic counters are process-local and reset on restart; displayed latest
durations are not a persistent p95 or a production SLO.
Observe process compute/render durations and failures, cache hits, aggregate queue
states and consent-qualified campaign counts at the admin page. Inspect existing
rate-limit 429 responses and core health/readiness separately. Do not use runner IDs
as metric labels. For rising 503/429s, disable export first, then the feature if needed;
investigate source limits, database latency and queue failures before re-enabling.

## Rollback and deletion

1. Set the operator switch false and disable stored switches. Stop derived jobs.
2. Verify private feature routes close and the generic QR page still works.
3. Revert compatible feature commits after owner approval. Preserve optional fields
   and indexes; no destructive down-migration is required for old code.
4. Expire derived caches. Account deletion removes that owner's goals, designs, jobs
   and Redis keys; account authorization is rechecked before every private read.
5. Verify login, registration, proof review/reversal, event counters, leaderboards,
   certificates, race bibs and the existing private Strava viewer.

Never restore authority records from a guessed snapshot. Restore a backup only under
a separately approved operation. Externally downloaded images cannot be recalled.

## Reproduce development evidence

```bash
npm run lint:check
npm run format:check
npm run docs:check
npm run test:unit
DOTENV_CONFIG_PATH=.env.development npm run test:isolated
node src/scripts/verify-year-in-motion.js --serve
node src/scripts/check-year-in-motion-browser.js
node src/scripts/check-year-in-motion-firefox.js
```

The fixture server binds only `127.0.0.1:34194`. Its endpoints serve invented data and
must never be mounted in production. QR evidence additionally used an independent
temporary `jsqr@1.4.0` decoder with `--qr-module=/absolute/path/to/jsqr`; no application
dependency or lockfile changed. Browser checks use installed Chromium/CDP, exact phone
viewports, 200% text in desktop emulation, reduced motion, keyboard recap and live
Studio preview. Physical-device and screen-reader verification remain owner gates.
Firefox uses installed WebDriver BiDi, a temporary profile under the user's home
directory for Snap compatibility, native keyboard actions and reduced-motion
preferences. It checks the same 15 viewport/text-size scenarios. The fixture server
must report its loopback listening address before browser checks begin. Its CSP
blocks remote assets. Safari, real device zoom and screen-reader checks remain
historical rehearsal gates. The owner later confirmed the physical Safari and human
screen-reader checks complete December 29; no remote staging exists.

The integration suite writes incidental database timing output under `tmp/` so a
regression run does not rewrite reviewed artifacts. To refresh the committed database
measurement deliberately, set
`YIM_BENCHMARK_OUTPUT=docs/plans/year-in-motion/evidence/database-benchmarks.json`
when running `tests/year-in-motion.integration.test.js` against the approved local database.

## Isolated phase 8 rehearsal

`verify-year-in-motion-stack.js` refuses non-loopback targets, database names other
than `hellorun_yim_phase8_test`, or a Redis endpoint other than port 6382. Use a
dedicated ephemeral Redis instance, never another application’s Redis. Supply
explicit MONGODB_URI, DATABASE_URL, REDIS_URL and DOTENV_CONFIG_PATH=/dev/null.
Apply canonical PostgreSQL migrations to the dedicated database first. The script
verifies all migration filenames, real badges/audits, cache invalidation, HTTP
authorization/CSRF, concurrency, outages, rollback and account deletion.

The script creates mode-0600 local pg_dump/mongodump archives under ignored tmp,
restores into nonce-named isolated databases, proves a working restored summary
(14,000 meters, one badge, 2,027,000-meter goal), then drops only those temporary
restore databases. Primary rehearsal authority remains intact. Binary backups are
not committed. Production-archive restoration remains a separate approved operation using a
compatible MongoDB version. The December 30 archive came from MongoDB 8.0.40;
local MongoDB 7.0.43 metadata parsing is not a supported full restore proof.

Additional QA scripts: check-year-in-motion-webkit.js (explicit existing local
Playwright module and WebKit executable), check-year-in-motion-native-zoom.js
(disposable Firefox profile), and check-year-in-motion-assistive.py (strict isolated
process-ownership guard). The latter reports blocked when host isolation fails;
ARIA snapshots and automated checks do not replace human screen-reader usability.

## Annual announcements

The announcement worker starts December 1 (preview) and January 1 (previous-year
recap), using Asia/Manila dates. It creates deduplicated in-app notifications and
queues optional emails for active runner-workspace accounts. The runner feature
and operator switches must both be enabled. Email attempts are capped at 30 per
Manila day across worker instances, including failed attempts. The existing
communication settings, email budget and opt-out preference also apply.

Delivery records use `YearInMotionAnnouncementDelivery`; inspect `pending`,
`sending`, `sent`, `suppressed` and `review` states when investigating a queue.
A `review` state means a provider outcome remained unresolved beyond the safe
idempotency retry window. Confirm the provider's delivery record before any
manual resend. Existing shared email-budget checks are not atomic across all
application email senders, and critical messages bypass their stop rules. The
30-attempt announcement cap is atomic, but the provider-wide daily limit can
still be exceeded by concurrent unrelated email traffic. Monitor overall usage
and retain capacity for critical messages.


## Announcement queue troubleshooting

The worker starts a cycle about 30 seconds after boot and every 15 minutes,
subject to environment/feature and communication controls. It is separate from
the 30-second recompute worker. December preview and January recap have separate
runner/year/period deduplication keys; enabling in December can create two distinct
seasonal messages across the rollover. Outside December/January there is no new
annual announcement window.

| State or symptom | Interpretation / response |
|---|---|
| `pending` | Waiting, quota-limited, budget/provider-disabled or retryable failure; compare daily attempts and budget before investigating volume alone |
| `sending` | Ten-minute claim; expired claims can be reclaimed. Do not manually duplicate a live send. |
| `sent` | Application recorded provider acceptance as sent; this is not proof of inbox delivery or that the runner opened it |
| `suppressed` | Ineligible/unverified/opted-out account or an expired December/January window; stale messages do not consume the daily attempt quota |
| `review` | Unresolved outcome beyond the safe retry window; check provider records before any retry |
| No sends despite feature on | Check existing communication/event settings, user eligibility/verification/opt-out, provider budget, daily attempts and cycle timing |

The retry interval is at least 15 minutes; provider attempts use a stable delivery
idempotency key. After 23 hours from an unresolved first attempt the item requires
review rather than indefinite automatic retry. Pending volume alone is not a
failed feature: the 30-attempt daily cap can intentionally leave a queue.
A new preview/recap window suppresses outdated queued messages.

See the timestamped aggregate snapshot in the activation record. Use aggregate
counts, redacted errors and provider correlations, not athlete email addresses or
proof data, in operational evidence. The admin's recompute-job panel is not an
announcement-delivery panel; do not conflate the two queues.

## Support and escalation

| Symptom | First response |
|---|---|
| Public page says preparing but private results work | Campaign is off; this is the known public-entry messaging gap. Use the direct runner link and see improvement acceptance details. |
| Private page unavailable | Confirm workspace capability, exact environment switch and stored enabled setting; check settings/DB errors without exposing private results |
| Confirmed-only/incomplete totals | Use normal submission review, then scoped audited identity correction if needed; do not guess dates, merge by similarity or alter metrics to enable export |
| Source-history limit | Each standard, accumulated or registration source has a separate 10,000-row cap. Recompute uses the same bound and cannot bypass it; escalate for measured support handling. |
| Unavailable time/badges | Check elapsed-time/provenance and PostgreSQL award evidence. Do not replace unknowns with zero. |
| Repeated 429/503 or memory pressure | Check quotas, two-render per-process slots, source-query bounds and process metrics; disable export first if necessary, then feature under the rollback procedure |

New implementation work, including shared provider-budget reservations and durable
aggregate monitoring, is described in [improvement acceptance details](improvements.md)
and owned by the canonical ROADMAP. This runbook does not authorize raising limits.
