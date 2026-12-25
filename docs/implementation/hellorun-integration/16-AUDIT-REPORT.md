# Audit report

**Status:** Implemented and repository-verified
**Audited:** December 25, 2026, at `origin/main` `26efd41`

## Inventory

| Area | Files | Behavior found |
|---|---|---|
| Strava viewer | `src/services/strava.service.js`, `src/routes/strava.routes.js` | Private, on request, not stored. Off by default |
| Strava storage | `StravaConnection`, `StravaRevocationJob`, `StravaWebhookEvent`, `StravaDeletionReceipt` | Encrypted tokens, queues and receipts. No activities |
| Webhooks and worker | `src/services/strava-webhook.service.js`, `src/workers/strava-lifecycle-worker.js` | Deduplicated and retried. Activity events do nothing |
| COROS guide | `src/services/coros-strava-bridge.service.js` | Records setup state only |
| Data boundary | `src/utils/restricted-provider-scope.js` | Hides `source: strava` from ordinary submission queries |
| Google sign-in | `src/services/google-oauth.service.js` | Separate from connected providers |
| File import | `src/services/activity-file.service.js` | Runner uploads a file. Not a provider connection |

## Findings

| # | Finding | Result |
|---|---|---|
| 1 | Strava documents deauthorization as the string `"false"`. HelloRun recognised only the boolean, so such events were accepted and ignored | Fixed |
| 2 | Any refresh failure, including an outage, marked the connection revoked | Fixed |
| 3 | Parallel requests could each refresh. Strava invalidates the old token, so one could break the connection | Fixed |
| 4 | Admin user deletion left encrypted tokens in the database and access live at Strava | Fixed for new deletions. O10 covers past ones |
| 5 | Webhook posts were accepted from any sender | Reduced. See the threat model |
| 6 | Event pages could list "Strava activity import" although submission always returns 403 | Fixed |
| 7 | A refused connection looked like no connection, with no way to delete its data | Fixed |
| 8 | Provider requests had no timeout, size limit or redirect rule | Fixed |
| 9 | Disconnect recorded "completed" when Strava answered 400 or 401. Strava uses 401 for wrong app credentials, so access could remain live | Fixed |
| 10 | The return path accepted `/runner/..//evil.example`, which sends the browser to another site | Fixed |
| 11 | MongoDB could expire a revocation job first, leaving its receipt at "queued" for ever | Fixed |

## Policy matrix

Anything not marked allowed is denied. `src/config/activity-providers.js` is the enforced copy.

| Capability | Strava | COROS via Strava | COROS MCP | COROS Partner API |
|---|---|---|---|---|
| Connect | Allowed | Denied | Denied | Denied |
| Private view | Allowed | Denied | Denied | Denied |
| Persist, background sync, export | Denied | Denied | Denied | Denied |
| Event proof, organizer display | Denied | Denied | Denied | Denied |
| Rankings, certificates, achievements, analytics | Denied | Denied | Denied | Denied |

The COROS guide keeps working. It needs no capability because it handles no activity data.

## Sources checked December 25, 2026

- [Strava API Policy](https://www.strava.com/legal/api_policy), effective June 1, 2026: a
  user's data may be shown only to that user (2.3), cached for at most seven days (6.2),
  and not used for analytics (5.4). Section 6.1 contains an exception tied to athlete
  capacity. Its meaning is unclear and HelloRun does not rely on it.
- [Strava authentication](https://developers.strava.com/docs/authentication/) and
  [webhooks](https://developers.strava.com/docs/webhooks/): refresh tokens rotate, no webhook
  signature is documented, and `subscription_id` is in every event.
- [COROS MCP repository](https://github.com/coroslab/COROS-MCP) and the public metadata at
  `mcpus.coros.com`. The COROS support pages returned HTTP 403 and were not read.

## Philippine Data Privacy Act

These are engineering notes, not legal advice. The owner reviews them under O2.

- **Purpose and basis:** the runner asks to see their own activities and can withdraw.
- **Minimization:** no route, heart rate or activity is stored.
- **Retention:** tokens last until disconnect, deauthorization or account deletion. Webhook
  and revocation records expire after 24 hours. Deletion receipts hold no provider data.
- **Open:** how long to keep deletion receipts, whether consent versions need their own
  record, and incident-response contacts.

## Baseline

| Check | Result before changes |
|---|---|
| Unit tests | 2,861 of 2,863 passed |
| Integration tests, throwaway local databases | 553 of 556 passed |

Failures that existed before this work:

- Unit: `the commit resolves from the environment first, then from .git` fails in a Git
  worktree, where `.git` is a file.
- Unit: `single-article creator requires explicit review confirmation before apply` needs a
  `.env` with `MONGODB_URI`, which was deliberately not copied.
- Integration: `event leaderboard page and data endpoint render public-safe results`,
  `global leaderboard page renders event discovery cards`, and
  `registration package options omit incomplete rows`.

Tests ran on Node 22.23.1.
