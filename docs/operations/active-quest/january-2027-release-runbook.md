# January Active Quest 2027 Release Runbook

**Last reconciled:** December 29, 2026 (Asia/Manila)
**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-11](../../ROADMAP.md)

## Publication record

Published December 29, 2026 at **1:06:10 PM Asia/Manila**
(`2026-12-29T05:06:10.424Z`) under the operator's explicit publication request.

- Event ID: `6b333fc0c6595d8d87be0552`; status: `published`.
- Approved by configured full administrator `698f1cb67748262281092639`.
- Organizer: existing approved Active Quest account `69941482ab1333984de6c96c`.
- Frozen template version: `2` (`6aea1524c6bb3660b69559bb`).
- Certificate template: `6b333fc0c6595d8d87be055b`; status: `active`.
- Badge definitions: `19`, including all six category finishers.
- Registration opened at publication and closes January 22, 2027, 23:59:59.999 PHT.
- Activity and proof windows match the event contract below.
- `excludeFromSitemap` is false. Scheduler, auto-publication and auto email
  promotion remain unchanged and disabled.
- Repeated generation returned `created: false` and the same event ID.
- Persisted audit actions include `active_quest.edition_generated`,
  `event.submitted_for_review`, `event.published` and `event.sitemap_included`.

The application release CLI used the existing `generateActiveQuestEdition`,
`getActiveQuestPublicationErrors` and `publishEvent` services after verifying
the production target, actual full-admin role, organizer, frozen template,
unique indexes and all ten public artwork URLs. The event followed draft,
pending-review and full-admin publication states. Normal certificate, badge,
audit and Postgres shadow services completed. No schema changes, authentication
bypasses, handcrafted sessions, participant registrations or test activities
were used. Existing December and 2027K events still return HTTP 200.

Live detail, public listing, 2027 series archive, sitemap and leaderboard checks
passed. Title, canonical, tagline, Open Graph/Twitter metadata and registration
CTA were verified. Signed-out registration returns HTTP 302 to `/login` as
expected for account-required registration. Chromium checks at 390 and 1440 px
returned HTTP 200 with no horizontal overflow or JavaScript errors.

The release is publicly observable, but `/healthz` still reports an unknown
build commit. Do not infer an exact served SHA from these checks. Actual runner
activity validation and final badge/certificate issuance remain governed by
the January activity period and February closeout; no production dates or
runner records were altered to simulate them.

## Event contract

| Field | Value |
| --- | --- |
| Title | January Active Quest 2027 |
| Public series name | Active Quest 2027 |
| Stored series identity | `active-quest`, year `2027`, month `1` |
| Organizer | Active Quest; retain the configured organizer account and co-organizer |
| Slug | `january-active-quest-2027` |
| URL | <https://hellorun.online/events/january-active-quest-2027> |
| Type and location | Virtual |
| Challenge | Accumulated approved distance |
| Categories | 25, 50, 75, 100, 150, 200 km |
| Registration | Free; open since December 29, 2026, 1:06 PM Asia/Manila |
| Activity period | January 1–31, 2027, Asia/Manila |

The requested tagline, short description, full description, call to action, SEO
title and meta description live in
[`january-active-quest-2027.js`](../../../src/content/events/january-active-quest-2027.js).
January generation and publication-time content refresh both use this copy.
This prevents the published template's stale November summary from replacing
January's campaign text. Other editions keep their current template content.

Preserve the existing series key. The annual series name appears in January's
introduction; changing the stored key would disconnect series achievements.

## Review findings and reuse

The December public page returned HTTP 200 during read-only review. Its structured
settings showed free registration, six categories, December 1–31 activities,
January 14 proof submission, and a December 30 registration close. Its guide
still contained November copy and a conflicting December 22 registration close.
Do not clone that rendered copy or alter December as part of this release.

The repository has no December-specific event source. Reuse these existing owners:

