# Decision and change log

For each decision record UTC, phase, issue, options, selection, rationale, evidence, risks, rollback and affected files. Append only.

## 2027-01-01, P01: package location and branch

- Copied the package from `docs/archive/todo-refinement/` to `docs/implementation/unified-leaderboard/`, as the package README asks. The original is left untouched and untracked.
- One branch, `feat/unified-leaderboard`, one commit per phase. Rollback: delete the branch; nothing is merged.

## 2027-01-01, P01: production scale

- Evidence: the largest ranked population is 44 registrations, and Redis is not configured.
- Options: full P01 to P10; or stop after shared cache, homepage and direct standings.
- Selection: full P01 to P10, as the approved plan states.
- Consequence: P03 and P04 are well ahead of current volume. Their flags stay off until measurements justify them. The in-process cache is the primary cache.

## 2027-01-01, P01: failing test for the 500 limit

- The plan asked for a failing test in P01. A failing test would block the phase gate, so the benchmark's `standingByExpectedRank` output is the reproduction. The regression test arrives with the fix in P08.

## 2027-01-01, P01: private leaderboard exposure

- Found live (see AUDIT.md). The package places authorization in P07.
- Selection: fix it as its own commit at the start of P02, so it can be released separately if the owner wants.

## 2027-01-01, P02: shared cache design

- Options: Redis with memory fallback; memory only, validated by a database stamp.
- Selection: memory only behind `LEADERBOARD_SHARED_CACHE_ENABLED`. Each read checks a revision counter (`leaderboardrevisions`) and, where relevant, event `updatedAt`.
- Rationale: production has no Redis, and a Redis entry carries no stamp. With the flag on, Redis is not used; with it off, behaviour is unchanged. This departs from "optional Redis" in the design.
- Cost: one to three small indexed reads per warm request. Each invalidation writes one counter, also with the flag off, so an instance with the flag on sees changes made by one with it off.
- Limits: 60 s TTL, 200 entries, 32 MB. Per process. Mutations without an invalidation call (AUDIT.md) stay stale for up to 60 s, as with the existing Redis cache.
- Rollback: unset the flag. The counter collection is additive.

## 2027-01-01, P03: read model shape

- Logical entities: `leaderboardpublications` holds both the manifest and the event summary; `leaderboardstandings` holds rows. The job collection arrives in P04.
- A row stores the engine's formatted entry per `variant` (metric, tracked metrics, flag rule), so filtering, cutoff, search and pagination can run unchanged over it. This replaces the design's separate `metric` and `policyVariant` fields.
- Rows are written for the public population before the public cutoff. The cutoff stays a read-time rule.
- Publication is a compare-and-set on `generation`. The previous generation is kept; older ones are deleted.
- Rollback: drop `leaderboardstandings` and `leaderboardpublications`. No source collection is changed. Indexes are created by Mongoose on the new, empty collections; `syncIndexes` is not used.
- Storage, measured locally: 5,400 rows are 7.4 MB uncompressed (about 1.4 KB per row), 1.1 MB stored and 0.9 MB of indexes. Two generations are retained, so double it. A race event stores one row per entry; an accumulated event stores one row per runner per variant.

## 2027-01-01, P04: update orchestration

- Flag: `LEADERBOARD_READ_MODEL_ENABLED` turns on marking and the worker. Off means no hooks run and no extra queries.
- Marking: a Mongoose plugin on Submission, AccumulatedActivitySubmission, Registration, Event and User (names only), chosen over per-call-site hooks because AUDIT.md lists many paths with none. It marks before and after each write. A failed pre-write mark fails the write.
- Not transactional. `bulkWrite` and direct collection writes are not hooked; hourly reconciliation compares a source fingerprint (counts and latest `updatedAt`) and also runs at startup.
- Rebuild scope: the whole event, not affected registrations. The largest ranked population is 44, and one code path is easier to keep correct.
- Privacy: while a job is pending, readers use the live engine. A withdrawn consent or changed visibility is therefore never served from the model. This replaces "revoke and fail closed" and needs no classification of which changes are restrictive.
- Readers also require an unchanged event `updatedAt` and a source check since the process started.
- Known limit: an instance with the flag off does not mark. Every origin sharing the database needs the same value, or its changes wait for the hourly check. A name change that misses its hook is not in the fingerprint and persists until the next rebuild.
- Leases last 2 minutes; failures back off from 10 s up to 15 minutes.
- Rollback: unset the flag. The job collection is derived.

