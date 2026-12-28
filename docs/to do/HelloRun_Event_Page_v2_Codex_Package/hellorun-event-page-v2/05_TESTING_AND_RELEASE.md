# Quality Assurance, Acceptance Matrix and GitHub Release Readiness

## Testing philosophy
Test behavior before polishing visuals. Aim for deterministic automated tests at presentation, route, model/service and integration boundaries, then browser verification. Use existing repository test commands; do not invent unavailable CI checks or assert a test passed without running it.

## Functional test matrix
| Event type | Registration | Presentation checks |
| --- | --- | --- |
| Virtual, free, single activity | open/registered/ended | goal, accepted proof, dates, CTA |
| Virtual, accumulated distance | 1 goal/multiple goals | target progress, category mapping, upload deadline |
| Steps/combined challenge (when enabled) | supported configs | metric-specific labels, ranking-only modes |
| Onsite | paid/multiple race distances | venue, date/time, active price, registration |
| Hybrid | paid/free variations | mode, venue/virtual periods, relevant rules |
| Historic event | completed | preserved slug, results, optional-field fallback |
| Draft preview | incomplete/complete | preview notice, no live actions |
| Registration not open | future | no invalid CTA, opening date |
| Sold-out category | waitlist enabled/disabled | capacity/waitlist behavior |
| Payment pending | existing registrant | correct status, no duplicate payment/registration |
| Cancelled or unavailable | any | clear status and no misleading action |

## Critical cross-flow regression
- Existing URLs and canonical behavior unchanged.
- Create and edit field normalization/storage unchanged unless explicitly justified.
- Preview, saved event, public event show equivalent information with expected preview restrictions.
- Registration can still complete for free and paid variants; no duplicate/mispriced payment instruction; registration pricing matches displayed pricing.
- Auth permissions, capacity/waitlist, cancellation and payment states preserved.
- Proof submissions, device/app sync availability flags and activity date eligibility unchanged.
- Organizer permissions, results, certificates, badges, leaderboards and related events preserved.
- Old events with incomplete optional fields do not error.
- Rich event details HTML sanitized and safe from XSS including unusual markdown/link input.
- Time boundary tests: start/end registration, midnight Manila, daylight locale formatting, upload deadline and leaderboard consistency.

## Responsive/browser acceptance
- Widths: 320, 360, 375, 390, 430, 768, 1024, 1280, 1440 CSS px.
- No horizontal scroll; first screen exposes event status and action; heading remains readable.
- Sidebar sticky is constrained to its container and does not cover footer.
- Mobile sticky CTA does not overlap authenticated mobile nav, cookie dialogs, modals or scroll-to-top button.
- No duplicated primary registration panels on mobile.
- Keyboard tab sequence, escape, focus return and screen-reader labels tested for gallery/poster dialogs.
- Font size/contrast, reduced motion, image alt, and status text pass WCAG 2.2 AA checks where measurable.

## SEO/schema checks
- Unique relevant title and meta description; one H1; canonical old slug; OG/Twitter sharing image if configured; no broken images.
- Structured data truthfully matches event type/time/location/offers and page content. Do not falsely signal physical location for fully virtual events to chase Google's rich results.
- Verify DateTime has correct timezone offset and multi-day fields.
- Preserve historical indexable pages and avoid accidental robots/noindex changes.
- Check internal links to registration, event listing, leaderboard, organizer and related events.

## Performance checks
- Image widths/formats/aspect ratio; prevent CLS; avoid unnecessary JS and CSS.
- Target LCP <= 2.5s, INP <= 200ms, CLS <= 0.1 at 75th percentile where field performance data is available. For lab use Lighthouse/PageSpeed and report tool, environment and scores without treating lab scores as field pass.
- Record the baseline and after numbers if measurable; if not available, say so.

## CI/local gates
1. Install dependencies using the lockfile and repository Node requirements if already available.
2. Run existing formatting, linting and unit/integration tests, prioritizing event-related suites.
3. Add tests only where necessary to cover changed logic; avoid changing expected outputs merely to accommodate a bug.
4. Run build/start/template rendering checks when feasible.
5. Check git diff for secrets, accidental large assets, console logs, unsafe HTML, unrelated changes, uncommitted files.
6. Run any repository-approved security or compatibility checks. Do not add arbitrary heavy dependencies.

## Push policy
- Push to existing configured origin only after tests and review. Default to dedicated feature branch.
- Do not force-push or rewrite remote history. Do not automatically merge, publish or deploy.
- If a test cannot run due to missing service/credentials, report exact missing prerequisite and impact. A blocker affecting correctness prevents declaring fully verified.
- Final report identifies branch, commit, pushed remote, readiness, testing limitations and any manual release steps.

## References
- https://developers.google.com/search/docs/appearance/structured-data/event
- https://web.dev/articles/vitals/
- https://www.w3.org/TR/WCAG22/
