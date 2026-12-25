# Decision log

**Status:** Implemented and repository-verified
**Last reconciled:** December 25, 2026

| # | Decision | Reason |
|---|---|---|
| D1 | Permissions live in a reviewed source file, not a database or admin screen | A policy change should need evidence and a code review |
| D2 | Saving a runner's consent never changes a permission | Consent does not override provider terms |
| D3 | `restricted-provider-scope.js` stays as it is | It protects historical records. A test now fails if a new submission source is added without a decision |
| D4 | Event pages no longer offer Strava import | It could never succeed. Saved event settings are kept |
| D5 | Google sign-in does not use the shared connection code | It identifies people and must not depend on provider settings |
| D6 | Strava keeps its URLs, session key, scopes and encryption key | Existing connections continue without reauthorization |
| D7 | One database lease guards token refresh | It works across processes and needs no Redis. The new fields are optional, so there is no migration |
| D8 | A refresh marks the connection revoked only for a 400 or 401 that does not name the application | Strava does not document this error. Outages and wrong credentials must not disconnect runners |
| D9 | Account deletion queues revocation instead of calling Strava | Bulk deletion must not wait on, or fail because of, Strava |
| D10 | The webhook subscription check is optional | The subscription does not exist yet (`REL-04`), and HelloDeploy treats uncommented names as required |
| D11 | The COROS MCP client connects to `mcpus.coros.com` | The metadata names that host as the resource. A token for one host should not be sent to another |
| D12 | The MCP client may call only `querySportRecords` | The other activity tools return heart rate or device details that HelloRun does not need |
| D13 | No Partner API or event-submission code was written | No permission exists, so there is no contract to build against |
| D14 | Integration tests use new local databases | Some suites empty whole collections, which would damage development data |
