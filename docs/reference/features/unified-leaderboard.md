# Unified leaderboard engine

One ranking engine (`src/services/leaderboard.service.js`) with an optional cache, an optional published read model and optional new readers. Every part is off by default, and a reader that cannot verify published data uses the live engine.

## Parts

| Part | Code |
|---|---|
| Shared in-process cache | `leaderboard-read.service.js`, `LeaderboardRevision` |
| Read model and backfill | `leaderboard-build.service.js`, `LeaderboardPublication`, `LeaderboardStanding`, `src/scripts/backfill-leaderboard-read-model.js` |
| Dirty marking and rebuilds | `models/plugins/leaderboard-dirty.plugin.js`, `leaderboard-dirty.service.js`, `leaderboard-update.service.js`, `leaderboard-update-worker.js`, `LeaderboardUpdateJob` |
| Own standings | `GET /api/leaderboard/my-standings`, `GET /events/:slug/leaderboard/my-standing` |
| Live refresh | `GET /api/public/homepage-leaderboards`, `public/js/leaderboard-live.js` |
| Visibility enforcement | `leaderboard-access.service.js` (always on) |

## Flags

Set to `true` to enable. Each needs a restart.

| Flag | Enables | Needs |
|---|---|---|
| `LEADERBOARD_SHARED_CACHE_ENABLED` | Cache for homepage, directory counts and event groups. Redis is not used while on | None |
| `LEADERBOARD_HOMEPAGE_TOP10_ENABLED` | Ten rows and the signed-in runner's own row | None |
| `LEADERBOARD_LIVE_REFRESH_ENABLED` | 30-second homepage refresh | Shared cache |
| `LEADERBOARD_READ_MODEL_ENABLED` | Change marking, rebuild worker, reconciliation | None |
| `LEADERBOARD_DIRECTORY_SUMMARY_ENABLED` | Directory counts and own rank on cards | Read model |
| `LEADERBOARD_DETAIL_SNAPSHOT_ENABLED` | Event page and own standing from published rows | Read model |

## Rollout order

1. Shared cache.
2. Homepage top ten, then live refresh.
3. Read model. Run the backfill dry run, review the row count, then run it with `--apply`.
4. Directory summaries, then the event page.

Set the same flags on every origin that shares the database. An instance with the read model off does not mark changes, so they wait for the hourly reconciliation.

## Backfill

```bash
node src/scripts/backfill-leaderboard-read-model.js            # dry run
node src/scripts/backfill-leaderboard-read-model.js --apply
```

The script reads `.env` unless `DOTENV_CONFIG_PATH` says otherwise. Check which database that is first.

## Rollback

Unset the flag and restart. No source collection is changed. The collections `leaderboardpublications`, `leaderboardstandings`, `leaderboardupdatejobs` and `leaderboardrevisions` hold only derived data.

## What to watch

- Log lines starting `[leaderboard-update-worker]` and `Leaderboard rebuild failed`.
- `leaderboardupdatejobs` rows whose `attempts` keeps rising; `lastError` gives the reason.
