# Year in Motion production activation

## Documentation reconciliation snapshot — December 30, 2026, 10:32 PM Asia/Manila

This is a read-only follow-up to the owner's deployment, not another activation.
Public health/readiness pass and the generic page still displays the results CTA.
The served commit remains `unknown`, with build/start times unchanged from the
10:08 PM observation. The production inventory at `2026-12-30T14:32:22.795Z` shows:

| Observation | Result |
|---|---|
| Settings version | 1 |
| Feature / export | Both on |
| Campaign / analytics | Both on; correction under the approved plan remains pending |
| Telemetry expiry index | `{ expiresAt: 1 }`, `expireAfterSeconds: 0`; matches schema definition |
| Announcement ledger | 30 sent, 279 pending, two suppressed |

These are aggregate application delivery states, not inbox-delivery or adoption
measurements. The earlier 29 sent / 281 pending / one suppressed snapshot was an
earlier observation; it is not the current queue state. Counts will change with
worker cycles. Public readiness does not prove authenticated results or export.

All numbered specifications, the runner guide, capability matrix, operational
runbook and supporting trackers are now reconciled. See [implementation evidence](implementation-matrix.md)
and [improvement acceptance details](improvements.md). Historical test results are
reused only for unchanged feature source/tests; no new full regression, production
restore, deployment, switch or activity-data mutation was performed in this task.
Final documentation-check outcomes are recorded in the update log.


## Post-deployment verification — December 30, 2026, 10:08 PM Asia/Manila

The owner reported updating the production environment and deploying. Live checks
confirm a new running instance and an available public Year in Motion CTA:

- `/healthz` and `/readyz` pass. New build time is
  `2026-12-30T14:05:06.062Z`; startup is `2026-12-30T14:05:53.863Z`
  (10:05:53 PM Asia/Manila). The exact activation time was not observed.
- `/year-in-motion` now displays `Open my Year in Motion` linking to
  `/year-in-motion/open`, replacing the preparation message. The route requires
  the operator switch plus stored feature/campaign switches, so this verifies
  the production environment switch is effective.
- Stored settings remain version 1 with all four switches on. Feature and image
  export are enabled. Campaign and analytics remain enabled, contrary to the
  approved activation plan; disable them through the audited admin controls.
- The served commit remains `unknown`; exact release SHA/ID is unverified.
  `origin/main` remains `33fd3c26938658bb5162b03a129a900808f8f0d7`.
- Authenticated dashboard, recap, export, empty/incomplete-summary behavior and
  the Render backup remain unverified. No production settings were changed by
  these read-only checks.

Runners can sign in and open `/runner/year-in-motion?year=2026`, or use the
Year in Motion button in the runner dashboard header. The private runner feature
does not depend on the campaign switch; disabling campaign may return the generic
public page to its preparation message without disabling private results.

The earlier attempt below is retained as pre-deployment history. Production is
now enabled; activation acceptance remains incomplete until the switch correction
and authenticated verification pass.

## December 30, 2026 activation attempt

The owner authorized the activation plan, including a MongoDB backup, additive
index verification, the production environment switch, and audited rollout
settings. Campaign and analytics must remain disabled pending policy approval.
The owner previously confirmed physical Safari and screen-reader checks on
December 29. Activation has not been completed by this attempt.

### Verified evidence

- Target `origin/main`: `33fd3c26938658bb5162b03a129a900808f8f0d7`.
  [CI passes](https://github.com/4hprojects/helloRun/actions/runs/52761158324).
- Public `/healthz` and `/readyz` return HTTP 200. MongoDB is ready;
  Redis is not configured. The response identifies the HelloDeploy origin.
- The served commit remains `unknown`. The application reports build time
  `2026-12-29T08:02:43.272Z` and startup `2026-12-29T08:03:26.234Z`.
  The active release ID and SHA have not been established.
- Feature CSS and both JavaScript assets match the current checkout byte for
  byte. This verifies those assets, not the entire deployed revision.
- `/year-in-motion` returns HTTP 200 and says the feature is being prepared.
  The private runner URL redirects signed-out requests to `/login`.
- The configured MongoDB target is `hellorun_db`. Its known published
  `january-active-quest-2027` record matches the production publication record.
- `DOTENV_CONFIG_PATH=.env node src/scripts/create-year-in-motion-indexes.js`
  reports `Nothing to do.` All required feature collections and indexes already
  exist. No index application is needed for this inventory. This does not establish that
  every legacy activity has complete identity/date metadata.
- Stored settings are already version 1, last updated
  `2026-12-28T16:53:19.150Z`: `enabled=true`, `exportEnabled=true`,
  `campaignEnabled=true`, `analyticsEnabled=true`. These are observed existing
  values, not settings written by this activation attempt.
- All 35 focused `tests/year-in-motion-*.unit.test.js` tests pass on Node 22.23.1,
  with no failures or skips. Tests use an unreachable loopback MongoDB URI and
  empty PostgreSQL/Redis connection variables; they do not use production data.

### Backup

A full compressed logical MongoDB backup completed at **December 30, 2026,
10:05:48 PM Asia/Manila** in the private backup directory outside the repository.
The directory is mode 0700; archive and metadata files are mode 0600.

- Archive: `hellorun_db-before-yim-2026-12-30T14-01-40-193Z.archive.gz`.
- Compressed size: 6,481,846 bytes; decompressed archive: 65,116,985 bytes.
- SHA-256: `06f02a181439e816da823c28614094c1e015a0451b5af7d758c96da3c21dc45b`.
- `mongodump` 100.19.1 exited successfully; full gzip integrity validation passes.
- Local `mongorestore --archive --gzip --dryRun` exits 0 and reports
  `dry run completed`. This validates metadata parsing, not a full restore.
  The source is MongoDB 8.0.40 and the local target is 7.0.43; the tool warns that
  cross-version restores are unsupported. No restore writes were performed.
  A full restore must use a compatible MongoDB version and remains unverified.

This is not an oplog or point-in-time snapshot. No production environment,
rollout settings, index or activity-document changes were performed.

### Remaining operator work

HelloDeploy is reachable, but this environment has no authenticated deployment
session or configured production SSH host. Its sign-in page requires a human
Turnstile check. The local deployment database configuration did not establish
the active public release. No authentication bypass or session fabrication was
attempted.

1. Through the authenticated full-admin page `/admin/year-in-motion`, preserve
   `enabled=true` and `exportEnabled=true`, disable `campaignEnabled` and
   `analyticsEnabled`, and save with the current version and an activation reason.
   Use the existing audited controls; do not directly edit the settings document.
2. Set `YEAR_IN_MOTION_ENABLED=true` in the production HelloRun project's
   HelloDeploy environment, then deploy the verified full target SHA. Editing
   this workstation's `.env` does not update the live container. Verify served
   commit metadata and retain the former healthy release for rollback.
3. Identify and align the configured Render backup; its service identity and
   authenticated access remain unavailable here.
4. With an authorized runner session, verify the dashboard button, 2026 results,
   recap and PNG download. Verify empty/incomplete summaries block export. Do not
   create synthetic runner activities in production.
5. Record release ID/SHA, activation time in Asia/Manila, final switches, audit
   evidence and authenticated smoke results here.

The observed all-on stored campaign/analytics switches differ from the approved
activation plan. Resolve them before enabling the production environment switch.
The public landing page additionally requires `campaignEnabled`, so it can retain
its preparation message while private runner results are enabled.

Enabling the feature starts in-app announcements and up to 30 emails per day.
If activation verification fails, disable the environment switch and stored
feature/export switches. Retain additive indexes. Sent emails cannot be recalled.
