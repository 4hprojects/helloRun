# Year in Motion implementation and evidence matrix

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

December 31 correction: [separate running/walking totals and partial badge coverage](activity-coverage-fix.md)
are now implemented and locally verified, pending deployment. This supersedes the
December 30 running-only and all-or-nothing badge descriptions below. Existing
running metrics and annual goal semantics remain unchanged.


Reconciled December 30, 2026 against repository `33fd3c26938658bb5162b03a129a900808f8f0d7`.
Canonical delivery status: [STATUS](../../STATUS.md). Remaining work is owned by
[ROADMAP YIM-01](../../ROADMAP.md#phase-5--p3-strategic-debt-and-product-expansion),
with shared release/recovery dependencies under OPS-01 and OPS-03.

## How to read the evidence

**Implemented** means the code exists. **Production-verified** requires direct,
dated live evidence. **Unverified** means the behavior has not been proved live.
**Blocked** identifies missing access or dependencies. **Deferred** means the
capability is outside the delivered baseline. A local test pass is not production
proof. No source screenshots or athlete records belong in this documentation.

The public landing, liveness/readiness, stored settings, index inventory and
aggregate announcement states have production evidence. Authenticated dashboard,
recap, export and empty/incomplete-state acceptance remain unverified. Their
execution is blocked by the lack of an authorized session in this environment.
Owner-reported Safari and screen-reader checks are recorded separately from
automated accessibility artifacts.

## Specification coverage

All links below identify implementation or test evidence, not an assertion that
every original proposal shipped. Numbered documents retain dated original
requirements with explicit reconciliation notes.

| Specs | Capability and repository state | Evidence and boundary |
|---|---|---|
| 01, 03 | Implemented private annual results, recap, Studio, goals and existing challenge links | [Runner routes](../../../src/routes/year-in-motion.routes.js), [integration tests](../../../tests/year-in-motion.integration.test.js); authenticated live acceptance unverified |
| 02 | Historical repository audit completed and reconciled through later main merges | [Reconciliation history](reconciliation.md), [validation history](evidence/validation.md); original base SHAs are not the served SHA |
| 04 | Implemented bounded adapter, pure aggregate, optional Redis cache and Mongo leased recompute jobs | [Source adapter](../../../src/services/year-in-motion-source.service.js), [operations tests](../../../tests/year-in-motion-operations.unit.test.js) |
| 05, 06 | Implemented ownership/provenance eligibility, canonical deduplication and incomplete-coverage protection | [Identity utility](../../../src/utils/year-in-motion-identity.js), [aggregate tests](../../../tests/year-in-motion-aggregate.unit.test.js); no heuristic merging or provider API aggregation |
| 07, 08 | Implemented calendar-year/month grouping, timed cohorts, weighted pace and truthful unavailable values | [Aggregation](../../../src/services/year-in-motion-aggregate.service.js), [aggregate tests](../../../tests/year-in-motion-aggregate.unit.test.js); same-period year comparisons deferred |
| 09 | Implemented first activity, longest run/walk and best running month; exact-distance PRs and best-pace records not implemented | [Aggregation](../../../src/services/year-in-motion-aggregate.service.js), [dashboard](../../../src/views/runner/year-in-motion/dashboard.ejs); optional richer insights deferred |
| 10 | Implemented source-derived event completion and verified award counting, with latest-three dated badge/event metadata | [Source adapter](../../../src/services/year-in-motion-source.service.js), [dual-target tests](../../../tests/year-in-motion-operations.unit.test.js); no new milestone-award catalog |
| 11 | Implemented versioned private goals and independent event registration/progress | [Service](../../../src/services/year-in-motion.service.js), [integration tests](../../../tests/year-in-motion.integration.test.js) |
| 12 | Implemented actual derived models and explicit additive index tool | [Models](../../../src/models/YearInMotion.js), [announcement models](../../../src/models/YearInMotionAnnouncement.js), [index tool](../../../src/scripts/create-year-in-motion-indexes.js); production index inventory verified, full production backup restore unverified |
| 13 | Implemented owner pages/API, CSRF mutations, rate limits and public/admin routes | [Runner routes](../../../src/routes/year-in-motion.routes.js), [public routes](../../../src/routes/year-in-motion-public.routes.js), [admin routes](../../../src/routes/year-in-motion-admin.routes.js); private responses and generic HTML use no-store |
| 14 | Implemented year picker, metrics, monthly table, goal and navigation | [Dashboard](../../../src/views/runner/year-in-motion/dashboard.ejs), [UI tests](../../../tests/year-in-motion-ui.unit.test.js); distinct pending/recomputing presentation not implemented |
| 15 | Implemented up to eight adaptive chapters, running/walking rhythm, latest-three achievements, keyboard selection, replay and no autoplay | [Recap](../../../src/views/runner/year-in-motion/recap.ejs), [UI tests](../../../tests/year-in-motion-ui.unit.test.js); live usability acceptance unverified |
| 16, 17, 18 | Implemented Track/Clean Studio, four fixed PNG sizes, saved settings, six-metric cap and prepared-image square/story highlight sharing | [Studio client](../../../src/public/js/year-in-motion-studio.js), [renderer](../../../src/services/year-in-motion-renderer.service.js), [renderer tests](../../../tests/year-in-motion-renderer.unit.test.js); no hosted artifacts or automatic posting |
| 19 | Implemented generic QR, fixed redirects and explanatory campaign page | [Public routes](../../../src/routes/year-in-motion-public.routes.js), [landing view](../../../src/views/pages/year-in-motion.ejs); original public CTA production-verified; campaign-independent CTA and selected-year login return locally verified, pending deployment; illustrative image absent |
| 20 | Implemented consent-aware attribution, deduplication, small-count suppression and retention | [Campaign service](../../../src/services/year-in-motion-campaign.service.js), [operations tests](../../../tests/year-in-motion-operations.unit.test.js); TTL verified live, policy approval unresolved, switches currently differ from approved plan |
| 21 | Implemented ownership, privacy projection, no-store/noindex, PWA exclusions and scoped cleanup | [Service](../../../src/services/year-in-motion.service.js), [integration tests](../../../tests/year-in-motion.integration.test.js); no fresh provider-policy/legal certification claimed |
| 22 | Implemented full-admin audited settings/recompute/identity operations and process-local diagnostics | [Admin routes](../../../src/routes/year-in-motion-admin.routes.js), [admin tests](../../../tests/year-in-motion-admin.unit.test.js); no staged cohorts or template editor |
| 23 | Repository rehearsal passed; production enabled with final acceptance unverified | [Validation](evidence/validation.md), [activation record](production-activation.md); exact release SHA, authenticated flows and backup origin remain open |
| 24 | Deferred additional themes/localization, new award catalogs, multi-year comparison and opt-in hosted artifacts | [Future scope](24-FUTURE-ENHANCEMENTS.md); these are not launch blockers or newly authorized work |

## Current HTTP and data contracts

The current recap/metadata/revision extension is specified in [personalized recap](personalized-recap.md).
The summary API derives the owner from the authenticated runner workspace; it
does not accept a runner ID to browse someone else's year. Supported years are
2026 through the current year in that runner's timezone. Pages redirect signed-out
requests to login; JSON guards use authentication errors. The disabled feature
returns 404 after workspace authentication. Validation, conflict, quota and
temporary-service failures use 400, 409, 429 and 503 as applicable. The feature
switch guard can return plain text; errors are not uniformly JSON at every layer.

| Method | Path | Contract |
|---|---|---|
| GET | `/runner/year-in-motion?year=2026` | Private dashboard; omitted year defaults to current year |
| GET | `/runner/year-in-motion/:year/recap` or `/studio` | Private recap or composer |
| GET | `/api/runner/year-in-motion/:year` | `{ success, summary }`; summary removes the account object, but retains owner-only source/highlight metadata |
| GET | `/api/runner/year-in-motion/:year/design` | `{ success, settings, version }` for current owner/year |
| PUT / DELETE | `/api/runner/year-in-motion/:year/goal` | CSRF and current version; PUT accepts numeric `targetKm`, DELETE clears target |
| PUT / DELETE | `/api/runner/year-in-motion/:year/design` | CSRF and current version; PUT accepts allowlisted `settings`, DELETE clears settings |
| POST | `/api/runner/year-in-motion/:year/preview` or `/export` | CSRF, current `revision`, `settings`, optional `card` with required `recapRevision`, feature/export switches and eligible complete data; returns PNG bytes |
| GET | `/year-in-motion` | Generic explanatory HTML, no-store; CTA requires operator and stored feature switches; campaign controls promotion separately |
| GET | `/year-in-motion/open` | Fixed redirect to private dashboard; preserves a validated selected-year query through normal sign-in |
| GET | `/year-in-motion/c/:code` | Fixed redirect to generic landing; recognized codes can qualify attribution |
| POST | `/api/year-in-motion/events` | CSRF; accepts `CTA_click`, `recap_completed`, `share_requested`; consent/attribution still required for storage |
| GET | `/admin/year-in-motion` | Full-admin operations, not private recap browsing |
| POST | `/admin/year-in-motion/settings`, `/recompute`, `/identity` | Full-admin, CSRF, bounded inputs, reason and existing audit ledger |

Summary fields include year, timezone, period, as-of, status, policy/source
revisions, metrics, months, highlights, coverage, goal/version and allowed actions.
The five original derived models and two augmented activity schemas explicitly
disable production autoCreate/autoIndex. Announcement delivery/quota models do not
repeat those overrides; the index tool includes them, and production inventory is
recorded separately. Do not describe every model as having identical DDL behavior.

Preview/export apply a stricter share-safe projection. No API/type changes are
introduced by this documentation reconciliation.

## Evidence versions and limits

| Evidence | Version/environment | Result and limit |
|---|---|---|
| December 28 full rehearsal | Feature runtime b412fc2 and recorded merged baseline; Node 22.23.1, isolated Mongo/PostgreSQL/Redis | 3,037 local units, 580 general integrations, 48 dedicated OCR integrations, 61 smoke checks; historical results, not rerun on December 30 |
| December 28 browser/store evidence | Invented data and dedicated local services | 51 browser/zoom scenarios, 14 real-store checks and eight QR decodes; no production capacity claim |
| December 30 focused units | Checkout 33fd3c26; explicit test environment, unreachable loopback Mongo, PostgreSQL/Redis unset | 35 passed, zero failures/skips; reused because relevant source/tests are unchanged |
| December 30 live snapshot | Public probes and read-only aggregate/configuration inventory | Feature enabled, liveness/readiness pass, all stored switches on; not authenticated results/export proof |
| Production backup | December 30 logical dump, external private storage | Checksum/gzip integrity and metadata dry run pass; no point-in-time or full restore proof |

Use [improvement acceptance details](improvements.md) and the
[operational runbook](operational-runbook.md) for next actions, dependencies and
verification criteria. Original artifacts and historical failures remain intact.
