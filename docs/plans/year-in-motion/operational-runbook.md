# Year in Motion operational runbook

Reconciled: 2026-12-28. Canonical owner: ROADMAP YIM-01.
Status: Implemented; production/live verification pending.

## Environment and ownership

Use Node >=22. Local validation used Node 22.23.1, loopback MongoDB replica set
on port 27018 and PostgreSQL on port 5433. Do not use an implicit `.env` for tests.
No production database, provider credentials, deployment or activation was accessed.

Mongo Submission and AccumulatedActivitySubmission retain activity authority.
Registration/Event retain event eligibility. PostgreSQL user_badges retains award
authority. New Mongo collections hold only private goals, designs, rollout settings,
minimal telemetry and recompute jobs. There is no PostgreSQL schema migration.

## Expand and migrate

The source schemas add optional identity, attribution, timing and identity-review
fields. Old code ignores them. New code accepts unmigrated records conservatively.
New compound indexes are runnerId/status/runDate and runnerId/_id; private settings
have unique runner/year keys. Telemetry expires through a 30-day Mongo TTL index.
Production disables automatic collection/index creation for AnnualGoal, SummaryDesign,
YearInMotionSettings, YearInMotionTelemetry, YearInMotionJob, Submission and
AccumulatedActivitySubmission. Definitions remain additive. Before activation, an
approved operator must create the five derived collections and required indexes,
including unique owner/year keys and telemetry TTL. Do not call syncIndexes: it may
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

Before activation, record owner approval for policy copy, seven-day attribution,
30-day raw telemetry retention, staged rollout, backup/index writes and deployment
SHA. No remote staging exists; owner approved isolated local rehearsal on December 28.
Real local award/audit/Redis and backup/restore proof is complete. Verify physical
Safari/mobile browsers and human assistive-technology usability before activation.
Local measurements do not establish production capacity.
First edition stays 2026 after year rollover. Release has no fixed January deadline.

## Production activation checklist

Owner steps, in order. Nothing here has been run against production.

1. Back up MongoDB.
2. Deploy the merged SHA with HelloDeploy.
3. On a host with the production `MONGODB_URI`, create the collections and indexes. Run the
   dry run first and read the database name it prints.

   ```bash
   DOTENV_CONFIG_PATH=.env node src/scripts/create-year-in-motion-indexes.js
   DOTENV_CONFIG_PATH=.env node src/scripts/create-year-in-motion-indexes.js --apply --confirm=<database>
   ```

4. Check a real iPhone or Mac Safari and a screen reader on a local or isolated instance.
5. Set `YEAR_IN_MOTION_ENABLED=true` on the main server and the Render backup.
6. At `/admin/year-in-motion`, turn on `enabled` and `exportEnabled` together. The dashboard
   card offers a summary image, so it must not show while export is off. Leave campaign and
   analytics off until O03 is approved.
7. With an account that has approved runs, open the dashboard card, create a summary,
   download it and share it. An account with no approved runs cannot export.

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
notification. Old keys expire after 15 minutes. Goals/designs have separate optimistic
versions. Export checks source revision again after rendering.

Redis commands time out after 1,000 ms; a stalled connection cannot wait indefinitely.
Redis failure uses a bounded authoritative read. Each source is capped at 10,000
rows with a three-second Mongo query bound. Larger histories return an explicit
support-review state; increasing this limit needs measured operational work.
Recompute warms the same bounded private cache and cannot bypass eligibility.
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
The QR contains only `https://hellorun.online/year-in-motion`.

Marketing telemetry requires the existing Analytics consent. Opt-out removes session
attribution. Only the first eligible campaign touch persists for seven days, with a
random session key; no IP, alias, source metrics, proof or email are stored. Events
deduplicate per session/event/day. Counts under five are suppressed. Known bots are
excluded; unknown bots remain a documented measurement limitation. Signup events
follow actual account persistence. Share requested is not proof of publication.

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
staging gates.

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
not committed. Production restores remain separate approved operations.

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
