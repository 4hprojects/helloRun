# Test and benchmark evidence
For each run record UTC, phase, git SHA, environment and dataset, exact command, exit code, passed/failed/skipped counts, sanitized output/log path, known baseline failures, remediation and rerun. Observation: start/mid/end UTC checks, elapsed seconds, health/error/lag metrics and gate result. Benchmark: matched workload, p50/p95/p99, DB logical operations/read/write, docs examined, cache hits/misses, CPU/RSS, payload bytes and approval-to-visible latency. Label estimates versus measured data.


## P01, 2027-01-01, isolated workstation

- `npm run test:unit` at `81a3ce5f`: exit 0, 3,597 passed, 0 failed, 0 skipped (400 s).
- `node --test tests/benchmark-leaderboard-safety.unit.test.js`: 1 passed.
- `npm run lint:check`, `format:check`, `docs:check`: passed.
- Baseline: [baseline-p01.json](baseline-p01.json).
- Observation, local dev server on port 3001 with `.env.development`, `/healthz`, `/readyz`, `/`, `/leaderboard`: 11:46:56Z, 11:51:57Z and 11:56:57Z all 200, 0 error lines, 606 s. Gate: PASS.

## P02, 2027-01-01, isolated workstation

- `npm run test:unit`: exit 0, 3,610 passed, 0 failed. `lint:check`, `format:check`: passed.
- `DOTENV_CONFIG_PATH=.env.development node src/scripts/run-test-group.js` with `leaderboard-shared-cache`, `leaderboard.service`, `event-leaderboard-routes` integration tests: 20 passed, 0 failed.
- Privacy fix (`8552c9fe`): existing route tests 5 of 5 including the new visibility case; `leaderboard-access` unit tests 4 of 4.
- Local benchmark, same fixtures as P01. Flag off matches the baseline. Flag on ([benchmark-p02.json](benchmark-p02.json), includes the cold first call in averages and percentiles):

| Call | DB ops off → on | p50 ms off → on | p95 ms off → on |
|---|---|---|---|
| Homepage slides | 32.4 → 5.5 | 769 → 4.4 | 988 → 12.9 |
| Directory | 5 → 3.1 | 60 → 7.5 | 123 → 13.9 |
| Accumulated leaderboard | 4 → 2 | 221 → 14 | 332 → 20 |
| Own standing, accumulated | 11 → 7 | 441 → 30 | 514 → 34 |

- Ranks 501 and 600 still return no standing (fix is P08).

## P03, 2027-01-01, isolated workstation

- `leaderboard-read-model` integration test: 6 passed (parity for every variant, retention, dry run, failed and overtaken publication, index plans).
- Backfill on the benchmark fixtures: dry run then `--apply`, 6 events, 5,400 rows, 0 failed.
- `npm run test:unit`: 3,610 passed, 0 failed. `lint:check`, `format:check`: passed.

## P04, 2027-01-01, isolated workstation

- `leaderboard-update` integration test: 11 passed (off by default, debounce and max wait, consent withdrawal, saves, names, deletes, missed write, change during build, lease and fencing, retry, restart, unpublish).
- 29 submission, runner, payment, registration, approval and leaderboard integration files with `LEADERBOARD_READ_MODEL_ENABLED=true`: 273 passed, 0 failed.
- `npm run test:unit`: 3,610 passed, 0 failed. `lint:check`, `format:check`: passed.
- Not covered: two worker processes running at once. Lease takeover was tested in one process.

## P05, 2027-01-01, isolated workstation

- `leaderboard-my-standings` unit 4 passed; integration with read-model, update, route and service suites 40 passed (ranks 1, 10, 11, 500, 501, 620, cutoff 5, states, no identifiers, 5 versus 10 rows).
- `npm run test:unit`: 3,614 passed, 0 failed. `lint:check`, `format:check`: passed.
- Headless Chrome, seeded scratch database, signed in as the 12th runner, 1280 px and 375 px: ten rows plus the own row, 1 standings request, no horizontal overflow. Board height 704 px and 756 px.
- Console: two Content Security Policy blocks for `ep1.adtrafficquality.google` from the ad script; unrelated to this change.
- Not checked: keyboard and reduced-motion behaviour by hand. The carousel code is unchanged.

