# December 2026 Implementation History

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

Checked with unit tests and a local browser preview using in-memory events. It has not
been checked against a database or deployed. See ROADMAP HOME-01.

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

## December 24 — Year in Motion v1.1

Implemented private first-party annual summaries, dashboard/history, manual recap,
saved Studio designs, direct PNG exports, separate annual goals, verified award
coverage, evergreen campaigns and full-admin operational controls. Identity and
date metadata are additive; source metrics and event credit retain their existing
authority. Connected provider content remains excluded from every feature surface.

Added local synthetic evidence for layouts, fixed export formats, QR decoding,
ownership/CSRF/provenance boundaries, migration reruns, rollback controls and query
performance. No dependency upgrades, new paid services or PostgreSQL schema changes.
All feature switches default off. No production migration, merge, deployment or
activation occurred. Staging and owner approvals remain under ROADMAP YIM-01.

See [evidence](../plans/year-in-motion/evidence/README.md),
[progress](../plans/year-in-motion/IMPLEMENTATION-PROGRESS.md) and
[runbook](../plans/year-in-motion/operational-runbook.md).

## December 26 — Event signup terms: run-proof improvement use

Revised the default waiver's privacy clause, which had limited data use solely to event
administration. It now discloses that submitted run proof may be used to train and
improve proof-reading tools, excludes registration details, and states that training
data is not sold or given to outside parties for their own use. Matching text was added
to the signup pages and the Terms, Privacy, and Data Usage sources.

Replaced the default fee clause, which called every event free. It now says any fee and
what it includes are shown before registration is completed, and separates paid items from
optional prizes.

Guest, waitlist-offer, and transfer pages now show the sanitized, formatted waiver
instead of raw markup. Personal-record entries keep the earlier clauses because their
waiver is recorded without being shown to the runner.

Added `src/scripts/update-event-waiver-clauses.js` for existing events. It is a dry run
unless `--apply` is given, skips custom wording, and does not alter signed registrations.
It has not been run against any database. Waiver acceptance does not change training
eligibility. Legal review, publication, and deployment remain under ROADMAP DEC-06.
