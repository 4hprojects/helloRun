# Release report

Date: 2027-01-01. Branch: `feat/unified-leaderboard`, from `main` at `81a3ce5f`.

**Not deployed.** Production is deployed by hand in HelloDeploy. No production data, index, flag or
backfill was changed. The post-release observation gate is unverified.

## Scope

P01 to P10 are implemented. How it works, flags, rollout, backfill, rollback and monitoring:
[unified-leaderboard reference](../../reference/features/unified-leaderboard.md).

| Phase | Commits | Content |
|---|---|---|
| P01 | `d93d4a4c`, `7e021223` | Audit and baseline |
| Privacy fix | `8552c9fe` | Enforce `registered_only` and `private_until_published`; not flagged, can be cherry-picked |
| P02 | `3c7a00ca` | Shared cache |
| P03 | `eb82ce0f` | Persisted standings |
| P04 | `bca8bceb` | Dirty marking, worker, reconciliation |
| P05 | `003054c2` | Homepage top ten and own row |
| P06 | `e1727de8` | Directory summaries |
| P07 | `daa492a9` | Event page from published standings |
| P08 | `97b617a3` | Own and nearby rank; 500-rank limit removed, not flagged |
| P09 | `becc9fa3` | Live refresh |
| P10 | see the pull request | Retention fix, load test, documentation |

Deviations:

- The package was under `docs/archive/todo-refinement/`, not the path in the request. It was copied here.
- The directory has no refresh endpoint, and the event page gained no live refresh.
- Volume does not yet justify P03 and P04: the largest event had 44 ranked registrations. They ship off.

## Migration and backfill

Four new collections (revision, publication, standing, update job). No existing document changes.
Backfill is a dry run by default. Storage measured locally: 5,400 rows, 1.1 MB stored, 0.9 MB indexes.
Backfill time locally: 2.5 s at 10k activities, 6.4 s at 99k.

## Verification

See [TEST-EVIDENCE.md](TEST-EVIDENCE.md). Unit 3,619 passed. Integration 636 tests in 85 files,
635 passed, 1 skipped, flags off; leaderboard files also run with flags on. The six smoke test files
were not run.

## Performance

Local workstation measurements, not production ones. Other processes, including another test run, may
have shared the machine; load was not controlled.

Matched single calls, baseline to flags on ([P01](baseline-p01.json), [P08](benchmark-p08.json)):

| Call | DB operations | p95 ms |
|---|---|---|
| Homepage | 32.4 to 3.2 | 1106 to 8 |
| Directory | 5 to 2 | 68 to 12 |
| Own standing, accumulated | not re-counted | 629 to 34 |

HTTP load over four pages, closed loop with no think time, 10 s per level, one server process
([10k](load-p10-10k.json), [99k](load-p10-100k.json)):

| Viewers | 10k off: p95 / errors | 10k on: p95 / errors | 99k off: p95 / errors | 99k on: p95 / errors |
|---|---|---|---|---|
| 10 | 7.1 s / 0 | 0.29 s / 0 | 11.9 s / 0 | 0.56 s / 0 |
| 50 | 29.5 s / 0 | 1.7 s / 0 | 38.9 s / 8 | 4.0 s / 0 |
| 100 | 37.4 s / 0 | 3.4 s / 0 | 34.9 s / 45 | 7.9 s / 0 |
| 500 | 60.0 s / 342 of 525 | 19.6 s / 0 | 60.4 s / 464 of 500 | 33.2 s / 0 |
| 1000 | 60.0 s / all | 29.8 s / 0 | 60.6 s / all | 37.3 s / 147 of 1209 |

Unmet or unmeasured targets:

- **Public p95 under 200 ms: not met under load.** Single warm requests took 11 to 41 ms. Throughput
  levels off near 45 requests per second (10k) and 30 (99k) at about one CPU core. The event data
  responses are 409 KB and 883 KB with the flags on and off; building and sending them is the likely
  limit. This was not profiled.
- **Own standing p95 under 200 ms:** 139 ms at 10k, 235 ms at 99k. Not met at 99k.
- **90% fewer ranking database operations:** met for the homepage only. Under the load mix, reads per
  request fell from about 21 to about 6 at 10k.
- **95% warm cache hits:** not measured.
- **Approval to visible under 45 s:** server side 0.1 s and 0.4 s, because readers use the live engine
  while a rebuild is pending. An open page adds up to 35 s of polling. Not measured as a p95.
- Not covered: 1m activities, Redis, write counts, job lag under load.

Memory with flags on stayed between 320 and 477 MB.

## Security and privacy

- Production exposes the `private_until_published` standings of `july-active-quest-virtual-run` until
  `8552c9fe` is deployed (OT-1).
- Personal responses are `private, no-store` and take the user from the session.
- Public responses carry no runner identifiers beyond what the existing pages already sent.
- Replaced standings are deleted after an hour, so withdrawn names are not retained.

## Observation

P01 to P10 each have a 10-minute local gate in [PROGRESS.md](PROGRESS.md). Local observation is not
production observation.

## Rollback

Unset the flag and restart. The previous path is still in place for every flagged reader. The privacy
fix and the 500-rank fix are not flagged and need a code revert. The new collections can stay.

## Remaining risks

- With the read-model flag on, a failed dirty mark fails the source write, because the mark runs first.
- An instance with the flag off records no changes; they wait for the hourly reconciliation (OT-2).
- `bulkWrite`, direct collection writes and a name change that misses its hook are not marked.
- No test ran two worker processes at once.
- Newly listed homepage events appear only on reload.
- Not checked in a browser: hidden tab, session expiry, event withdrawal, keyboard, reduced motion.

## Owner tasks and next steps

[OWNER-TASKS.md](OWNER-TASKS.md). The next useful improvement is to profile and shrink the event data
response.
