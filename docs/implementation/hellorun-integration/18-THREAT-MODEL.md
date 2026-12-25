# Threat model

**Status:** Implemented and repository-verified
**Last reconciled:** December 25, 2026
**Scope:** connected activity providers. Direct COROS needs its own model before any use.

| Threat | Control | Remaining risk |
|---|---|---|
| Restricted data reaches organizers, rankings or certificates | Deny-by-default registry, source check on submission, query filter, permanent 403 endpoint | A future query that bypasses the models |
| Callback replay or cross-account linking | State is random, single-use, expires in 10 minutes, and is tied to provider, account and session. One Strava account maps to one HelloRun account | None known |
| Redirect to another site | The resolved path is checked against three site sections | None known |
| Server tricked into calling another host | Named HTTPS hosts only, no redirects, 10-second and 2 MB limits | A provider host that is itself compromised |
| Token theft from the database | AES-256-GCM with a separate key | Anyone with both the database and the key. Key rotation is not automated |
| Token or code in logs and errors | Provider errors carry a code and host only | Strava's own error message is shown to the runner |
| Refresh race | One database lease per connection | A crash between Strava's answer and the save needs a reconnect |
| Access left live after deletion | Revocation retries for 24 hours, then the admin page shows it | The runner may need to remove HelloRun in Strava settings |
| Forged webhook | Optional subscription check, rate limit | Strava documents no signature. Someone who knows the subscription and athlete ids could disconnect that runner. No data is exposed and the runner can reconnect |
| Admin sees private data | The page shows counts only, and a test checks for identities and tokens | None known |
| Unapproved COROS use | The server never loads the client, live mode needs explicit approval, and writes are blocked before sending | A developer editing the allowlist |

## Key rotation

`STRAVA_ENCRYPTION_KEY` has no rotation tool. If it must change, disconnect every runner
first so access is revoked, then change the key. Runners reconnect afterwards. New providers
must use a separate purpose-scoped key through `encryptForPurpose`.