- `ActiveQuestSeries`, `ActiveQuestTemplateVersion` and `Event` store configuration,
  immutable rules/reward snapshots and edition identity.
- `active-quest-generator.service.js` creates a private draft and materializes its
  certificate template. Unique slug and series/year/month identity prevent duplicates,
  including concurrent generation. Repeated generation preserves existing edits.
- `active-quest-schedule.service.js` owns Manila calendar boundaries. Generation
  converts exclusive boundaries into inclusive operational final milliseconds.
- `active-quest-readiness.service.js` requires all six badge mappings, certificate
  configuration, poster and banner before full-admin publication.
- Accumulated activities and leaderboards use approved eligible distance. Pending,
  rejected, duplicate, flagged and out-of-window activities do not produce official
  progress. The chosen category remains fixed when extra distance is recorded.
- Certificate finalization and category badges follow existing final-review gates.
- The monthly scheduler already exists and generates drafts only when enabled.
  This release does not enable it, automatic publication or automatic email promotion.

Eligible activity types remain run/jog, walk, hike, trail run and documented
treadmill activity, with a 1 km minimum, screenshot and tracking source required.
Activity links remain optional corroborating evidence. Privacy follows each
runner's leaderboard preference.

Dual counting requires registration for both January and the 2027K HelloRun
Challenge, then selection of both registrations in one proof submission. The
shared submission attempt permits linked entries; each event still validates
eligibility. A separate repeat upload is blocked as duplicate proof.

## Dates to verify against configured series settings

These are repository defaults, not a claim about the live series configuration:

| Boundary | Asia/Manila | UTC |
| --- | --- | --- |
| Scheduled registration opening | December 25, 2026, 00:00 | December 24, 2026, 16:00 |
| Registration closing | January 22, 2027, 23:59:59.999 | January 22, 2027, 15:59:59.999 |
| Activity start | January 1, 2027, 00:00 | December 31, 2026, 16:00 |
| Activity end | January 31, 2027, 23:59:59.999 | January 31, 2027, 15:59:59.999 |
| Final proof deadline | February 14, 2027, 23:59:59.999 | February 14, 2027, 15:59:59.999 |
| Review target | February 17, 2027 | — |
| Reward release target | February 18, 2027, after final reviews | — |

Approval after the scheduled registration opening changes the opening to the
actual publication instant and refreshes displayed dates. Activity and proof
windows remain fixed. Review the configured schedule before generation; preserve
the established rules rather than copying December's inconsistent prose.

## Artwork and metadata

Reuse approved evergreen series logo, banner and poster URLs from series settings,
plus all six approved category badges and the reusable certificate template.
The existing manifest identifies the generic series artwork as evergreen. Badge
storage paths include `2026-11`, but category text has no month or year; reuse
requires checking the configured images and certificate preview.

No artwork is recolored or uploaded by this change. HelloRun page chrome retains
its orange and blue identity. A bespoke aqua Active 2027 poster is not included;
the existing approved-artwork option is used. Do not replace approved artwork
with unreviewed campaign assets during publication.

The public SEO builder selects the exact requested title and description only
for January's complete series identity and slug. Canonical, Open Graph and
Twitter image URLs reuse current platform behavior. The platform intentionally
emits event JSON-LD only for physical or hybrid attendance; virtual-event JSON-LD
is not supported and remains omitted. Organization JSON-LD remains present.

## Deployment and publication

No schema migration or production database script is required.

1. Merge the reviewed repository branch, then deploy its exact merged SHA through
   the [HelloDeploy workflow](../deployment-runbook.md). Record the served SHA.
2. Sign in as a full administrator and open `/admin/active-quest`. Confirm the
   correct organizer, current frozen template, reward mappings, certificate and
   public asset URLs. Retain existing feature-flag settings; do not initialize a
   replacement foundation or change global series copy for this single edition.
