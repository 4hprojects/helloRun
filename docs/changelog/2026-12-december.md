# December 2026 Changelog

## December 31 — Voluntary support page

Added `/support` with optional Buy Me a Coffee, GCash and PayPal methods, free ways to help and an
FAQ, plus gated footer, homepage and sitemap entries. Environment-configured, default off; not
deployed. Verified with 3,597 DB-free unit tests, lint and format checks, and browser checks of the
page at 320, 375, 768, 1280 px and 200% scale with mock values, and an app boot on the isolated local
databases with the page off and on. Integration and smoke suites were not
run. See the [operator guide](../operations/support-page.md).

## December 31 — Per-event annotators

Event owners and admins can invite annotators to one event from the Event team section.
They accept by email or in-app link, see only that event's proofs and can only suggest
edits. Same flag as suggested edits; not deployed. See
[phase 6](../plans/run-proof-suggested-edits/06-event-annotators.md).

## December 31 — Suggested edits in run-proof review

Reviewers can suggest a corrected duration, distance or run date, and the runner
accepts or declines it. Includes notifications, reminders, a five-day expiry, review
queues and a proof annotator who can suggest but not approve or reject. With the flag
on, only full admins edit values directly. Behind
`SUBMISSION_EDIT_SUGGESTIONS_ENABLED`, default off; not deployed. See the
[suggested-edits plan](../plans/run-proof-suggested-edits/README.md).

## December 31 — Run-value sync fix

Corrected duration, run date and activity type now reach `submissions_core`, including
corrected accumulated activities. `src/scripts/repair-submission-shadow-values.js`
reports rows that already drifted and writes only with `--apply`. It has not been run
against production. The [suggested-edits plan](../plans/run-proof-suggested-edits/README.md)
is recorded as `REVIEW-01`.

## December 31 — Year in Motion personalized recap

[Year in Motion personalized recap and highlight sharing](../plans/year-in-motion/personalized-recap.md)
are implemented and locally verified (`yim-1.3.0`), pending a known-SHA HelloDeploy
release and authenticated production smoke tests. Existing historical evidence remains dated.

## December 31 — Year in Motion walking and badge coverage

Added separate approved walking totals, counts, active days/months and monthly
rows to the annual dashboard and recap. Walking remains separate from running
pace and the existing annual running goal. Walking-only summaries can export;
images with walks label both distances separately. Badge eligibility now validates
awards individually, retaining confirmed counts with an unresolved-coverage notice.
Unlinked milestone awards do not receive invented provenance. Policy version is
yim-1.2.0; no schema migration or activity/award data rewrite is needed.

43 focused units and 18 isolated integrations pass. The correction is not deployed;
see the [verification and release record](../plans/year-in-motion/activity-coverage-fix.md).

## December 30 — Year in Motion documentation and production evidence

Reconciled the original 24 numbered specifications against implemented routes,
models, workers, templates and tests. Added a runner guide, capability/API matrix
and evidence-backed improvement acceptance details. Updated feature trackers,
owner actions, runbook, evidence navigation and repository delivery links while
preserving dated original results and unresolved acceptance.

The owner updated production environment and deployed. Public health/readiness
and the Year in Motion CTA pass, but served commit remains unknown. The 10:32 PM
Asia/Manila read-only inventory reports all stored switches on, a matching telemetry
TTL index and 30 sent / 279 pending / two suppressed announcements. Campaign and
analytics correction, authenticated runner flows, exact release/backup identity
and full compatible restore remain open. Backup integrity is verified, not a full
restore. See the [activation record](../plans/year-in-motion/production-activation.md).

This reconciliation changes documentation only; it does not deploy, change flags,
write database records or treat reused historical tests as fresh production proof.

## December 31 — 2027 calendar published

Published Flower Festival Run 2027 and Songkran Splash Run 2027, completing the 54 events of the 2027 calendar. Moved the Flower Festival hero art clear of the registration card. CNS Move More Challenge 2026 has ended and needs no co-organizer.

## December 31 — Flower Festival and Songkran dates

Set HelloRun's own dates for Flower Festival Run 2027 and Songkran Splash Run 2027, redrew their artwork and added a command that publishes a held draft.

## December 31 — Final Miles 2027

Added the content, artwork and publish command.

## December 31 — Christmas Run 2027

Added the content, artwork and publish command.

## December 31 — Summit Challenge 2027

Added the content, artwork and publish command.

## December 31 — Movement for All 2027

Added the content, artwork and publish command.

## December 31 — Miles for a Cause 2027

Added the content, artwork and publish command.

## December 31 — December Active Quest 2027

Added the Year-End Odyssey copy, artwork, badge art and publish command.

## December 31 — Katipunan Run 2027

Added the content, artwork and publish command.

## December 31 — Move for Health 2027

Added the content, artwork and publish command.

## December 30 — November Active Quest 2027

Added the Sunset Quest copy, artwork, badge art and publish command.

## December 30 — Midnight Run 2027

Added the content, artwork and publish command.

## December 30 — Miles Against Hunger 2027

Added the content, artwork and publish command.

## December 30 — Run for the Mind 2027

Added the content, artwork and publish command.

## December 30 — Miles for Teachers 2027

Added the content, artwork and publish command.

## December 30 — October Active Quest 2027

Added the Wild Trails Run copy, artwork, badge art and publish command.

## December 30 — Southeast Asia Unity Run

Added the content, artwork and publish command.

## December 30 — Explore the World Run 2027

Added the content, artwork and publish command.

## December 30 — Global Endurance Challenge

Added the content, artwork and publish command.

## December 30 — Baguio Heritage Run 2027

Added the content, artwork and publish command.

## December 30 — September Active Quest 2027

