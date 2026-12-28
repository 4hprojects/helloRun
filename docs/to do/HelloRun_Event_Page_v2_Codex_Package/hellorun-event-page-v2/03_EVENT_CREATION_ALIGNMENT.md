# Event Creation, Editing, Preview and Public Display Alignment

## Objective
One event data contract with accurate, nonduplicative public rendering. Improve organizer understanding without unnecessary fields, migrations, or wizard redesign.

## Source-of-truth chain
Create and Edit inputs -> `event-form.service.js` validation/normalization -> Event persistence -> `buildPublicEventView` (or existing shared equivalent) -> event details EJS -> preview/live render -> registration/submission consistency.

## Mapping rules
- All data displayed in public must be mapped to persisted, validated values or explicitly identified derived fields.
- Never pull public prices from an unrelated display-only value when checkout uses a more specific resolver. Reuse existing effective pricing API if available.
- Timezone: honor existing Asia/Manila input interpretation and canonical storage, with locally correct public timestamps. Test midnight boundaries; preserve deadline precision.
- Optional fields: hide absent/irrelevant blocks rather than show placeholders that look like broken data.
- Any value whose setting is hidden behind a feature flag or unsupported integration must not be advertised as active behavior.
- Protect previews against live registration, payment, publishing and submission side effects.

## Field-to-view contract
| Origin | Output | Verification |
| --- | --- | --- |
| `title` | Single H1, metadata/share title | Exact text; no silent substitution for real events |
| `organiserName` | Compact byline, organizer block | correct entity and permission model |
| `description` | Short intro and social description fallback | plain-text sanitized summary |
| `eventDetailsMarkdown` | Organizer supplemental section | sanitized, preserved, not used as authoritative fees/date/rules |
| `eventType`, `eventTypesAllowed` | type badge and conditional instructions | hybrid semantics correct |
| `eventStartAt`, `eventEndAt` | event timeline | timezone accurate |
| `registrationOpenAt`, `registrationCloseAt` | status + CTA + deadline | future/open/closed boundaries |
| `virtualWindow` and `finalSubmissionDeadlineAt` | activity and proof deadlines | separate display, consistent registration and leaderboard |
| venue/address fields | place, possibly map | hide for fully virtual |
| race distance/category fields | cards and registration option details | names, IDs, slots, capacity, chosen goal |
| virtual completion/challenge config | how-it-works, participant progress | single/accumulated distance/steps and ranking-only |
| proof & accepted activity fields | accurate proof instructions | integrate effective feature enablement |
| fee/pricing/periods/packages | pricing summary and registration choice | exact active amount or honest range, taxes/fees if applicable |
| reward toggles/physical items | optional rewards area | conditions and included items accurate |
| logo/banner/poster/gallery | brand media | correct URLs and fallbacks |
| policy/waiver | registration consent | no bypass of existing flow |
| registration/participant status | CTA, personalized next action | avoid duplicates or unauthorized views |
| leaderboard and public visibility | standings section | respect permissions and feature flags |

## Organizer editing UX modifications (minimal)
1. Add lightweight helper copy near Description and Event Details explaining where each is shown.
2. In creation and edit forms, align labels with actual public sections when doing so improves clarity; avoid renaming backend keys.
3. Preview should render the same new template and components with preview-only banner/action restrictions.
4. Preserve current 5 builder groups (Basics, Participation, Commerce, Public Experience, Review). Do not rebuild wizard or invent 13 new required steps.
5. If preview can represent incomplete drafts, provide truthful placeholders and validation guidance without showing a live Register Now button.
6. Compare create/edit field parity; do not fix unrelated known issues unless they block page correctness.
7. New public display fields must be tested with an old event lacking them.

## Alignment tests (automated where possible)
- Create virtual free accumulated challenge and inspect rendered summary, goals, dates, proof and rewards.
- Create virtual single-activity event and ensure no accumulated UI.
- Create on-site paid multi-category event with pricing periods, venue and packages.
- Create hybrid event, verify mode-specific content.
- Edit title, description, categories, deadlines and pricing; ensure public output updates consistently.
- Preview draft before save and saved draft; no active registrations or publish effects.
- Reopen historical event without newer optional fields; page renders with safe fallbacks.
- Use XSS input in description/markdown and link attributes; ensure sanitization.
- Verify auth/registration states and actual checkout price agree with public summary.

## Required alignment report
In final report include any fields: not collected, collected but not persisted, persisted but not displayed, displayed incorrectly, or intentionally hidden. Provide evidence, resolution and test location. Unresolved material mismatches block completion.
