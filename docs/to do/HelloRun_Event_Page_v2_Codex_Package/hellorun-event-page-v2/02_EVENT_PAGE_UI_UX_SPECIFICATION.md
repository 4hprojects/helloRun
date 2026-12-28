# Event Details v2: UI/UX and Presentation Specification

## Design intent
Simple, modern, content-first, responsive, easy-to-register and compatible with existing HelloRun visual identity. Do not clone another platform's designs. Preserve established accessibility and navigation primitives. Prefer existing CSS tokens, spacing, buttons and components.

## Information architecture
### First screen (both desktop and mobile)
- Site navigation and breadcrumb/back-to-events route
- Banner/hero with meaningful fallback; event type and readable registration status
- Exact event title (one semantic H1) and concise short description
- Primary key facts: period, physical/virtual location, available goals/categories, active fee or honest starting/range fee, registration deadline
- ONE dominant relevant action based on user state

### Detail hierarchy
1. Goals/categories or registration options when relevant (avoid duplicate category lists)
2. How it works (short 3–4 step visual/text process matched to type)
3. Timeline/deadlines, including proof deadline distinct from event end
4. Rules and submission requirements (show effective functioning integrations only)
5. Rewards/certificates/badges, conditional and compressed
6. Venue and route for onsite/hybrid; organizer identity/contact
7. Additional organizer narrative, FAQs/terms, media/gallery/poster, relevant results and related events
Placement should be optimized after audit to avoid repeating information. Critical restrictions, prices, deadlines never buried in details toggles.

## Desktop specification
- Responsive max-width container, approx 1200–1280 CSS px depending on existing design tokens.
- Desktop main content approximately two-thirds width and registration/sidebar approximately one-third, with fluid CSS grid and minmax(0,1fr).
- Sidebar may be position:sticky below header within page container; never overlap footer. Remove duplicate hero/sidebar CTAs if redundant.
- Readable line lengths and effective whitespace; compact hierarchy instead of cards around every paragraph.
- Banner visual supports full width or designed contained crop; avoid forcing text-only images into inaccessible information channels.

## Mobile specification
- One content column, preserve useful facts and registration status high on page.
- Reuse existing `showMobileStickyCta` logic; coordinate sticky CTA with authenticated runner bottom navigation, scroll-top, cookie banner and OS safe-area.
- Sticky CTA only when there is a meaningful valid action, never disabled fixed CTA on ended/preview states. Show short price/status context when accurate.
- Tap targets at least WCAG-compliant size/spacing; no horizontal overflow at 320, 360, 375, 390, 430 widths.
- Responsive banner: avoid overly tall hero and unreadable poster text. Event facts must be HTML, not encoded solely in image.
- Don't force open accordions just to register or understand cost/time.

## Component contracts (logical components, not necessarily one EJS file each)
- Hero: banner, title, type, status, intro, organizer, primary summary.
- Registration panel: stateful CTA, effective fee display, deadline, availability, capacity/waitlist, existing registration handling.
- Category options: source from public view model, name/metric/limits/inclusions, clear selection workflow.
- Timeline: canonical server dates with timezone behavior, clear distinction between registration, activity, and uploads.
- Participation: virtual vs onsite vs hybrid actions and accessible proof instructions.
- Rules: accepted activity/proof types, eligibility, required instructions, waiver acknowledgement remains in proper registration flow.
- Rewards: digital vs physical benefits, qualification, optionally expandable gallery without falsely promising issuance.
- Organizer and media: visible as relevant, safe external links, meaningful alt/fallback.
- Results/leaderboard: only where enabled and allowed, with real data and accurate availability.
- Related events: reuse actual ranking logic; don't call recommendations personalized ML.

## CTA decision table (resolve against actual code)
| State | Preferred public-facing action |
| --- | --- |
| Guest, registration open | Register Now |
| Guest, not yet open | Registration opens [date] / no false active CTA |
| Signed-in and eligible | Register Now or current registration flow |
| Existing confirmed registrant | My Registration / View Progress / Submit Activity as appropriate |
| Payment pending | Existing payment instructions/status, never second duplicate registration |
| Category full and waitlist enabled | Join Waitlist using existing supported flow |
| Registration closed, event still active | View Event Details/Results if relevant, not false Register |
| Event ended | View Results, badges or other genuinely available content |
| Draft preview | Preview label, no live register/purchase control |
| Cancelled | Clear event update, no registration |

## Long-form description policy
- `description` provides succinct summary; `eventDetailsMarkdown` is additional narrative.
- Structured data fields remain authoritative. Do not delete or rewrite historical narrative.
- Sanitization and HTML escaping must continue to use trusted existing pipeline. Check XSS tests on HTML and markdown, including links.
- Editorial UI hint in create/edit: "Schedules, categories, fees, rewards and submission rules are displayed automatically. Use this field for extra event details."
- Optional future editorial lint can warn about duplicate text but is not required for v2.

## Media
- Reuse banner/poster/logo/gallery fields. Existing design preference for HelloRun banners is 3:1; do not enforce new image requirements on historic organizer uploads.
- Avoid layout shifts: aspect ratios/sizing, responsive CSS; lazy-load below-fold images; don't lazy-load the main LCP hero blindly.
- Accessible dialogs: focus management, escape/close, focus return and scroll lock. Prefer existing corrected behavior.

## Accessibility and performance
- WCAG 2.2 AA target; headings in logical order, landmark/accessible nav, semantic buttons/links, status not color-only, clear form labels, focus visible, reduced motion.
- Core Web Vitals target at 75th percentile: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1. Measure; don't claim passing based on unmeasured local screenshots.
- Avoid heavy new JS/CSS dependencies; no new framework.

## Visual verification checkpoints
Screenshot/inspect desktop 1440 and 1280, tablet 768, mobile 430/390/375/320; hero first screen, after first scroll, registration sidebar, sticky action, category selection, long text, conditional modules, modal and footer. Compare guest/registrant/preview.
