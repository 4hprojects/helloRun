# Phase 0: Existing System Audit and Field Contract

## Goal and gate
Produce evidence-backed knowledge of how an organizer's input becomes a public event page, preview, registration and participant view. This is READ-ONLY reconnaissance except for an audit report or tests deliberately added to lock baseline behavior. Do not change feature behavior before the audit is complete.

## Initial files to read (discover others through imports/routes)
- `src/views/organizer/create-event.ejs`
- `src/views/organizer/edit-event.ejs`
- `src/routes/organiser/event-creation.js` and related edit/admin routes
- `src/services/event-form.service.js`
- `src/models/Event.js`, registration model(s), event status helpers
- `src/utils/event-public-view.js`
- `src/views/pages/event-details.ejs`
- `src/public/css/event-details.css` and relevant JS
- public page controller/route and registration page presentation service
- `docs/reference/features/event-creation/create-event.md`
- `docs/analysis/2026-07-16/event-details-mobile-ui-ux-analysis.md`
- tests for events, preview, registration, pricing, media, SEO and date/time.

## Trace each field through six boundaries
For EVERY important field, record: (1) create input name/control, (2) edit form value, (3) normalization/validation, (4) Event model persistence/default, (5) public view model mapping, (6) public EJS placement + preview and registration consistency. Record exact file paths and line numbers (fresh at audit time), nullable/optional behavior, and whether public rendering is conditioned by status/feature flag.

## Field inventory: minimum audit coverage
| Category | Fields / related concepts to verify | Public contract |
| --- | --- | --- |
| Identity | title, slug, organiserName, co-organizers, status | h1, organizer identity, correct URL and availability |
| Intro | description, eventDetailsMarkdown | short summary vs long supplementary content; sanitize safely |
| Type | eventType, eventTypesAllowed | virtual/onsite/hybrid, correct conditional rules |
| Dates | registrationOpenAt/CloseAt, eventStartAt/EndAt, publicListingAvailableAt, virtualWindow, finalSubmissionDeadlineAt | local/canonical timezone, correct ordering and labels |
| Location | venue, address, city/province/country, geo if present | only on-site/hybrid, no fictitious physical venue |
| Categories | raceDistances, raceCategories, category IDs, distance, targets, slots/reserved, age rules | relevant choices, sold-out/waitlist and precise goals |
| Challenge | virtualCompletionMode, targetDistanceKm, targetSteps, primary metric, ranking-only, milestones | correct single vs accumulated UI and goals |
| Proof | proofTypesAllowed, acceptedRunTypes, virtual rules, proof instructions | reflect active working submission methods and eligibility |
| Pricing | feeMode, currency, pricingMode, distancePricing, custom options, pricing periods, registrationPackages, delivery fees | active accurate price, inclusions, selection path |
| Payment | QR/proof requirements/payment setup | public details only if required, never leak internal configuration |
| Rewards | badge and certificate toggles, physical rewards, registration packages, special benefits | accurate availability/conditions, optional compact gallery |
| Brand/media | logo, banner, poster, gallery | correct alt text, responsive, optional safe fallback |
| Policy | waiver, event terms, privacy/consent | do not bypass or weaken registration acknowledgment |
| Participant | auth, existingRegistration, progress, submission permissions, results/leaderboard, waitlist | correct CTA at every status; no accidental registration |
| Promotion | SEO metadata, Open Graph, share URL, organizer contact, related events | accurate public information and canonical URL |

## Cross-flow state matrix
At minimum examine: guest vs signed-in unregistered vs registered vs organizer preview; upcoming/registration-not-open/open/registration-closed/event-live/submission-open/event-ended/completed/cancelled; available/sold-out/waitlisted; free/paid; virtual/onsite/hybrid; single-activity/accumulated-distance/steps if enabled. Document actual state machine names, not invented ones.

## Known hypotheses to confirm or reject
1. Organizer long-form details may duplicate the structured timeline, categories, and rules. Inventory actual repeated blocks. Do not modify historic text without explicit need.
2. Current mobile page already uses a sticky CTA and prior audit claims mobile fixes. Check layering and fixed runner nav, including safe-area and scroll-up controls.
3. Some form proof options could mention integrations that are disabled in production. Check feature flags and effective availability.
4. Pricing/registration may contain complex options and period rules. Verify exact resolver semantics and no mismatch between public teaser and checkout.
5. A previously observed public activity-window/leaderboard date disagreement requires reproduction and root-cause analysis, not a speculative timezone fix.
6. Event previews already use `buildPublicEventView`. Verify divergence due to draft state, mock data, authentication and media loading.
7. Public page includes categories, badges, poster and registration blocks that may duplicate each other. Quantify before removing.

## Audit deliverable
Create `docs/implementation/event-page-v2/AUDIT_FINDINGS.md` (or nearest project convention) containing:
- Current commit SHA/branch and local environment details
- File map and route/controller/service dataflow diagram
- Complete field-to-display matrix including unsupported fields
- List of existing components to reuse
- Duplicate information map and current responsive breakpoints
- Critical regression risks and existing tests
- Verified limitations, stale docs, and user-state edge cases
- Baseline test commands/results
- Decisions about minimal necessary change to architecture and schema
- Revised phase plan, with accurate file list and effort risk

## Gate
Do not proceed to visual implementation until this report exists and the planned changes are reconciled with real source. Codex may make independent decisions and proceed without waiting for user confirmation when choices are reversible, within scope, and recorded.
