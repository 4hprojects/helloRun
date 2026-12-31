# Verification record

December 31: [personalized recap release and current evidence](../personalized-recap.md)
supersede earlier fixed-story/share contracts. Historical test records below retain
their original tested revisions. Deployment remains pending.

## December 31 personalized recap proof

Final integrated runtime `b16f2b58`: **3,534 unit tests passed**, zero failures or
skips. Subsequent edits change documentation only. Repository CI
[52876521217](https://github.com/4hprojects/helloRun/actions/runs/52876521217)
passes on `a6fac0d100f55e6b2c76c67ef488f505f250d911`. The owner will deploy manually;
production access is not required for the completed coding/verification task.
Deployment and authenticated production smoke remain owner actions.

Policy `yim-1.3.0`; implementation and access limits are recorded in
[personalized recap](../personalized-recap.md). Node 22.23.1: final 52 focused
units pass with zero failures/skips. The earlier full DB-free invocation passed
3,479 units before the final local-artwork conversion, extra artwork regression
and post-render eligibility guard; those later edits have focused proof.
Twenty isolated feature integrations pass, zero failures/skips, against dedicated
loopback MongoDB on port 27018 with PostgreSQL/Redis disabled. Chromium passes
57 layout/chapter/sheet checks plus keyboard, focus, cancellation, downloads,
quota errors, reduced motion and Studio metric cap. Fourteen highlight PNGs
produce 28 independent QR decodes at full size and 75% scale.
The synthetic [browser record](recap-browser-checks.json) contains no real runner data.
No production authenticated smoke or new release activation is claimed.

Commands used explicit `NODE_ENV=test`, `DOTENV_CONFIG_PATH=/dev/null`, empty
`DATABASE_URL`/`REDIS_URL` and test-only session secret. Unit commands:
`node --test tests/year-in-motion-*.unit.test.js` and `npm run test:unit`.
Integrations use `node src/scripts/run-test-group.js tests/year-in-motion.integration.test.js`
with the guarded loopback database. Temporary Chromium/independent-decoder tooling
changed no dependency manifest or lockfile. PNG review found missing embedded
WebP artwork; conversion to PNG fixes it. Mobile chapter label overflow was
found and corrected before the final browser pass. Existing historical records
below are preserved.

## December 31 walking and badge regression proof

See the [coverage correction record](../activity-coverage-fix.md) for behavior,
compatibility and pending deployment. Node 22.23.1: 43 focused units and 18 isolated
MongoDB feature integrations pass, zero failures/skips. Nine synthetic Chromium
layout/preview scenarios pass, including 320px at 200% text. Four fixed PNGs render;
syntax, non-rewriting format, documentation/link and diff checks pass. The initial
regression fixtures failed before correction. No production records were used as
test fixtures or modified; a separate authorized read-only diagnostic is not
represented as deployed HTTP acceptance. Earlier results below remain historical.


## Current evidence boundary — December 30, 2026

The commands and counts below preserve their original tested revisions and dates.
The December 28 full rehearsal was not rerun for documentation changes. The later
35-test focused unit run on checkout `33fd3c26` passed with zero failures/skips;
feature source/tests have not changed since that invocation, so its result is reused.
The full command used explicit `NODE_ENV=test`, unreachable loopback MongoDB,
empty `DATABASE_URL`/`REDIS_URL` and Node 22.23.1. No implicit production `.env`
was used for tests.

The owner reported manual Safari/screen-reader checks complete December 29 and
updated/deployed the production environment December 30. See the separate
[activation record](../production-activation.md) for public probes, read-only
settings/index/queue snapshots, backup limitations and unverified authenticated
flows. The earlier AT-SPI block and merge-only approval are retained as history,
not current manual-check or activation blockers. Exact served SHA remains unknown.

## Documentation reconciliation checks — December 30, 2026

`npm run docs:check` on Node 22.23.1 passes across 719 Markdown files, including
one H1, balanced fences, heading progression and relative-link existence.
`git diff --check` passes. A focused review maps all 24 numbered specifications
to implementation notes and confirms that historical requirements/artifacts remain
present. No source, test, dependency or runtime-consumed policy files are changed.
No application regression was rerun for this documentation-only task; unchanged
feature test evidence is identified above instead of reported as a fresh pass.

## Historical December 27 and 28 test record


Reconciled December 27, 2026. ROADMAP owner: YIM-01. Review base:
`be542fdf2dd744d0ca19269a3816a679b91f97e5` (integrated in `fe14891`).
Production/live verification remains an owner gate.

## Commands and results

All commands use Node 22.23.1. No production credentials/databases were accessed.
MongoDB is the loopback replica on port 27018; PostgreSQL is the existing local container.
The final integration run uses a dedicated database, preserving shared development data.

| Command | Result |
|---|---|
| `npm ci --ignore-scripts` | Current-main lockfile installed; no dependency manifest/lockfile changes |
| `npm run lint:check` | JavaScript/EJS syntax passes |
| `npm run format:check` | Non-rewriting format passes |
| `npm run docs:check` | Markdown/link audit passes |
| `NODE_ENV=test MONGODB_URI=mongodb://127.0.0.1:27017/hellorun_ci_unreachable DATABASE_URL= REDIS_URL= SESSION_SECRET=ci-only-not-a-production-secret npm run test:unit` | 2,948 pass on the final merged tree; zero failures/skips |
| `node --test tests/year-in-motion-*.unit.test.js` | 22 pass; zero failures/skips; repeated after final recognition links |
| `DOTENV_CONFIG_PATH=.env.development MONGODB_URI='mongodb://127.0.0.1:27018/hellorun_yim_review_test?replicaSet=rs0&directConnection=true' node src/scripts/run-test-group.js tests/year-in-motion.integration.test.js` | 17 pass; zero failures/skips |
| `DOTENV_CONFIG_PATH=.env.development MONGODB_URI='mongodb://127.0.0.1:27018/hellorun_yim_review_test?replicaSet=rs0&directConnection=true' npm run test:isolated` | 584 pass; zero failures/skips |
| `DOTENV_CONFIG_PATH=.env.development MONGODB_URI='mongodb://127.0.0.1:27018/hellorun_yim_smoke_test?replicaSet=rs0&directConnection=true' node src/scripts/run-test-group.js tests/*.smoke.test.js` | 61 pass across six suites; zero failures/skips |
| `node src/scripts/verify-year-in-motion.js --qr-module=/tmp/hellorun-yim-qa.r8CIcE/node_modules/jsqr --serve` | Four PNG sizes and eight independent QR decodes pass; compute/render/memory evidence recorded |
| `node src/scripts/check-year-in-motion-browser.js` | 15 Chromium scenarios pass |
| `node src/scripts/check-year-in-motion-firefox.js` | 15 Firefox scenarios pass |
| `node src/scripts/benchmark-year-in-motion-core.js /tmp/hellorun-yim-current-main` | 30 alternating warm samples per core route; [results](core-route-benchmarks.json) |
| `git diff --check` | Pass |

Local units reuse the available English tessdata model, so both real OCR cases ran.
Existing CI may skip its two optional OCR cases after lifecycle-disabled installation.
No Year in Motion test is skipped. Current remote results are authoritative at
[Repository checks](https://github.com/4hprojects/helloRun/actions/workflows/ci.yml).
The temporary independent decoder did not change application dependencies.
Benchmark RSS includes the decoder and raw QR buffers, rather than incremental server
memory or production peak usage. Staging must verify the real process budget.
The database benchmark records five warmups and cold-first latency separately.
Mixed cold/warm sampling previously showed a 1.2-second tail; the warm p95 rerun was
412 ms. These local samples do not establish cold-start or staging SLOs.

## Failures corrected or isolated

- Scoped an overly broad admin router; the December 24 rerun passed 2,741 units and 566 integrations.
- Fixed Studio grid/table widths and long footer links at 200% text; both browser matrices pass.
- Unified partial-migration identity and quarantined ambiguous legacy instants; migration reruns pass.
- Closed stripped-ID API residue detection with a database-computed boolean. Provider
  metric/name payloads stay outside the adapter projection; explicit foreign origins fail closed.
- Preserved current main's optional env convention, supported Git worktree metadata, and aligned
  the stale package fixture with its existing `imageUrl` and `notes` contract. Payment behavior is unchanged.
- A shared-development admin queue failure did not reproduce in the dedicated database;
  all 12 admin cases passed there. No shared data was deleted to clear the failure.
- Corrected the manual-file fixture's violation of one-time registration uniqueness.
- Used a Snap-accessible Firefox profile and waited for fixture readiness; production is unchanged.

## External gates

Historical December 27 gaps (superseded by December 28 continuation below):
remote staging access, local real-store interoperability, WebKit/native zoom and
assistive technology. See the updated local proof and remaining manual gates below.
Local measurements do not establish staging capacity.

Owner actions: review PR/evidence and consent/retention copy; verify backups, additive
indexes and migration targets; authorize merge, deployment and activation. Those production
operations were deliberately not run. See [owner actions](../OWNER-ACTIONS.md) and
the [rollback runbook](../operational-runbook.md).

## December 28 phase 8 continuation

Owner confirmed no remote staging exists and approved isolated local rehearsal.
Main `13b69944a269f06ace5652eed5e35992c6c7b5d5` is merged as `8f80c1d`.
Node 22.23.1 remains unchanged; no dependency changes. The earlier counts above
are historical proof, not claims for the final tree. Final regression results follow.

- `verify-year-in-motion-stack.js`: 14 real MongoDB/PostgreSQL/Redis checks pass,
  including binary backup/restore, real audit/award/cache paths, outages, rollback,
  quotas/concurrency and scoped deletion. Uses exact dedicated database
  `hellorun_yim_phase8_test` and own Redis on loopback port 6382.
- `check-year-in-motion-browser.js`: 15 Chromium scenarios pass.
- `check-year-in-motion-firefox.js`: 15 Firefox scenarios pass.
- `check-year-in-motion-webkit.js --playwright-module=/home/henz/Documents/MyProjects/HelloTasks/node_modules/playwright-core --webkit-executable=/home/henz/.cache/ms-playwright/webkit-2306/pw_run.sh`:
  15 Linux WebKit scenarios pass; existing cached build and driver recorded.
- `check-year-in-motion-native-zoom.js`: six native Firefox 200% zoom checks pass;
  browser UI zoom is confirmed through Firefox ZoomManager.
- `verify-year-in-motion.js --qr-module=/tmp/hellorun-yim-qa.r8CIcE/node_modules/jsqr`:
  four fixed PNG sizes and eight independent QR decodes pass. Latest timings were
  collected alongside regressions; interpret their contention, sample counts and
  raw memory separately from warm database and real HTTP export measurements.
- The main branch share-menu update removed a legacy collection copy selector.
  The integration assertion now verifies the new copy action and correct public
  collection URL; all four badge-route integration cases pass on rerun.

`check-year-in-motion-assistive.py` reports blocked: host AT-SPI isolation did not
meet its strict process-ownership guard. It stopped before traversing unowned
applications. Human screen-reader usability and physical Safari remain unavailable,
not passed. Native zoom, WebKit accessible-name checks and ARIA snapshots pass.
Production capacity, policy/retention approval, production indexes/migrations and
activation remain separate gates. No production operations were performed.

Final-tree DB-free regression: **3,037 tests pass, zero failures/skips**, including
24 focused Year in Motion units. Dedicated OCR integration invocation with
DATABASE_URL empty and OCR_TEST_MONGODB_URI set to the loopback
`hellorun_yim_ocr_phase8_test` database passes **48 tests in seven suites**, zero
failures/skips. This explicitly covers OCR suites whose safety guards skip the
general PostgreSQL-enabled integration invocation. A clean full integration rerun
is queued after the stale share-menu assertion correction.

The first December 28 general integration run completed 580 tests: 579 passed,
one failed on the removed `data-copy-collection-link` selector. The replacement
assertion verifies `data-share-action="copy"` and the owner’s exact public
collection URL. All four cases pass in the focused rerun. A clean general rerun
is in progress; the failed first run is retained as history, not reported as a pass.
GitHub run 52212849473 passes all gates on f2464ce: 3,035 unit passes, two
optional OCR skips and zero failures. Both skipped unit cases passed locally.

## Final clean results — December 28

The corrected full invocation `DOTENV_CONFIG_PATH=.env.development NODE_ENV=test
MONGODB_URI=mongodb://127.0.0.1:27018/hellorun_yim_review_test?replicaSet=rs0&directConnection=true
npm run test:isolated` completes **580 tests passed, zero failures, zero skipped
tests**, with seven OCR suites guarded out of the general environment. The separate
dedicated OCR invocation passes all 48 tests in those seven suites. All 17 Year in
Motion integrations pass. Local log: `tmp/yim-phase8-integration-clean.log`.

The same final run records 9,001 source rows with IXSCAN, five warmups and 20 warm
samples: p50 **303.77 ms**, p95 **359.70 ms**, cold-first **392.20 ms**. The
committed database-benchmarks.json is deliberately refreshed from that exact run.
Real HTTP export p95 is **934.99 ms** across four sizes; server RSS/high-water mark
is **308,264 KiB**. The latest eight-request preview burst completes three and
rejects five as slots become free; focused tests prove two active renders maximum.
Local results meet the initial warm-summary/export timing targets but do not
establish production capacity.

**Complete:** implementation phases 0–7; all available phase 8 automation, local
real-store interoperability, migration/rerun, binary backup/restore and rollback,
screenshots, QR, security, browser/zoom, benchmark and regression evidence.
**Failed:** no unresolved automated failures; the stale-assertion failure above
was corrected and the full clean rerun passes.
**Blocked:** physical Safari and human screen-reader usability; the AT-SPI probe
stopped at its ownership guard. Owner decision requested on deferring those checks
to activation while allowing merge with flags off.
**Skipped:** remote staging does not exist; owner approved isolated local substitute.
CI skips two optional OCR units, both passed locally. General integration guards
seven OCR suites, all covered by the dedicated zero-skip run.
**Owner actions:** resolve manual-check exception; approve production targets,
backup/index creation, policy/retention and activation. No production operation,
merge, deployment, feature activation or provider-data access was performed.

## Owner-approved merge gate — December 28

Owner explicitly approved merging after automated gates pass with all switches off,
retaining physical Safari and human screen-reader checks before activation. This
resolves the merge-readiness block above; it does not mark unavailable manual
checks passed or authorize production data/index changes or feature activation.
Final runtime head b412fc2 passes CI run 52214715111: 3,035 passes, two optional
OCR skips, zero failures; both skipped cases passed locally. Approval documentation
adds no runtime changes and receives the existing CI before merge.