## 2027-01-01, P05: homepage top ten and own rank

- Flag: `LEADERBOARD_HOMEPAGE_TOP10_ENABLED`. Off keeps five rows and no endpoint.
- The server-rendered HTML stays public. A signed-in visitor gets one request to `/api/leaderboard/my-standings` (1 to 20 event slugs, user from the session, `private, no-store`), which returns the runner's category top rows and own row together, so the two cannot disagree.
- This endpoint was planned for P08. It is built here; P08 moves it to indexed reads.
- No category selector: a unique index allows one registration per account and event, so the runner's registered category is shown.
- The own rank is ranked over the whole population, including ranks below the public cutoff, as `my-standing` already does. Listed rows respect the cutoff.
- With more than five rows the table is compacted and the secondary metric (pace) is hidden on the homepage.
- `findRunnerStanding` ranks without a page limit, which also fixes the 500 limit for this path. The old `getMyStanding` is replaced in P08.
- Startup reconciliation now lists only publicly visible events.

## 2027-01-01, P06: directory summaries

- Flag: `LEADERBOARD_DIRECTORY_SUMMARY_ENABLED`, which also needs `LEADERBOARD_READ_MODEL_ENABLED`.
- Events, filters, sorting and pagination are unchanged. Only the counts change source: the published summary when current, live aggregation for the rest in one batch.
- Own rank on cards uses the P05 endpoint, one request for the first 20 cards (the default page holds 12).
- "Process start" for trusting a publication is the real process start, not the time the module loaded.

## 2027-01-01, P07: event page from published standings

- Flag: `LEADERBOARD_DETAIL_SNAPSHOT_ENABLED`, which also needs `LEADERBOARD_READ_MODEL_ENABLED`.
- The publication is pinned once per request. Only the source of the ranked groups changes; cutoff, filters, search, pagination and presentation run as before, so routes and response shapes are unchanged.
- If a generation comes back with fewer rows than its manifest, the request uses the live engine.
- Signed-in responses from the page and data routes are now `private, no-store`, because they can carry the runner's standing and default category.
- `my-standing` and nearby runners still use the old 500-entry search until P08.

## 2027-01-01, P08: own and nearby ranks

- `getMyStanding` and `getNearbyRunners` now search the active category group built with every rank, not a 500-entry page. This fix is not behind a flag: ranks past 500 previously had no standing. One board build replaces two.
- With `LEADERBOARD_DETAIL_SNAPSHOT_ENABLED`, a ranked runner is read by index from the pinned generation: own row plus a position range of two either side. Filtered requests, event-wide views, unranked or pending runners and unregistered viewers use the full path.
- The batch endpoint from P05 now reports the generation it used. Its cap stays 20.
- Published groups are also held in the shared cache, keyed by generation.

## 2027-01-01, P09: live refresh

- Flag: `LEADERBOARD_LIVE_REFRESH_ENABLED`, which also needs `LEADERBOARD_SHARED_CACHE_ENABLED` so a poll stays cheap.
- One endpoint, `/api/public/homepage-leaderboards`, with an ETag of the revision plus the public rows. `Cache-Control: private, no-cache` keeps shared caches out. No directory endpoint: that page is not polled. The event page has no existing refresh and is unchanged.
- 30 s ±5 s, only while the tab is visible and the board on screen, no overlap, 10 s timeout, backoff to 5 minutes.
- Own standing is requested again only when the version changes.
- An event missing from a response has its rows removed from the page.
- Limits: a change with no invalidation call and no read-model hook does not move the revision, so a rank below the listed rows refreshes on the next page load. A newly listed event appears on the next page load.

## 2027-01-01, P10: retention and load results

- Reconciliation deletes every non-current generation older than one hour, including the previous one, so withdrawn names do not linger.
- Load targets were missed and are recorded as exceptions, not tuned away. The large event data response predates this work and changing it would change the API, so it is left as a follow-up.