3. Inspect existing editions for `active-quest` / `2027` / `1` and the expected
   slug. If absent, generate year `2027`, month `1` through the existing admin
   form. If present, generation returns that edition without overwriting edits;
   inspect and reconcile an existing private draft through the audited editor.
   Stop on an unrelated slug collision. Never overwrite or duplicate a live event.
4. Preview the draft. Confirm all event contract fields, the exact activity month,
   configured registration/proof deadlines, six free categories, rule text,
   working artwork, badge mappings and certificate preview. Readiness errors
   must be resolved through the existing configuration workflow.
5. Submit the draft for review through the existing event editor. Approve through
   the existing full-admin review action. Do not set publication fields directly
   in MongoDB or PostgreSQL. Approval opens registration at its actual publication
   time when publishing after the scheduled opening and before registration closes.
6. Record event ID, frozen template version, approval actor/time, deployment SHA
   and the public URL. Re-running generation must return the same event ID.
   On the admin event detail page, use **Include in sitemap** if still excluded.
   The generator intentionally starts with `excludeFromSitemap: true`; publication
   does not clear that field automatically. Use the existing visibility control.
7. Verify the public events listing, detail page, registration form, six selectable
   free categories, metadata, mobile/desktop layout and leaderboard. Verify the
   2027 series archive and sitemap visibility through existing discovery rules.
8. Use the isolated non-production tier for registration, proof approval/rejection,
   progress, linked-event counting, leaderboard privacy and reward finalization.
   Record real production acceptance separately; do not create synthetic runner
   activities or alter dates in production to simulate January or February.

A code push alone does not create or publish a database-backed event. The
initial preparation incorrectly treated the unavailable browser session as the
only release path. Authorized application release scripts already exist in the
repository. The publication above used the same generator, actual full-admin
checks and audited approval services, without a browser session or login bypass.

## Rollback

Before publication, leave the draft private and resolve configuration through
the audited editor. Revert repository campaign changes if needed. After real
registrations exist, use the established event lifecycle to stop new registrations
and preserve participant data, submissions, reviews, provenance and rewards.
Do not delete the edition or regenerate it under a different identity.

## Validation evidence

- Initial read-only review: December detail HTTP 200 and listed; January detail
  HTTP 404 before publication on December 29, 2026, Asia/Manila. The publication
  record above supersedes that initial January result.
- DB-free January tests validate requested copy, stale-summary isolation, exact
  Manila boundaries, free selectable categories, publication refresh, public
  visibility, metadata rendering, reward readiness and concurrent idempotency.
- Existing Active Quest, public event, 2027K, linked review, leaderboard privacy,
  progress presentation and certificate-finalization suites cover reused behavior.
- Approved ten-file asset manifest passed checksum, dimensions, MIME and alpha
  validation in dry-run mode with `mutation: false`.

Preparation checks alone did not establish production state. The publication
record above supplies direct production configuration and public-page evidence;
it does not claim completed runner activities or final reward issuance. See the
delivery status for final test and browser results.

## Repository files changed

- `src/content/events/january-active-quest-2027.js`: campaign copy and identity.
- `src/services/active-quest-content.service.js`: edition-scoped copy and dual-counting guide.
- `src/services/active-quest-generator.service.js`: January tagline and organizer display.
- `src/utils/event-public-view.js`: January SEO title and meta description.
- `src/controllers/page/event.controller.js`: pass the SEO title to the page renderer.
- `tests/january-active-quest-2027.unit.test.js`: January configuration and workflow coverage.
- `tests/event-details-guest-render.unit.test.js`: controller SEO regression coverage.
- `docs/STATUS.md`: delivery and publication state.
- `docs/changelog/2026-12-december.md`: implementation record.
- `docs/CHANGELOG.md`: monthly session count.
- `docs/operations/active-quest/README.md`: release navigation.
- `docs/operations/active-quest/january-2027-release-runbook.md`: review findings and publication procedure.
