# Year in Motion documentation

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

December 31 correction: [separate running/walking totals and partial badge coverage](activity-coverage-fix.md)
are now implemented and locally verified, pending deployment. This supersedes the
December 30 running-only and all-or-nothing badge descriptions below. Existing
running metrics and annual goal semantics remain unchanged.


Reconciled: December 30, 2026. Status: **Implemented; production/live verification pending**.
Canonical delivery state is [STATUS](../../STATUS.md); remaining work is owned by
[ROADMAP YIM-01](../../ROADMAP.md#phase-5--p3-strategic-debt-and-product-expansion).
Production enablement and final acceptance are separate facts. See the dated
[activation record](production-activation.md) for live evidence and limitations.

## Start here

| Audience | Document |
|---|---|
| Runner | [View results, understand metrics, create and share a summary](runner-guide.md) |
| Engineer or reviewer | [Implemented capabilities, actual contracts and evidence boundaries](implementation-matrix.md) |
| Operator | [Switches, indexes, announcements, troubleshooting and rollback](operational-runbook.md) |
| Release reviewer | [Production activation evidence](production-activation.md), [owner actions](OWNER-ACTIONS.md) and [review evidence](evidence/README.md) |
| Follow-up planner | [Improvement acceptance details](improvements.md), supporting the canonical ROADMAP |

The first edition is 2026. The feature is free, private by default and available
through the runner workspace when enabled. The runner can browse a year, review
highlights, set a personal goal and download an explicitly chosen summary image.
The generic QR never links to a personal recap. See the runner guide for steps.

## Reconciled v1.1 specifications

The original December 23 implementation package was imported December 24 and
implemented through subsequent reviewed changes. It is no longer an unimported
proposal. Each numbered specification now separates the December 30 implementation
reconciliation from the original requirements. Read the matrix before treating a
proposal as delivered behavior or treating a historical acceptance item as open work.

| Number | Specification |
|---|---|
| 01 | [Product brief and success criteria](01-PRODUCT-BRIEF.md) |
| 02 | [Phase 0 repository audit](02-REPOSITORY-AUDIT.md) |
| 03 | [User journeys and requirements](03-SCOPE-AND-USER-STORIES.md) |
| 04 | [Architecture and integration boundaries](04-ARCHITECTURE.md) |
| 05 | [Eligible activity policy](05-DATA-ELIGIBILITY-AND-PROVENANCE.md) |
| 06 | [Canonical activity and deduplication](06-DEDUPLICATION.md) |
| 07 | [Calendar year and historical rules](07-YEAR-TIMEZONE-AND-HISTORY.md) |
| 08 | [Metric contracts and worked examples](08-METRIC-DEFINITIONS.md) |
| 09 | [Personal records, trends and recap narrative](09-PERSONAL-RECORDS-AND-INSIGHTS.md) |
| 10 | [Event completion and achievements](10-EVENTS-BADGES-ACHIEVEMENTS.md) |
| 11 | [Personal goals and challenge separation](11-GOALS-AND-2027K.md) |
| 12 | [Logical data model and migration plan](12-DATABASE-AND-MIGRATIONS.md) |
| 13 | [Proposed HTTP contracts](13-API-AND-ACCESS.md) |
| 14 | [Runner dashboard and history UI](14-DASHBOARD-AND-HISTORY.md) |
| 15 | [Interactive annual recap](15-INTERACTIVE-RECAP.md) |
| 16 | [Summary Studio and personalization](16-SUMMARY-STUDIO.md) |
| 17 | [Visual design and output formats](17-DESIGN-REFERENCE.md) |
| 18 | [Rendering and sharing contracts](18-IMAGE-EXPORT-AND-SHARE.md) |
| 19 | [Promotional QR campaign and landing page](19-QR-CAMPAIGN-AND-LANDING.md) |
| 20 | [Analytics and measurement plan](20-CAMPAIGN-ANALYTICS.md) |
| 21 | [Privacy, security and external data boundaries](21-PRIVACY-SECURITY-AND-COMPLIANCE.md) |
| 22 | [Administration, freshness and reliability](22-ADMIN-OPERATIONS-AND-CACHE.md) |
| 23 | [Testing, acceptance gates and production release](23-TESTING-AND-RELEASE.md) |
| 24 | [Future enhancements and explicit non-goals](24-FUTURE-ENHANCEMENTS.md) |

## Evidence and history

- [Implementation phases](IMPLEMENTATION-PROGRESS.md) distinguish repository gates from production acceptance.
- [Update log](UPDATE-TRACKING.md) records dated work and test environments.
- [Decision log](DECISION-LOG.md) records resolved defaults and approval boundaries.
- [Repository reconciliation](reconciliation.md) preserves baseline SHAs and implementation history.
- [Verification record](evidence/validation.md) preserves test commands, corrected failures and versioned counts.
- [Original execution prompt](CODEX-START-PROMPT.md) is historical onboarding context, not an instruction to restart implementation.

No screenshots or sample values establish runner results. The supplied
[design reference](assets/year-in-motion-design-reference.png) and local visual
artifacts use illustrative data. Production archives and private athlete evidence
must remain outside the repository. Deferred work remains in
[future scope](24-FUTURE-ENHANCEMENTS.md), not implied by the original wish list.
