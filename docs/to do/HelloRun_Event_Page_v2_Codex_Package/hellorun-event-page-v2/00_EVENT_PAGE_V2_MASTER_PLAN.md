# HelloRun Event Experience v2: Master Plan

Version: 1.0 | Prepared: 2026-11-17 | Repository: `4hprojects/helloRun` | Target: `/events/:slug`
Status: APPROVED PRODUCT DIRECTION; IMPLEMENTATION REQUIRES FRESH AUDIT

## Mission
Improve the public event detail/promotional page and align it with organizer event creation, editing, preview, registration, and runner states. Deliver a simple, modern, reusable, mobile-first experience without breaking event lifecycle functionality. Codex is authorized to perform all phases, make reasonable product/technical choices, write tests, fix issues, commit, and push a verified implementation to GitHub. Do not deploy production.

## Nonnegotiable principles
1. Use the repository's existing Node.js, Express, EJS, vanilla JavaScript and CSS architecture. Reuse current services/templates; introduce neither a frontend framework nor a new CMS.
2. Public event information is derived from authoritative structured event data; long-form content supplements but does not override dates, fees, categories, eligibility, or rules.
3. One reusable template serves virtual, onsite, hybrid, single-activity, accumulated-distance, steps/combined-goal (where implemented), free, paid, upcoming, open, active, closed, finished, cancelled and preview states.
4. Preserve URLs, event IDs, registration identifiers, payment behavior, organizer permissions, submissions, leaderboards, certificate/badge eligibility, historical records, SEO canonical URLs, and public links.
5. Always use the actual availability and configuration of activity submission methods. Never promise functioning integrations based solely on configured options or feature-flagged code.
6. Preview uses the same public presentation rules, with explicit preview restrictions and no live purchase or registration actions.
7. Incrementally implement and test phase-by-phase. Fix defects before advancing. Keep scope focused.
8. No database migration or new required fields unless existing data cannot meet an approved acceptance criterion. If unavoidable, introduce backward-compatible defaults and document rollback.
9. No automatic publication of draft events, no production changes and no deployment. Commit and push to GitHub only after verification.
10. If clarification seems useful but is not blocking, investigate repository conventions and choose the least disruptive solution. Record the choice in the decision log; do not stop for routine questions. For missing credentials, irrecoverable environment barriers, or destructive/irreversible actions, stop only the affected operation and report accurately.

## Confirmed reconnaissance (not a substitute for live audit)
- Repository: `4hprojects/helloRun`, primary branch `main` as observed during review.
- Creation UI: `src/views/organizer/create-event.ejs` (groups: Basics, Participation, Commerce, Public Experience, Review).
- Creation route: `src/routes/organiser/event-creation.js`.
- Normalization/validation: `src/services/event-form.service.js`.
- Public page: `src/views/pages/event-details.ejs`, `src/public/css/event-details.css`.
- Public view model: `src/utils/event-public-view.js` (`buildPublicEventView`, `buildRegistrationState`, pricing/category/timeline/reward helpers).
- Reference: `docs/reference/features/event-creation/create-event.md`.
- Existing prior audit: `docs/analysis/2026-07-16/event-details-mobile-ui-ux-analysis.md`. This audit lists earlier mobile fixes. Verify whether fixes remain effective instead of repeating already completed work.
- Public page already contains mobile sticky CTA, category-specific goals, personalized runner-progress information, optional media and registration-state handling.
- Event creation route already builds public previews using the public view helper. Reuse.
- Current repository and deployed site may differ. Do not infer production state from main branch.

## Product decisions
- Layout: wide event banner/hero, concise title and summary; desktop two-column content plus sticky-contained registration sidebar; on mobile single-column with coordinated sticky CTA; use existing brand tokens/components where possible.
- Key facts appear before long content: type, activity dates, registration deadline, virtual/venue, category/goal, active fee, status.
- Sections appear conditionally and in a consistent hierarchy: summary, registration/categories, how it works, schedule, rules/proof, rewards, organizer, supporting details, gallery/poster, results, related events. Exact order should be validated against the current template and user-state needs.
- Preserve and simplify authenticated participant progress and next-action surfaces.
- Keep category selection in the current registration workflow; page selections may preselect only if supported safely by current route.
- Display pricing honestly: free, category-specific, package/period-based; never show one misleading flat price when a range is relevant.
- Keep structured facts separate from organizer-authored description. Do not auto-delete or rewrite old content.
- Public SEO supports unique titles/descriptions, canonical, social preview image, accurate schema. Purely virtual events are not eligible for Google's physical-event rich result experience; avoid misleading physical location markup.

## Exclusions
No activity OCR/review engine changes, no payment gateway rewrite, no registration state-machine redesign, no leaderboard calculation rewrite, no organizer drag-and-drop builder, no wholesale website redesign, no automatic deployment, no migration of all historic description text.

## Required work packages and ordering
1. `01_EXISTING_SYSTEM_AUDIT.md`: collect current source of truth, matrix, baseline tests and risk map. No feature edits before audit deliverable is recorded.
2. `02_EVENT_PAGE_UI_UX_SPECIFICATION.md`: implement reusable responsive hierarchy and components, preserving behavior.
3. `03_EVENT_CREATION_ALIGNMENT.md`: reconcile field-to-display mapping and create/edit/preview consistency, with minimal editor hints.
4. `04_IMPLEMENTATION_PHASES.md`: obey phase gates, progress and decision log.
5. `05_TESTING_AND_RELEASE.md`: test matrix, quality gates, push protocol, final report.

## Definition of done
- All required states/event formats tested; no regression in core workflows.
- Public presentation shows correct structured data and correctly hides unsupported/irrelevant content.
- Preview matches publication output except deliberate action restrictions.
- Mobile layout, keyboard navigation, focus, sticky-bar layering, and responsive images pass checks.
- Appropriate SEO markup and no false schema claims.
- All required checks green, or any unavailable tests transparently documented and risk accepted only if truly noncritical.
- Final review performed, changes committed/pushed to a feature branch (preferred), and ready for review/deployment. NEVER claim deployed.
- Final report includes branch, commit SHA, URL if available, changed files, screenshots/test evidence if available, commands/results, deviations, blockers and rollback guidance.

## Authoritative references
- GitHub repository and in-repo docs are authoritative for current behavior, not this dated planning document.
- Google event structured data: https://developers.google.com/search/docs/appearance/structured-data/event
- Web Vitals: https://web.dev/articles/vitals/
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
