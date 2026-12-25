# Release and rollback

**Status:** Operational work pending
**Last reconciled:** December 25, 2026
**Priority owner:** `REL-04` in [ROADMAP.md](../../ROADMAP.md)

PR #79 (`f411c71`) was deployed on December 25, 2026 with both flags `false`. Health,
readiness, the admin page and O10 were checked. Step 5 was not recorded. Releasing this code
does not turn on any integration.

## Settings

| Name | Default | Meaning |
|---|---|---|
| `STRAVA_PRIVATE_VIEWER_ENABLED` | `false` | Private Strava view and the COROS guide |
| `COROS_DIRECT_INTEGRATION_ENABLED` | `false` | Reserved. Setting it enables nothing |
| `STRAVA_WEBHOOK_SUBSCRIPTION_ID` | unset | Refuses webhook posts that name another subscription |

## Release steps

1. Merge after CI passes. Record the full commit SHA.
2. Deploy that SHA with both flags `false`, using the
   [deployment runbook](../../operations/deployment-runbook.md).
3. Check `/healthz` and `/readyz`. Strava should read `disabled`.
4. Open `/admin/integrations` as an administrator. Expect counts and no names.
5. Open an event that used to list "Strava activity import". It should no longer appear.
6. Complete owner task O10.
7. Continue with the [Strava launch gate](../private-strava-viewer-launch.md) only when
   `REL-04` is unblocked.

No database migration is needed. Two optional fields are added to `StravaConnection` when a
token is refreshed.

## Rollback

1. To stop private viewing, set `STRAVA_PRIVATE_VIEWER_ENABLED=false` and restart. Runners
   can still disconnect, and queued revocations still run.
2. To remove the code, redeploy the previous SHA. Older code ignores the new fields.
3. Deletion receipts with the reason `account_deletion` stay readable. Older code never edits
   them except to update their status.

## Unconfirmed access removal

`/admin/integrations` shows this when Strava did not confirm a revocation within 24 hours.
HelloRun has already deleted its own copy, including the token, so it cannot retry.

1. Check that the Strava client id and secret are correct. Wrong credentials cause this for
   every runner.
2. If the account still exists, ask the runner to open Strava, then Settings, My Apps, and
   revoke HelloRun.
3. If many are affected, contact Strava developer support.

## Beta gate

Enable for a designated runner first, and only after `REL-04` is complete, O2 is approved and
the owner gives O6.
