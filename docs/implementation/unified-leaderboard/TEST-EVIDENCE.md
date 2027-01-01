# Test and benchmark evidence
For each run record UTC, phase, git SHA, environment and dataset, exact command, exit code, passed/failed/skipped counts, sanitized output/log path, known baseline failures, remediation and rerun. Observation: start/mid/end UTC checks, elapsed seconds, health/error/lag metrics and gate result. Benchmark: matched workload, p50/p95/p99, DB logical operations/read/write, docs examined, cache hits/misses, CPU/RSS, payload bytes and approval-to-visible latency. Label estimates versus measured data.


## P01, 2027-01-01, isolated workstation

- `npm run test:unit` at `81a3ce5f`: exit 0, 3,597 passed, 0 failed, 0 skipped (400 s).
- `node --test tests/benchmark-leaderboard-safety.unit.test.js`: 1 passed.
- `npm run lint:check`, `format:check`, `docs:check`: passed.
- Baseline: [baseline-p01.json](baseline-p01.json).
- Observation, local dev server on port 3001 with `.env.development`, `/healthz`, `/readyz`, `/`, `/leaderboard`: 11:46:56Z, 11:51:57Z and 11:56:57Z all 200, 0 error lines, 606 s. Gate: PASS.
