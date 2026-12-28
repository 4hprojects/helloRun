# Verification record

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
