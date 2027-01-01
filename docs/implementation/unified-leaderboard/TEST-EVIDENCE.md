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
