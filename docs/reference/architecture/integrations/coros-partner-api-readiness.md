# COROS Partner API Readiness

Status: **not approved; direct integration disabled**

HelloRun's current COROS feature is a guided native COROS-to-Strava setup. It
does not authenticate with COROS, receive COROS credentials, or request COROS
activity data. Runners can add a `.FIT` or `.TCX` file they exported themselves when
`ACTIVITY_FILE_IMPORT_ENABLED` is on; that import does not contact COROS.
`COROS_DIRECT_INTEGRATION_ENABLED` must remain `false` until all
approval gates below are complete.

## Application packet

- Platform: HelloRun, operated by Henson M. Sagorsor / 4HProjects, Benguet,
  Philippines
- Product URL: <https://hellorun.online>
- Privacy contact: `4hprojects@proton.me`
- Requested use: a runner connects COROS, then chooses which activities to submit to
  events they joined. The event's organizer sees the submitted date, distance, duration,
  activity type, elevation, and device. An approved result may appear in event results
  and count toward a certificate or badge.
- Also requested: notice of new activities, so a runner can be offered a recent run.
  Nothing would be submitted without the runner's action.
- Not requested: heart rate, sleep, health metrics, GPS routes, or advertising use
- Until COROS approves this use in writing: no event evidence, organizer access,
  rankings, certificates, achievements, analytics, or automatic activity sync
- Proposed OAuth return path: `https://hellorun.online/integrations/coros/callback`
- Security baseline: OAuth state binding, encrypted tokens, least privilege,
  rate limits, revocation/deauthorization handling, deletion confirmation, and
  no activity-payload persistence

## Questions for COROS

1. Does a platform of HelloRun's size qualify, and what evidence do you need?
2. Is there a fee, and how long does review take?
3. May a runner consent to an event organizer seeing a submitted activity?
4. May approved results appear on event leaderboards, including for events with an entry
   fee or paid merchandise?
5. How long may a submitted summary be kept, and what must be deleted on disconnect?
6. Are webhooks, deauthorization notices, and a test environment available?
7. What are the rate limits and the activity-history window?

## COROS MCP alternative

COROS's support site reportedly offers a self-service MCP route that needs no application.
This is unverified: the support pages returned HTTP 403 to automated reading on December
25, 2026. Before any prototype, open the page below in a browser and confirm that the terms
allow a multi-user web service, event use, and storage of a summary.

## Approval gates

1. Submit the official COROS Partner API application and the required company,
   technical-contact, security, and redirect-URI details to `api@coros.com`.
2. Store the written approval and the applicable API terms outside the source
   repository in the controlled compliance record.
3. Review permitted fields, scopes, retention, deletion, webhook, and display
   rules against the requested use above.
4. Produce a separate implementation and threat-model review. Do not reuse the
   Strava token model or enable official event submissions.
5. Issue credentials through the production secret manager only after review;
   never commit them or place them in documentation.
6. Enable the feature flag only after DB-free, non-production integration,
   deletion, webhook, quota, and authorization tests pass.

Official references:

- <https://support.coros.com/hc/en-us/articles/53181766856724-Partner-API-Access>
- <https://support.coros.com/hc/en-us/articles/17085887816340-Submit-an-API-Application>
- <https://support.coros.com/hc/en-us/articles/53181619102996-Build-on-COROS-MCP>
