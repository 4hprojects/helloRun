# Consolidated owner action register

**Last reconciled:** December 25, 2026

Never paste passwords, tokens or client secrets into chat, documents or the repository.

| ID | Task | Blocks | Depends on | Status |
|---|---|---|---|---|
| O1 | Approve one live COROS MCP test with your own account | Phase 4 live test | O7 | Pending |
| O2 | Review privacy and consent wording | Strava release | None | Pending |
| O3 | Send the COROS Partner API application | Phase 9 | None | Pending |
| O4 | Get written permission for storage, sync and event use | Phase 10 | O3, O8 | Pending |
| O5 | Add approved COROS credentials to the secret manager | Partner API test | O3, O4 | Pending |
| O6 | Approve production enablement | Strava release | `REL-04`, O2 | Pending |
| O7 | Read the COROS MCP and Partner API pages | O1 | None | Pending |
| O8 | Confirm the Strava tier and ask about section 6.1 | Strava release, O4 | None | Pending |
| O9 | Record the Strava webhook subscription id | Webhook check | `REL-04` | Pending |
| O10 | Count connections left by deleted accounts | Cleanup decision | None | Done December 25, 2026: 0 orphaned |

## O1. Live COROS MCP test

1. Finish O7. Stop if the terms do not allow it.
2. In the repository on your own computer, run:
   `COROS_MCP_LIVE_TEST_APPROVED=yes node src/scripts/coros-mcp-harness.js live`
3. Open the printed address, check that it is on `mcpus.coros.com`, and sign in.

**Expected:** the terminal shows the reply type and "The access token was revoked." It prints
no activity. If sign-in fails, your account may belong to another COROS region. Report the
error text.

## O2. Privacy and consent wording

1. Read the Connected Apps section and both Strava dialogs on `/runner/profile`.
2. Compare them with the live Privacy and Data Usage policies.
3. Confirm the open points under "Philippine Data Privacy Act" in
   [the audit report](16-AUDIT-REPORT.md), with legal advice if needed.

**Expected:** a dated note approving the wording or listing changes.

## O3. COROS Partner API application

1. Check the details in the
   [application packet](../../reference/architecture/integrations/coros-partner-api-readiness.md).
2. Read and accept COROS's terms yourself, then submit through the
   [official form](https://support.coros.com/hc/en-us/articles/17085887816340-Submit-an-API-Application)
   or `api@coros.com`.

**Expected:** a dated acknowledgement kept in the compliance record. Tracked as `SYNC-01`.

## O4. Written permissions

Ask each provider separately about storage, background sync, event proof, organizer display,
rankings, certificates and achievements. A general approval is not enough.

**Expected:** a written answer for each use, kept outside the repository.

## O5. COROS credentials

After approval only, add the credentials in HelloDeploy's secret settings. Tell the developer
the variable names, not the values.

## O6. Production approval

Review the test evidence in [the tracker](15-IMPLEMENTATION-TRACKER.md) and the
[release steps](19-RELEASE-AND-ROLLBACK.md), then record a dated approval naming the commit SHA.

## O7. COROS terms

The support pages refuse automated reading, so this needs a browser.

1. Open [Build on COROS MCP](https://support.coros.com/hc/en-us/articles/53181619102996-Build-on-COROS-MCP),
   [Partner API Access](https://support.coros.com/hc/en-us/articles/53181766856724-Partner-API-Access)
   and the [COROS terms](https://coros.com/terms).
2. Note whether they allow a service with many users, storing a summary, background access,
   and showing data to an event organizer.

**Expected:** the relevant wording and the date you read it. If a page says nothing about a
use, treat it as not allowed and ask COROS.

## O8. Strava tier

1. Open <https://www.strava.com/settings/api> and note the tier, athlete capacity and any
   subscription requirement.
2. Add this question to the
   [Strava request](../../reference/architecture/integrations/strava-event-evidence-request.md):
   does the athlete-capacity exception in section 6.1 of the API Policy allow a runner's
   chosen activity to be shown to an event organizer?

**Expected:** the tier is recorded and the question is sent. Tracked as `SYNC-01`.

## O9. Webhook subscription id

1. After the subscription exists, run `npm run strava:webhook:verify` where the production
   settings are available.
2. Copy the numeric `id` into `STRAVA_WEBHOOK_SUBSCRIPTION_ID` and restart.

**Expected:** `/admin/integrations` shows the webhook subscription check as on. If the number
is wrong, Strava's own events are refused, so check it twice.

## O10. Connections left by deleted accounts

1. Where production settings are available, run `npm run strava:audit:orphans`. It only reads
   and prints two counts.

**Expected:** `"orphaned": 0`. If it is higher, do not delete the records by hand. The access
must be revoked at Strava first, and that cleanup needs your separate approval.
