# Year in Motion repository reconciliation

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

Reconciliation update: December 30, 2026. Status: **Implemented; production/live verification pending**.
See the [implementation matrix](implementation-matrix.md), [activation record](production-activation.md)
and canonical [delivery status](../../STATUS.md). Production enablement, configuration
and aggregate inventory now have dated evidence. Exact release identity and authenticated
acceptance remain open. The original text below is historical implementation evidence;
its statements that production was untouched or approvals were pending apply to those dates.

## Historical implementation reconciliation


Reconciled: 2026-12-24. Owner: ROADMAP YIM-01.
Status: **Implemented; production/live verification pending**.
See [evidence](evidence/README.md) and the [operational runbook](operational-runbook.md).

Reconciled again December 27 against main
`996a208668ae900925aa1726402e3ca8512f9855` (merged PRs #77–80). The original
workspace gained unrelated waiver/policy edits while development was paused.
Review work moved to `/tmp/hellorun-yim-review`, branch
`feat/year-in-motion-v1-1-review`; those unrelated edits remain in place and are
excluded from this branch. Documentation conflicts retained current main history.

Current main adds manual FIT/TCX summaries, activity-link review and a provider
policy registry. The adapter now reads only the minimal file/link provenance
fields. Server-parsed manual file hashes support canonical identity; legacy file
siblings still require a shared attempt. Unknown active/elapsed semantics remain
untimed. Link-only provenance is incomplete; Strava links, authorized-API copies
and connected provider sources fail closed. No connected activity service is read.
New pure and real-adapter fixtures cover these seams. Full regression is rerun
against this main revision; December 24 results remain historical baseline evidence.

## Original December 24 baseline

Before review handoff, current main advanced to
`be542fdf2dd744d0ca19269a3816a679b91f97e5` (PRs #82–84). Merge `fe14891`
retained its merch/artwork/size-chart changes and both changelog histories.
No activity authority/provider schema changed in that interval. Final full
regression and review CI run against this combined branch; performance artifacts
identify their exact current-main baseline.

At branch creation, remote and local main: `f377c0cceeaf51a5bf076fbb86a32b1ea92696dd`.
No tracked modifications at branch creation. Preserve unrelated untracked files.
Package was already extracted; imported intact into this directory.

Node 22.23.1: syntax, format, docs and 2,722 unit tests passed. Isolated
loopback Mongo/Postgres integration: 551 tests passed, zero failures/skips,
598.8 seconds. These are development results, not staging or production proof.

## Authority and seams

- `src/models/Submission.js` and `AccumulatedActivitySubmission.js`: Mongo review
  state, runner ownership, proof relationships, date-only runDate, km and ms.
- `src/controllers/page/submission.controller.js`: one proof across event targets;
  shared submissionAttemptId is client retry context, not a canonical identity.
- `src/services/linked-entry-review.service.js`: sibling review preserves independent
  event approval; reversal stays scoped to the selected entry.
- `src/utils/restricted-provider-scope.js`: excludes source=strava at model boundary.
  Feature adds explicit residue/provenance filtering and never accesses viewer data.
- `src/services/accumulated-activity.service.js`: completion requires all configured
  distance/step targets. Existing event counters remain independent.
- `src/services/achievement.service.js`: PostgreSQL user_badges is award authority.
  Annual read must avoid display-list limits and validate first-party evidence.
- `src/middleware/auth.middleware.js`: current runner workspace capability; explicit
  JSON guards are required outside /runner. Every mutation requires CSRF.
- Existing Sharp, qrcode, bundled fonts, Redis client, rate limiter, Mongo leased
  workers, audit retry service, health endpoints and local test storage are reused.

## Decisions and gates

Canonical references and attribution are additive. Backfill defaults to dry-run,
is resumable and never heuristically merges equal-distance or same-day records.
Legacy timing without known semantics is unavailable. Conflicting identities and
ambiguous provenance produce incomplete coverage and disable export.

Use direct PNG bytes, private settings only, no hosted personal artifacts. Four
fixed sizes. Feature/export/campaign/analytics default off. Analytics requires
existing cookie consent; retention approval gates activation only.

PR #47 overlaps activity models, submission/review services and event UI. Preserve
main behavior and recheck overlaps before PR creation. Dependency PRs remain outside
scope. GitHub repo access supports branch push and PR creation.

Production was not accessed. Staging access, retention/policy review, production
migration targets, backup and activation approval remain owner gates. Independent
development continues while these gates are blocked.