Added the Urban Quest copy, artwork, badge art and publish command.

## December 30 — Bayani Run 2027

Added the content, artwork and publish command.

## December 30 — Asia Virtual Relay 2027

Added the content, artwork and publish command.

## December 30 — ASEAN60 Unity Challenge

Added the content, artwork and publish command.

## December 30 — August Active Quest 2027

Added the Heritage Run copy, artwork, badge art and publish command.

## December 30 — 72727 Run

Added the content, artwork and publish command.

## December 30 — Run Together 2027

Added the content, artwork and publish command.

## December 30 — Cordillera 40 Challenge

Added the content, artwork and publish command.

## December 30 — 20.26K Year-End Run publication

Published `20-26k-year-end-run-2026` (event `6b347499c44d4bf9d5e21bb2`), dates December 25-31.
The desktop hero route now sits left of the registration card. Page, images, listing,
sitemap, leaderboard and registration redirect passed signed out; no certificate issued.

## December 30 — July Active Quest 2027

Added the Highland Quest copy, artwork, badge art and publish command.

## December 30 — Miles for Dad 2027

Added the content, artwork and publish command.

## December 30 — Blue Planet Run 2027

Added the content, artwork and publish command.

## December 30 — One World Run 2027

Added the content, artwork and publish command.

## December 30 — June Active Quest 2027

Added the Kalayaan Run copy, artwork, badge art and publish command.

## December 30 — Asia in Motion 2027

Added the content, artwork and publish command.

## December 30 — Miles for Mom 2027

Added the content, artwork and publish command.

## December 30 — Manggagawa Run 2027

Added the content, artwork and publish command.

## December 30 — May Active Quest 2027

Added the Island Quest copy, artwork, badge art and publish command.

## December 30 — Songkran Splash Run 2027 draft

Added content, artwork and a command that saves the event as a private draft, because the
2027 festival schedule is not confirmed. Draft commands now share one helper.

## December 30 — Run for the Planet 2027

Added the content, artwork and publish command.

## December 30 — Next Generation Run

Added the content, artwork and publish command.

## December 30 — Valor Run 2027

Added the content, artwork and publish command.

## December 30 — Peace in Motion 2027

Added the content, artwork and publish command.

## December 30 — April Active Quest 2027

Added the Coastal Run copy, artwork, badge art and publish command.

## December 30 — World Strides Challenge

Added the content, artwork and publish command.

## December 30 — Women in Motion 2027

Added the content, artwork and publish command.

## December 30 — Sakura Strides 2027

Added the content, artwork and publish command.

## December 29 — March Active Quest 2027

Added the Forest Quest copy, artwork, badge art and publish command. The February and March
commands now share one edition publisher.

## December 29 — Flower Festival Run 2027 draft

Added content, artwork and a command that saves the event as a private draft. The official
2027 Panagbenga schedule was not published, so it cannot be published yet.

## December 29 — Explore More Run 2027

Added the event content, route-map artwork, campaign files and publish command, using the
shared accumulated-challenge payload, runner and layouts.

## December 29 — December Active Quest 2026 refresh

The live edition showed November text and a registration range that ended before it began.
Corrected both and gave the edition year-end fireworks artwork, December 2026 badges and a
matching certificate design. Dates, categories, rules and runner records are unchanged.

## December 29 — Run with Love 2027

Added the event content, rose and coral trail artwork, campaign files and publish command,
using the shared accumulated-challenge payload, runner and layouts.

## December 29 — Lunar Run 2027

Added the event content, red and gold lantern artwork, campaign files and publish command.
Miles for Learning's payload, publish steps and artwork layouts are now shared with it; the
Miles payload and artwork are unchanged.

## December 29 — February Active Quest 2027

Added the edition's copy, rose and lavender artwork and badges, certificate design, campaign
files and a command that generates and publishes it. January and February now share one
copy registry, and the FAQ names the edition's month. Registration opens January 25, 2027.

## December 29 — January Active Quest sunrise artwork

Added edition artwork (amber and navy sunrise), captions, alt text, research note and a
command that replaces only this edition's banner, poster, social image and hero photos.
Series artwork, certificate and event text are unchanged.

The edition's 19 badges now use January 2027 versions of the series badge art, recoloured
to navy. No badge had been earned when they changed. One participant badge was earned later
the same day.

The edition's certificate template now uses the same navy and amber colours, the January
hero art and badge, and January body text. No certificate had been issued. The body text
shows only after the certificate rendering fix is deployed.

## December 29 — Miles for Learning 2027 and two reward fixes

Added the event builder, artwork source, campaign files and publish command for Miles for
Learning 2027. Deployed and published December 29, 2026.

- Accumulated distance events other than Active Quest now award the finisher,
  selected-distance and mode badges after final review. A badge is revoked if the verified
  distance falls below the goal. Past finishers receive the badges after deployment.
- Certificates now use a template's saved heading, body and footer. These were dropped
  during rendering, so newly generated or regenerated certificates can read differently.
  Issued PDFs are not changed.
- A local rehearsal on loopback databases covered pending, approval, certificate, badges
  and a repeat run. Registration and proof upload through the web pages were not exercised.

## December 29 — Blog link previews use a JPEG copy of the artwork

Facebook showed the HelloRun icon when a blog article was shared, although the page already
sent the artwork (WebP) in `og:image`. Not yet deployed.

- `/blog/:slug/og-image.jpg` serves the whole artwork as a 1200 x 630 JPEG, and article
  `og:image` and `twitter:image` point to it.
- The cause is not proven. After deploy, check the article in Facebook Sharing Debugger.

## December 29 — Year in Motion activation preparation