## P06, 2027-01-01, isolated workstation

- `leaderboard-directory-summary` integration: 2 passed (same cards, totals and order as live counting over 8 filter and sort combinations; 0 source aggregations when current, live counting for a pending event).
- Update, route and service integration suites passed with it. `npm run test:unit`: 3,614 passed. `lint:check`, `format:check`: passed.
- Benchmark ([benchmark-p06.json](benchmark-p06.json)): directory 5 → 3 DB ops, p50 49 → 5.7 ms, p95 68 → 9.4 ms.
- Headless Chrome, signed in: both cards show "Your rank: 12 of 14 in 5K", 1 request, no horizontal overflow.

## P07, 2027-01-01, isolated workstation

- `leaderboard-read-model` integration: 8 passed. The page output is identical from a published generation and from the sources over 18 option sets (distance, status, mode, search, page, steps, elevation, consistency), with 0 source reads. A generation with a missing row is refused.
- Route and service suites passed with the read-model, snapshot and cache flags on. `npm run test:unit`: 3,614 passed. `lint:check`, `format:check`: passed.
- One run of the three files with flags on failed the zero-read assertion (1 read). The counter also counted Mongoose's background `createIndex`; after counting reads only, 3 of 3 runs passed 25 of 25. The cause is inferred: the failing run did not log the operation.

## P08, 2027-01-01, isolated workstation

- `leaderboard-my-standings` integration: ranks 1, 500, 501 and 620 with exact neighbours; cutoff 5; indexed path identical to the full path for 9 runner states at two cutoffs, with no unbounded standings query.
- With service, route, read-model and shared-cache suites: 37 passed. `npm run test:unit`: 3,614 passed.
- Benchmark ([benchmark-p08.json](benchmark-p08.json), cache, read model and snapshot on): own standing p95 30 ms (race), 34 ms (accumulated); baseline 130 and 629 ms. Ranks 501 and 600 now resolve.
- Measured in process against local Mongo, not over HTTP.

## P09, 2027-01-01, isolated workstation

- `leaderboard-live` unit: 5 passed (interval and ETag, hidden or offscreen pause and catch-up, brief absence, backoff, no overlap). Shared-cache integration: 200, then 304, then 200 after an invalidation, no identifiers, 404 with the flag off.
- `npm run test:unit`: 3,619 passed. `lint:check`, `format:check`: passed.
- Headless Chrome, signed in, 1280×1000: no poll before 30 s; 1 poll and no second own-standing request with nothing changed; after moving the runner's time and advancing the revision, rank 12 → 1 on screen with 2 polls and 2 own requests in total; scrolled offscreen for 40 s, no further requests.
- Not checked in a browser: hidden tab, session expiry, event withdrawal.

## P10, 2027-01-01, isolated workstation

- `DOTENV_CONFIG_PATH=.env.development node src/scripts/run-test-group.js tests/*.integration.test.js`, flags off: exit 0, 636 tests in 85 files, 635 passed, 0 failed, 1 skipped.
- `leaderboard-update` integration with the retention case: 12 of 12.
- `node src/scripts/load-leaderboard.js` ([10k](load-p10-10k.json)) and `--runners=1000 --activities=33` ([99k](load-p10-100k.json)): exit 0. Results and unmet targets in [RELEASE-REPORT.md](RELEASE-REPORT.md).
- The first load run exited 1 at the freshness step. Cause: the script compared public runner names, which are all `Runner N.` in the fixtures. It now compares the leader's user id.
- The six smoke test files were not run.
- `npm run test:unit`: exit 0, 3,619 passed, 0 failed, 0 skipped (569 s). `lint:check`, `format:check`, `docs:check`: passed.
