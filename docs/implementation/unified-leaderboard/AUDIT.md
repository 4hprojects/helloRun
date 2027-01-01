# P01 audit and baseline

Source revision audited: `81a3ce5f`. Date: 2027-01-01.

## Read paths

| Consumer | Entry point | Source reads |
|---|---|---|
| Homepage | `home.controller.js` → `getHomepageLeaderboardSlides` | Discovery on every request, then one `getEventLeaderboard` per slide with verified results (top 5, 6 slides) |
| `/leaderboard` | `leaderboard.controller.js` `getLeaderboard` → `getLeaderboardDiscoveryData` | `Event.find` plus two held-registration lookups and two aggregations, uncached |
| `/events/:slug/leaderboard`, `/data` | `getEventLeaderboard` | Event lookup, base groups (Redis cache, 60 s, key `leaderboard:v7:`), recognition reads outside the cache in some settings |
| `/events/:slug/leaderboard/my-standing` | `getMyStanding` → `getNearbyRunners` | Two or more full leaderboard builds |

## Ranking semantics to preserve

| Case | Rule | Code |
|---|---|---|
| Race result | `elapsedMs`, `reviewedAt`, `submittedAt`, `createdAt` ascending; one entry per submission; rank is the position within the category | `getRaceResultEventEntries`, `buildEventLeaderboardGroups` |
| Accumulated distance, steps, elevation | Total per registration descending; equal totals share a rank; order among ties by last contributing `submittedAt`, then registration id | `compareAccumulatedRows`, `rankAccumulatedRows` |
| Consistency | Days in Asia/Manila with at least 2,000 steps or 1 km; minimum 15 days; tie-break steps, distance, elevation | `getAccumulatedConsistencyEntries`, `compareConsistencyRows` |
| Event-wide views | Steps, elevation and consistency across all categories, always excluding flagged entries | `buildEventWideLeaderboardGroup` |
| Public cutoff | Applied after ranking, before search and pagination | `applyPublicRankCutoff` |
| Consent | Excluded when `consentToLeaderboard === false` or display preference is `hidden` | `isRegistrationPublicOnLeaderboard` |
| Pending | Shown only when `showPending`; held-payment registrations excluded | `getPendingEventEntries` |
| Flags | `hideFlagged` defaults to true | `resolveEventLeaderboardSettings` |

## Mutation matrix

"Invalidates" means the current code clears the leaderboard cache after the change.

| Mutation | Code | Invalidates |
|---|---|---|
| Manual review, single | `reviewSubmission` | Yes |
| Manual review, accumulated | `reviewAccumulatedActivitySubmission` | Yes |
| Auto approval | `applyAutoApprovalIfEligible`, `applyAccumulatedAutoApprovalIfEligible` | Yes |
| Approval reversal | `approval-reversal.service.js` | Yes |
| Organizer correction and accepted edit suggestion | `applyCorrection` | Yes |
| Admin correction | `applyAdminSubmissionCorrection` | Through `applyCorrection` or `applyAdminCorrectionWithHistory` |
| Rejected entry edit and resubmission | `editRejectedSubmissionMetadata`, `resubmitSubmission` | Edit yes; resubmission to verify in P04 |
| New pending entry | `createSubmission`, `createAccumulatedActivitySubmission` | To verify in P04 |
| Payment release | `releaseHeldActivities` | Yes |
| Payment hold or rejection | `payment-decision.service.js` | No |
| Consent and display preference | `registration-details.service.js` callers | Yes |
| On-site result materialised | `onsite-result-submission.service.js` | No |
| Guest claim materialised | `guest-registration-claim.service.js` | No |
| Runner name or account change | `user.save()` in profile and admin controllers | No |
| Event settings, category, visibility, publish state | organizer and admin event saves | No (settings are read fresh, names and groups can be stale for 60 s) |
| Registration transfer, cancellation, import, walk-in | their services | No |
| Data cleanup, Strava remediation, maintenance scripts | `test-*-cleanup.service.js`, `remediate-strava-data.js`, `src/scripts/` | Partly |

A change with no hook is why P04 needs source revision reconciliation and not only hooks.

## Confirmed defects

1. **Private leaderboards are publicly readable.** `leaderboardSettings.visibility` values `registered_only` and `private_until_published` are filtered only on the homepage. `getEventLeaderboardPage`, `getEventLeaderboardData` and `getEventLeaderboardMyStanding` never check them. Verified in production on 2027-01-01 by an anonymous request: `july-active-quest-virtual-run` (`private_until_published`) returned 3 standings entries.
2. **No official standing past rank 500.** `getMyStanding` searches a 500-entry page. The isolated benchmark returned `null` for ranks 501 and 600.

## Environment

- Production `/readyz`: Mongo ready, Redis `not_configured`. The leaderboard therefore has no cache in production.
- Production `/healthz` reports `build.commit: unknown`, so the served revision cannot be proven.
- Production volume (read-only counts): 88 published events, 2,900 registrations, 1,088 race submissions, 2,077 accumulated activities. The largest ranked population of one event is 44 registrations.
- Local: Node v20.20.2 while `package.json` asks for 22 or later. CI runs Node 22.
- Supabase `rankings` sync (`ranking.service.js`) is separate from these read paths and stays unchanged.

## Baseline (isolated, measured)

`node src/scripts/benchmark-leaderboard.js`: 6 events, 600 runners each, 5 activities per runner on accumulated events, local Mongo 7, no Redis, 30 iterations. Raw output: [baseline-p01.json](baseline-p01.json). These are local measurements, not production ones.

| Call | DB ops | p50 ms | p95 ms | Payload bytes |
|---|---|---|---|---|
| Homepage slides | 32.4 | 785 | 1106 | 8,770 |
| Directory | 5 | 49 | 68 | 5,636 |
| Race leaderboard | 4 | 47 | 59 | 369,892 |
| Accumulated leaderboard | 4 | 214 | 265 | 796,993 |
| Own standing, accumulated | 11 | 451 | 629 | 8,628 |