- Unsent year summary emails are now dropped once their December or January window has passed,
  so preview emails cannot go out ahead of the January recap.
- Owner confirmed the physical Safari and screen-reader checks and approved activation.

## December 29 — January Active Quest published

Published January Active Quest 2027 through the existing generator and full-admin
approval services at 1:06 PM Asia/Manila. Event `6b333fc0c6595d8d87be0552` is
listed publicly with free registration, six categories, 19 badge definitions and
an active certificate template. Approved evergreen artwork is reused.

The live detail, listing, 2027 archive, sitemap and leaderboard passed. Requested
SEO and social metadata are served. Mobile/desktop Chromium checks passed, and
repeat generation returned the same event. Signed-out registration redirects
to login as intended. No schema, feature flags or participant activity data changed.
The served build SHA and post-deadline reward issuance remain separate checks.
See the [publication record](../operations/active-quest/january-2027-release-runbook.md#publication-record).

## December 29 — Dashboard announcement card

Added an announcement card in the blue runner-dashboard header, not yet deployed.

- Announcements live in `src/config/platform-announcements.js`.
- The first one is the Year in Motion summary. It replaces the earlier strip below the header
  and stays hidden while Year in Motion is off.
- `src/scripts/create-year-in-motion-indexes.js` creates the collections and indexes that
  production does not build itself. It has run only against a local database.
- The Year in Motion header button now has an icon, so it stays usable when header buttons
  shrink to icons.

## December 29 — 20.26K Year-End Run

Added a free year-end challenge for December 25-31, 2026, not yet published.

- `npm run event:create-year-end-run-2026` creates it; it reuses the Kickstart Run steps.
- Artwork in `docs/campaigns/year-end-run-2026/`, drawn with
  `node src/scripts/build-kickstart-artwork.js --theme year-end`.
- Summed distances are rounded to a metre before being compared with a goal. Before this,
  5.1 + 5.1 + 10.06 km did not reach a 20.26 km goal.

## December 29 — Kickstart Run 2027

Added HelloRun's annual opening virtual event and published it in production the same day
(event `6b32acd67b95d58f3c80802f`, code `c425320f`, 13 badges and a certificate template).

- One builder and script serve every year: `npm run event:create-kickstart-run -- --year 2027`.
  A second run leaves an existing event unchanged.
- Artwork is drawn by `src/scripts/build-kickstart-artwork.js` into
  `docs/campaigns/kickstart-run-2027/`.
- Events accept optional `seoTitle` and `metaDescription`. A virtual event publishes Event
  structured data only when `virtualEventSchema` is on, which only Kickstart Run sets.

## December 29 — January Active Quest 2027 preparation

The existing monthly generator now applies January's requested introduction,
tagline and call to action without changing frozen rules, activity processing,
categories, reward gates or other editions. Publication-time date refresh retains
the campaign copy rather than restoring the template's stale November summary.
January-specific SEO title and description reach the public page and social tags.
The guide explains existing linked submissions for 2027K dual counting.

Approved evergreen artwork and the existing full-admin publication workflow are
reused. No production database writes, asset uploads or feature-flag changes were
performed. Deployment and authenticated publication remain pending under `REL-11`.
See the [release runbook](../operations/active-quest/january-2027-release-runbook.md).

## December 29 — Live platform email count on the promotion page

`/admin/promote` showed "All platform email today: 3 / 100" after 20 promotions had been
sent. The stored count was correct at 22. The page wrote it once at load.

- The platform count now updates with the promotion queue.
- The page says that the platform count resets at 8:00 AM Philippine time. The promotion
  limit resets at midnight.

The daily promotion queue below is live. Its first production campaign stopped at 20 emails
on December 29. This count fix is not deployed.

## December 29 — Daily queue for admin promotions

An admin promotion used to send at once, up to the platform quota left that day. Runners
beyond the quota were dropped. `/admin/promote` now queues the full audience.

- All admin campaigns share 20 emails per Manila calendar day, split evenly between active
  campaigns. `ADMIN_PROMOTION_DAILY_LIMIT` can change the limit.
- The first batch starts on submit if the day's limit is not used. Later batches start from
  9:00 AM Philippine time.
- When the platform email budget blocks a send, runners keep waiting instead of being skipped.
- Admins can cancel waiting emails. A campaign also stops when its event is deleted,
  unpublished, ended, or closed for registration. New campaigns for such events are refused.
- A runner already waiting for the same event is not queued twice. A runner reached by a
  campaign cancelled in the last 30 days is also left out.
- An interrupted send is marked failed and is not repeated.
- Admin campaigns no longer use the organizer's own limit of 25 per day.

Organizer and automatic publish promotions send as before. Merged in PR #104 and deployed December 29.

## December 29 — Admin submission review modal

**Open Review** on `/admin/submissions` opened a modal that stayed on "Loading submission…".
The link had no submission ID, so the page never requested the review panel. The organizer
page was not affected.

- The admin link and table row now carry the submission ID, and the row carries its status.
- A modal link without an ID opens the full review page instead of an endless loading state.
- After a decision, the row updates its Status badge, not its Type badge.

Merged in PR #102 (`7a93c99f`) after CI passed, with new DB-free regression tests. Not
deployed, and not checked in a real browser. The live check is under ROADMAP REL-02.

## December 28 — Recreated run-proof examples

Two unpublished articles and three proof guides used cropped screenshots from participant
submissions. Activity proof is private under the Privacy Policy, so public content now uses
recreated examples only.

- Replaced every participant crop with a recreated example. Values are invented, and each
  image and caption says so. `src/scripts/generate-proof-examples.js` draws them.
- Rewrote the matching case descriptions. The lessons article keeps its snapshot totals.
- Removed the original crops and tidied two related tests.

Neither article was published and no live guide showed the crops. Not deployed.

## December 28 — AdSense low-value content fixes

AdSense rejected `hellorun.online` for "Low value content". Google did not name any pages.
A crawl of the live site found that 77 of 97 known published posts were marked `noindex`,
but `/blog`, the homepage, and related posts still linked to them.

- Blog lists, search, categories, related posts, guides, trending, and the feed now show
  only posts approved for search indexing. Other posts still open by direct URL with
  `noindex` and no ad script. This reverses the September 12 listing change (`80ccdd9`).
- Category pages with fewer than three approved posts are `noindex`, and topic shortcuts
  appear only for categories with listed posts.
- Finished events and their leaderboards stay viewable but are `noindex`. Finished events
  also leave the sitemap and load no ad script.
- The proof submission, valid proof, and rejection guides now include anonymized proof
  screenshots and link to the two first-hand proof articles.

Verified with the DB-free unit suite and a local check against a temporary loopback
database. Nothing was deployed, and no production article was
created or updated. Remaining steps are in the
[approval roadmap](../plans/adsense-readiness/approval-roadmap.md).

## December 28 — Year in Motion admin page

Reorganized `/admin/year-in-motion` in the standard admin style. The page now opens with
one status: Live, Blocked by operator switch, or Off. Rollout, health, and campaign
counts follow. Recompute and identity review are collapsed under Maintenance tools.

Saves now show a success message. Failed submissions return to the page with typed values
kept. After a version conflict the page shows the saved switches, so a second save cannot
silently overwrite another administrator's change. Saving rollout settings and recording an
identity decision now ask for confirmation. The runner switch states that it also starts the
December and January announcements. If job or campaign counts fail to load, the rollout
controls stay available.

Access, validation, and audit rules are unchanged. Checked with DB-free unit tests and a
local browser preview using invented data. It has not been checked against a database or
deployed. See ROADMAP YIM-01.

## December 28 — Homepage event leaderboard carousel

The homepage hero showed standings for one hardcoded event, 2026K, which ends
December 31. It now shows up to six public events that are active or upcoming.
Events with verified results show their top five. Events without results show dates,
distances, registration status, and a link to register. If one event's standings
fail to load, only that slide is left out.

Slides advance every seven seconds. They pause on hover, keyboard focus, a hidden tab,
or when off screen, and stop after any manual move. A pause button is always available,
and visitors who prefer reduced motion start paused. Finished events leave the carousel
at their end date; their standings stay on `/leaderboard`.

Featured events on the homepage and About page now list open events before upcoming and
closed ones. Featured rank still applies within each group. The orange heading text now
meets WCAG AA contrast, and left-aligned headings have a left-aligned underline.

Merged in PR #96 (`2cc6ddc`) after unit tests and a local browser preview.

The owner deployed it on December 28. A signed-out check of the live homepage in Chrome
at 1440, 390, and 320px then found:

- three slides in order: 2026K, December Active Quest 2026, and 2027K;
- 2026K ranks, distances, and activity counts matching its leaderboard page;
- working auto-advance, pause, next, and simulated touch swipe in both directions;
- no horizontal overflow, and open events listed before the closed 2026K event;
- `/readyz` returning `ok: true`.

A real-phone swipe and the removal of events that end December 31 are still to be
checked under ROADMAP HOME-01. The browser console also showed the Content Security
Policy blocking a Google ad-quality request to `ep1.adtrafficquality.google`. This is
not caused by the carousel, and its effect on ads has not been checked.

### Featured events and blog follow-up

Featured events on the homepage now lists only events that are open for registration or
opening later. Closed events remain in the hero carousel until they end. Cards show the
full date range, a three-line description, and less banner cropping. Arrows and dots sit
below the cards and are hidden when everything fits. The About page list is unchanged.

From the blog now shows a lead story and up to three compact rows. It uses the newest
posts with at most one Organizer Guide. These follow-up changes are not deployed.

## December 28 — Year in Motion merge approval

Owner approved merging PR #85 after automated gates pass with all switches off.
Physical Safari and human screen-reader checks remain required before activation.
Production collection/index changes, policy review and activation retain separate
owner gates. The approval record changes documentation only.

## December 28 — Year in Motion isolated release rehearsal

Owner accepted isolated local rehearsal because no remote staging exists. Fourteen
real MongoDB/PostgreSQL/Redis checks pass, including binary backup/restore, audit
and award provenance, cache invalidation, outages, quotas, rollback and deletion.
Fifty-one automated Chromium, Firefox, WebKit and native zoom scenarios pass.
Fixes bound stalled Redis commands, renew each job lease at claim time, improve
focus contrast and prevent automatic production DDL for seven feature models.
Human screen-reader usability and physical Safari remain activation checks.
Production data, flags and deployment remain untouched. See the updated
[verification record](../plans/year-in-motion/evidence/validation.md).

## December 27 — Reusable shipping address

Added one optional shipping address to `/runner/profile`, with edit and remove actions.
It is not public, not part of profile completion, and not copied to event registrations.
Any country is accepted; Philippine addresses also require barangay, province, and a
4-digit postal code.

Shop checkout now uses the same fields, filled from the profile, with an option to save
changes back. Orders keep their own text copy in `orders.delivery_address_snapshot`, so
later profile edits do not change placed orders. No PostgreSQL migration was needed.

Later order flows should reuse `src/utils/shipping-address.js`,
`src/services/shipping-address.service.js`, and
`src/views/partials/shipping-address-fields.ejs`. The Privacy and Data Usage sources
mention the new data; they have not been published. Nothing was deployed.

## December 27 — Year in Motion v1.1 review preparation

Implemented private annual summaries, dashboard, manual recap, saved Studio designs,
direct PNG exports, independent annual goals, consent-aware campaigns and full-admin
controls. Identity and attribution are additive; source metrics and event credit
retain their existing authority. Connected provider content remains excluded.

Local fixtures cover ownership, CSRF, provenance, migration reruns, rollback controls,
responsive layouts, four export formats, QR decoding and query performance. Switches
default off. Staging, production migration, merge, deployment and activation remain
owner gates under YIM-01. See [evidence](../plans/year-in-motion/evidence/README.md)
and [runbook](../plans/year-in-motion/operational-runbook.md).

## December 28 — Register again after a paid registration is cancelled

- The cancelled page now has a Register again button when the registration had a fee, a paid
  add-on, or a receipt. Before, the runner could only contact the organizer.
- The runner gets a new registration at the current price. Earlier payments and activities do not
  carry over, and the page says so before the form opens.
- The cancelled record keeps its code, receipt, payment status, and order for the organizer. It is
  taken off the account, so it no longer shows in the runner's My Registrations.
- The button is hidden when registration is closed, and when an order closed as unpaid has a late
  receipt. Approving that receipt reopens the earlier registration.
- No migration, environment variable, or package was added. Not deployed.

## December 28 — Receipt reading and exact payment time

- Choosing a JPG or PNG receipt fills how the runner paid, the amount, date, time, and reference.
  This covers the payment page for runners, guests, and merch orders, and My Registrations.
- The picture is read in the browser with the existing Tesseract files. Its text is not logged or
  sent. Only the four values read (amount, date, time, reference) are saved with the payment record.
- A detail the runner typed is never replaced, and a failed reading never blocks the receipt.
  Unclear values, such as the date 03/04/2026, stay empty. PDFs are not read.
- The payment time is required in Manila time, or the runner ticks "My receipt shows no time".
- The payment review page shows the time. It flags a missing time and each detail that differs from
  the reading. The reading comes from the runner's browser, so it is a hint and not proof.
- New optional fields on `PaymentRecord.stated`: `paidTime`, `timeMissing`, and `read`. No
  migration, environment variable, or package was added. Browser-checked locally. Not deployed.

## December 28 — BPI in the payment lists

- "How you paid" on the receipt form and the account list on the payment review page now include BPI.
  Both use the payment tab order: Maya, BPI, GCash, CIMB, then other bank transfer and other.
- Until this is deployed, BPI payers choose "Other bank transfer".
- No migration, environment variable, or package was added. Not deployed.

## December 27 — Payment tabs, and activities before payment is approved

- The payment page shows each way to pay as a tab. Without JavaScript, every method is listed.
- My Registrations has an Add Activity button while payment is pending. Before the activity period
  opens, it is disabled and shows the opening date.
- Activities added before payment are held: nobody can approve them, and public leaderboards leave
  them out. After the payment is approved, they are reviewed as usual. The rule is in
  `src/services/payment-hold.service.js`. Certificates, badges, bibs, and shipping stay paid-only.
- Runners can no longer send a cancel request from My Registrations. They contact the organizer, who
  can still cancel. Earlier requests stay visible. The read-only registration summary is gone;
  "Leaderboard and contact details" stays.
- No migration, environment variable, or package was added. Browser-checked locally. Not deployed.

## December 27 — Deploys no longer show old styles

- Every page adds the deployed version to its local CSS and JavaScript addresses. Cloudflare and
  browsers keep these files for a day, so new pages could show with yesterday's styles.
- It is added when a page is rendered (`src/utils/versioned-assets.js`), so views need no `?v=`.
- Images replaced under the same name, and the comments component, can still take a day.
- No migration or environment variable is needed. Browser-checked locally. Not deployed.

## December 27 — Shirt size sits under the merch item

- On the registration form, the shirt size dropdown is directly below the item's photo and
  description. The size chart stays beside them, or below the dropdown on phones.
- No migration or package change is needed. Browser-checked locally. Not deployed.

## December 27 — One share menu everywhere, with Instagram

- Badges, badge collections, runner profiles, certificates, events, and articles use one share menu:
  Instagram, Facebook, X, LinkedIn, WhatsApp, Email, and Copy link. It replaces seven separate ones.
- Instagram has no web address that accepts a link. On a phone, the menu passes a ready-made image
  to the phone's share sheet. On a computer, a window offers the image to download.
- Each shared page has a 1080 x 1350 `share-image.jpg` that shows only what the public page shows.
  Revoked badges and certificates, and unpublished events and articles, have none.
- Badge pages now offer social sites this JPEG as the preview, not an SVG. Old SVG addresses still work.
- The public runner profile now loads its own styles. It had none, so badge pictures filled the page.
- No migration, environment variable, or package was added. Browser-checked locally with a simulated
  phone share sheet; not tested with the Instagram app. Not deployed.

## December 27 — Artwork for HelloRun's own badges

- The 16 badges HelloRun itself awards now have artwork: HelloRun Community, five distance
  milestones, five Active Quest series badges, and five organizer badges. They showed only an icon.
- Badges already earned show it too. An event's own image, or one set on the badge, still wins.
- Badge images on the public collection are larger and no longer cropped.
- See the [achievement badges reference](../reference/features/achievement-badges.md) for adding one.
- No migration or production data change is needed. Browser-checked locally. Not deployed.

## December 27 — Screenshot reader setting asks for the password

- Changing "Screenshot reader improvement" on the runner profile, in either direction, needs the
  account password. Accounts that only sign in with Google have no password, so they change it
  directly.
- Wrong passwords share the existing limit of five attempts in 15 minutes with the password form.
- The button is smaller. It opens a password field with Cancel and Confirm.
- No migration is needed. Browser-checked locally. Not deployed.

## December 27 — Badge images fit their cards on the runner profile

- Badge artwork on the profile's Achievements section showed at its full file size and covered the
  page. It now shows at 72px, or 64px on phones, without cropping.
- Badges without artwork keep their icon, which also shows when an image fails to load.
- No migration is needed. Browser-checked locally. Not deployed.

## December 27 — Three-column merch item with a photo viewer

- On the registration form, a chosen merch item shows its photo, its description and price, and
  its shirt size with the size chart open, side by side. Narrow forms put the size below, and
  the smallest phones stack everything.
- Selecting the photo opens it larger over the page. Selecting it again zooms in. Without
  JavaScript, the photo opens in a new tab.
- The page for adding merch later keeps its card layout.
- No migration is needed. Browser-checked on local databases. Not deployed.

## December 27 — Compact shipping form with postal code lookup

- The merch shipping form starts with the postal code, which fills or narrows the province and
  city. The city then lists its barangays. House number, recipient, and mobile number follow.
- The fields take three rows on wide screens instead of four taller ones. The merch photo sits
  beside its details. Empty fields no longer show a green border.
- The same form serves registration and adding merch later.
- Places that are not listed can be typed, and the form still works if the lists cannot load.
- Sources and corrections are in the
  [Philippine address data reference](../reference/features/philippine-address-data.md).
- No migration is needed. Browser-checked on local databases. Not deployed.

## December 27 — Merch sales card on the event's Manage page

- The Manage page has a Merch sales card with the status, each item and its current price, and
  anything still missing. It appears only on events with packages that have physical items.
- The event owner or an admin starts and stops sales there. Starting asks for confirmation.
  Co-organizers see the status only.
- Payment Proof Review shows the status and links to the card. It no longer holds the switch.
- The header buttons on Payment Proof Review no longer overlap on wide screens.
- No migration is needed. Browser-checked on local databases. Not deployed.

## December 27 — Guest and waitlist registration fixes

- A waitlist offer can be claimed when guest entry is off. No offer is made, and no slot held,
  once registration has closed or when the event sells only shipped packages.
- The guest and offer forms show only the participation modes and categories the event has, ask
  for the package or signup option with its price, and keep typed answers after an error. Guests
  cannot choose a shipped package; merch stays with accounts.
- A guest can pay and upload a receipt from the private link. The confirmation email and success
  page show the amount due, and a rejection email carries a new private link.
- The organizer of the event can open a guest receipt, and so can the runner after claiming.
- An error after a registration is saved no longer gives its slot away.
- A cancelled registration no longer blocks a new guest, waitlist, or walk-in entry unless money
  was involved. Claiming the new entry detaches the cancelled one from the account.
- The waitlist link on the registration form names its category. It always failed before.
- Guest private links are now hidden in server logs. Earlier log files may still contain them.
- The walk-in desk and the importer still refuse package- and option-priced events. Unpaid guest
  entries are not closed automatically.
- No migration is needed. Browser-checked on local databases. Not deployed.

## December 27 — Merch checkbox on the registration form

- When an event has one entry package and merch is on sale, the registration form shows the
  entry package with an "I want to order event merch" checkbox beside it. Ticking it opens a
  dropdown of the merch items, then the photo, details, shirt size, and address for the choice.
- It replaces the extra merch cards. Prices, payment, and shipping rules are unchanged, and a
  merch package still includes the entry. Other package setups and the add-merch page keep cards.
- A ticked box with no item is refused, so nobody who wanted merch is registered without it.
- The box follows "Start merch sales", so it stays hidden until the owner starts them.
- Browser-checked on the local database at 320, 390, 768, and 1280px, through to the payment
  page. Not deployed.

## December 27 — New 2027k medal and shirt artwork

- New photos replace the 2027k medal and both shirts. The Challenger shirt is now the
  Participant shirt, and the bundle is now Medal + finisher shirt. Package ids and prices are
  unchanged. The medal and finisher shirt say "Finisher".
- `src/scripts/set-2027k-packages.js` now replaces an earlier merch photo on a package. Before,
  the registration form would have kept the old one. Photos added in the event editor stay.
- Finisher items go only to verified finishers. A medal or bundle buyer who does not finish
  receives the participant shirt after January 14, 2028. Medal buyers now choose a shirt
  size, and the event page and order form state the rule before payment.
- Not published. Run `src/scripts/update-2027k-copy.js` first, then the package loader.

## December 27 — Shirt size chart

- The registration and add-merch forms can show a "Size chart" below the shirt size, with chest
  width and body length. One chart covers both 2027k shirts.
- It uses the owner's proposed unisex regular-fit standard, XS to XL, shown in inches and
  centimeters. 2XL and 3XL are no longer offered. It stays hidden for an event that has
  not measured every offered size.
- The sizes and measurements are shared by all events in `src/content/shirt-sizes.js`, and any
  page can show them with the `shirt-size-chart` partial.
- `src/scripts/set-2027k-packages.js` loads the chart with the packages, using the same dry run,
  backup, and restore. No PostgreSQL migration is needed. Not deployed.

## December 25 — Screenshot, Link and Sync tabs

- Submit Run Result can offer three tabs: Screenshot (default), Link, and a Sync placeholder.
  They appear only while `ACTIVITY_URL_ENABLED` is on. It is off by default.
- A Strava, Garmin Connect or COROS activity link can replace a screenshot for Personal
  Records and for events that do not require one. 2027k and the monthly quests still do.
- Short links are refused, with steps for getting the full link.
- The server never opens a link. The organizer enters the distance, time and date shown on
  the page. HelloRun converts, stores and compares them with the entry.
- A link-only entry cannot be approved before that check, and never automatically, quickly or
  in bulk. Values that differ need a written reason.
- A runner cannot submit the same activity link twice. The same link from another runner is
  flagged for review.
- The proof dialog stylesheet address now changes with each release, so a cached copy no
  longer hides new styles.
- See the [rollout runbook](../operations/activity-link-rollout.md). No migration is needed.
  Not deployed.

## December 25 — Activity integration framework

- One reviewed file now lists what each provider may do. Everything else is refused. Strava
  keeps its private view, and COROS stays guidance only.
- Strava fixes: deauthorization events are recognised, an outage no longer forces a
  reconnect, parallel requests refresh once, and requests have time limits.
- Deleting an account as an administrator now removes its Strava tokens and queues removal of
  access at Strava. A refused removal is no longer recorded as completed.
- A crafted return address can no longer send a runner to another site after connecting.
- Runners whose access was refused see "Reconnect needed" and can delete the saved data.
- Event pages no longer list "Strava activity import", which could never be used.
- `/admin/integrations` shows connection and job counts without identities.
- A COROS MCP test client was checked against mocks only. The server never loads it.
- No flag was changed and no migration is needed. PR #79 was merged and deployed the same day
  with both provider flags off.

## December 25 — Activity-file rollout preparation

- `npm run activity-file:check -- <file>` prints what HelloRun reads from a `.FIT` or `.TCX`
  file, offline, so the owner can compare it with the COROS app.
- A [rollout runbook](../operations/activity-file-import-rollout.md) covers the deploy, the
  policy wording, enabling the flag, and rollback. It warns that the repository policy files
  also contain unpublished screenshot-training text.
- Keyboard focus now stays in the Submit Run Result modal when moving to the upload step.
  Before, Escape did nothing until the next Tab press. Not deployed.

## December 25 — Activity-file import for run results

- Runners can add a `.FIT` or `.TCX` file exported from COROS, Garmin, or another app in the
  submit modal. It fills in the date, distance, time, activity type, and device. This is a
  manual import, not automatic sync.
- A file alone is enough for Personal Records and for events that do not require a
  screenshot. Events that require an activity screenshot, or accept photos only, still need
  the image.
- The server reads the file again on submission and stores a summary only. The file, route,
  and heart-rate data are never stored. Every entry with a file goes to a person for review.
- `ACTIVITY_FILE_IMPORT_ENABLED` defaults to off. No PostgreSQL migration is needed. Not
  deployed, and not yet tested with a real COROS export.
- The COROS application packet now requests event evidence, and a permission request to
  Strava is drafted. Neither has been sent. Strava remains disabled.

## December 25 — Submit Run Result modal fixes

- Desktop no longer shows a stuck "Loading..." button on the date step.
- The date preview now says which events the date fits. Distance and activity type are
  still checked in the last step.
- The upload step no longer shows a broken preview image before a screenshot is chosen.
  Not deployed.

## December 25 — Collapsible events search

- The search, filter, and sort card on `/events` now starts collapsed behind a "Search &
  filter events" button, so event cards appear sooner.
- The button shows the active filter count and any non-default sort. The card opens by
  itself when a date validation error needs attention.
- Search parameters and results are unchanged. No migration is needed. Not deployed.

## December 25 — Community badge on the runner dashboard

- The social card now invites runners to visit the Instagram and Facebook pages, then claim
  a HelloRun Community badge. Claiming removes the card on every device and links to the
  public badge page for sharing.
- HelloRun cannot verify a follow, so the badge is self-confirmed and its public page says
  so. It has no points and sends no email. Keep it free of monetary value, because Meta
  restricts rewards for follows and likes.
- Runners who dismissed the previous card see the new one once. No PostgreSQL migration is
  needed. Not deployed.

## December 25 — 2027k hero photo

- An event can have a text-free hero photo with a separate phone crop. On phones it sits
  above the title and fades into it. Wider screens show it across the full hero.
- 2027k uses its original sunrise photo. Events without a hero photo are unchanged.

## December 25 — 2027k merch during registration

- "Start merch sales" now also controls merch during registration. Until the owner turns it
  on, packages with physical items are hidden and refused.
- An event that offers a package for exactly zero keeps its "free" wording. The wording
  changes by itself when the free price ends.
- `src/scripts/set-2027k-packages.js` loads the 2027k packages. Entry stays free unless
  `--with-entry-fee` is used.
- The medal and shirt designs no longer say "finisher". The approved photos are in
  `docs/campaigns/2027k-merch/`. `src/scripts/update-2027k-copy.js` uploads them, and the
  package loader reuses them on the registration form. Package photos now appear there;
  before, only the merch page showed them.

## December 25 — 2027k merch preview

- An event can list "Coming soon" merch items with prices and shipping times. The list is
  shown while ordering is in preview, and the event builder keeps it.
- 2027k lists the Challenger shirt, medal, and bundle, for Philippine addresses only. The old
  shirt photo and the international delivery line are removed.

## December 25 — 2027k challenge copy

- The 2027k tagline, description, guide, and FAQ now challenge runners to cover 2,027 km in
  2027, for every pace. The guide explains the 25%, 50%, and 75% milestone badges.
- The weekly average is gone from the page and the campaign captions. The guide no longer
  repeats the steps and rewards shown above it.
- `src/scripts/update-2027k-copy.js` replaces the text of the live event. It is a dry run by
  default, writes a backup, and stops if the page changed after the dry run.

## December 24 — Merch after registering, and merch offers

Fifth phase of the paid 2027k packages (`PRICE-01`).

- A registered runner can add one shipped package from the email, My Registrations, or the
  event page. They pay the package price less the entry fee already paid.
- The order has its own payment page, receipt, and place in Payment Proof Review. The
  registration changes only when the payment is approved, and changes back if the approval is
  reversed. An unpaid order that closes never affects the registration.
- "You're in" shows the merch below the registration details. One follow-up email goes out
  after three days if the runner has not bought. Both have a link to stop merch emails.
- `src/scripts/send-merch-offer.js` offers merch once to runners who registered earlier. It
  is a dry run that shows counts only, unless `--apply` is given.
- Merch sales are a setting of each event, off by default.

## December 24 — Registration emails and unpaid orders

Fourth phase of the paid 2027k packages (`PRICE-01`).

- A runner who owes a payment gets "Your spot is saved" with the item, amount, deadline, and
  a link to the private payment page. Everyone else gets "You're in". Nobody gets both.
- No email contains an account number, QR code, or address.
- The payment-confirmed email shows the item, amount, and when it ships.
- A failed email no longer fails a registration that was already saved. It is retried.
- Events can close unpaid orders: a reminder 24 hours after registering, and closing at 72
  hours. It is off by default and applies to new registrations. An order with a receipt
  waiting or a confirmed payment is never closed. A rejected receipt restarts the 72 hours.
- After a closing, the runner can register again at the current price, or send a late
  receipt. A late receipt goes to **Problems**; approving it reopens the registration.
- Registration-confirmed and payment-approved emails are on by default for new
  installations. Saved settings do not change.

## December 24 — Payment verification

Third phase of the paid 2027k packages (`PRICE-01`), and a stricter review for every paid
event.

- Approving a payment requires the receiving account, the amount and reference seen there,
  and a tick that the money arrived. A payment without a reference needs a written reason.
- One transfer reference can confirm one payment only. Reused receipt files, reused
  references, and wrong amounts are flagged for the reviewer.
- Bulk payment approval is removed for all organizers.
- Events can use two-step approval: co-organizers check receipts, and only the owner or an
  administrator confirms them. It is off by default.
- Short payments are recorded and the runner is asked only for the difference. Overpayments
  are approved with the extra recorded.
- A wrong approval can be reversed with a reason until the package ships.
- Runners enter the method, amount, date, and reference with their receipt.
- The queue lists the longest-waiting receipt first.
- Approving a registration now also updates its linked shop order. The shop review uses the
  same rules. Before, it skipped the self-approval block and trusted a buyer-written order
  note to choose which registration to mark as paid.

## December 24 — Registration packages and payment page

Second phase of the paid 2027k packages (`PRICE-01`). No event uses it yet.

- Runners who owe a payment now have a page at `/my-registrations/:id/payment` with the
  exact amount, QR code, payee, and receipt upload. Before, an event's QR code appeared only
  on organizer and admin screens. Registration goes straight there when an amount is due.
- An event can offer several payment methods. Account numbers and QR images are private:
  only the registration's owner can open them, and only while a payment is due.
- `src/scripts/set-event-payment-methods.js` loads them from a folder outside the
  repository, with a dry run, a backup, and a restore.
- Packages can have shirt sizes and a shipping rule. The form asks for a size and a
  Philippine address only when the chosen package needs them.
- Shipping is separate from payment. A package is ready to ship when its batch is ready, or
  after a verified finish or the final submission deadline, depending on its rule.
- Empty rows no longer show in the registration summary.

## December 24 — Registering again after a cancellation

A runner whose registration was cancelled saw "You're already registered" and could not
register again.

- A cancelled registration with no payment can be registered again. The same record is
  reused with a new confirmation code, and the earlier code and cancellation reason are kept
  in the audit log. No migration is needed.
- If the cancelled registration had a fee, a paid add-on, or a receipt, the page says it was
  cancelled and directs the runner to the organizer.

## December 24 — Pricing and receipt foundations

First phase of the paid 2027k packages (`PRICE-01`). No price or package changed.

- New event and shop payment receipts are saved with an in-app address and served through a
  permission check. The original file name is no longer kept in the address.
- `PAYMENT_RECEIPT_R2_BUCKET` selects a separate bucket for receipts. It is optional, but
  must be set before paid packages are sold.
- `src/scripts/move-payment-receipts-private.js` moves earlier receipts, with a dry run, a
  backup, and a separate step that deletes the public copies.
- An entered price of zero on a paid event confirms payment without a receipt. A missing
  price never counts as free, and a signup option without a price is no longer offered.
- Price periods entered to the minute no longer leave a gap before the next period starts.
- A form left open across a price rise shows the new price before registering the runner.

## December 24 — 2027k production release

Deployed the 2027k clarity fixes and published the 2027k artwork.

- PR #58 commented out 33 optional names in `.env.example`. HelloDeploy treats every
  uncommented name there as required, which had blocked the deployment. A test now pins the
  allowed uncommented names.
- PR #59 loads the fields that accumulated-event cards need. After the first deployment the
  2027k card still showed only its start date, because the list query omitted them.
- Published the 2027k banner, poster, link preview, and repaired guide line breaks.

## December 24 — 2026k and 2027k campaign artwork

Prepared recruitment images for the 2027k challenge and final-push images for current
2026k runners, with captions, in `docs/campaigns/`. Rebuilt the 2026k logo, whose
"2026K" was partly covered, and replaced the 2026k poster, which showed the wrong
registration deadline.

- The event editor now receives guide text as HTML. Raw Markdown previously lost its line
  breaks on save, which had collapsed the 2026k guide into one paragraph.
- Events accept an optional 1200 x 630 `socialImageUrl` for link previews. Portrait posters
  no longer declare that size.
- `src/scripts/update-challenge-media.js` publishes the images and repaired guides, with a
  dry run, a backup, and a restore option.
