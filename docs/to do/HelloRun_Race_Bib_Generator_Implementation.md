# HelloRun Race Bib Generator

Implementation brief for Claude Code

## Goal

Give HelloRun organizers one reusable way to design and release personalized race bibs for virtual, on-site, and hybrid events. Start with the 2027k HelloRun Challenge. Use its existing event artwork, issue bibs to eligible entrants already registered, and let runners download them from My Registrations.

Build and verify the feature in the HelloRun repository. Keep public activation behind an event-level control. Use a staging event or fixtures for end-to-end verification and prepare the production release for the existing 2027k event.

## Existing code to inspect

Reconcile these entry points against the checked-out branch before writing code. Follow repository instructions and use the established route, permission, and persistence conventions.

| Area | Starting point |
|---|---|
| Registration and account Race Pass | `src/controllers/page/registration.controller.js`, `src/views/partials/my-registration-card.ejs`, `src/views/pages/race-pass.ejs` |
| Organizer bib assignment and export permissions | `src/routes/organiser/onsite-operations.js`, `src/services/onsite-operations.service.js`, `src/views/organizer/event-bibs.ejs` |
| Guest access and check-in QR | `src/routes/guest.routes.js`, `src/services/bib-qr-token.service.js` |
| Template workflow and asset handling | `src/services/certificateTemplate.service.js`, `src/views/organizer/certificate-setup.ejs`, `src/services/upload.service.js` |
| 2027k event configuration and media | `src/content/events/2027k-hellorun-challenge.js`, `src/scripts/create-2027k-hellorun-challenge.js` |

Reuse the certificate builder’s draft, preview, asset upload, and publish patterns. Give bibs their own configuration and renderer so certificate templates and document issuance retain their existing behavior. Use the repository’s PDFKit, Sharp, and storage helpers where they fit.

## Participant workflow

| Entry | Eligibility | Runner experience |
|---|---|---|
| Virtual, including the virtual side of a hybrid event | Confirmed, active registration. Any registration payment required by the event has cleared under existing payment rules. The organizer has released a published design | View Bib in My Registrations. Preview, download PNG, or print PDF. Offer a “Show my name” toggle, off by default |
| On-site, including the on-site side of a hybrid event | Active registration that meets the event’s registration and payment rules. The organizer has assigned an official bib number and released the design | Open the designed bib via My Registrations or Race Pass. Staff continue using the private Race Pass QR to check in runners. Organizers can download print-ready PDFs |
| Guest, where supported by the event | Same eligibility rules for the guest’s participation mode | Use the existing private guest registration link. Claiming the registration preserves its issued bib number and moves access to the account according to the existing claim rules |

Use normalized registration participation mode for hybrid events. Resolve mode and payment state from established registration services. Keep the registration confirmation code, bib number, finish status, and check-in credential as separate values. Display the registration confirmation code only in its existing registration surfaces.

Show a pending state to an authenticated runner with a valid entry when a design is awaiting release, a payment is pending, or an on-site number is awaiting assignment. The 2027k pilot remains free to register. The optional finisher bundle has no effect on bib eligibility. Newsletter and event notification settings are independent. A bib-ready email can follow in a later release using the existing notification controls.

## Organizer workflow

Add **Bib Design** to event management and use existing event read and write permissions. Keep access to on-site assignment where it already lives.

1. Choose the standard landscape template or copy a layout from another event the organizer is authorized to read. Copy layout settings and field choices. Resolve artwork against the destination event so copied bibs start with the destination’s branding.
2. Choose event banner, event poster, custom artwork, or a solid background. Pick a focal point for the crop, an accent color, and the event logo. Allow the category label and runner name to be toggled. Keep the event title and bib number required.
3. Preview using sample data, including a long event title, a long participant name, and the largest expected bib number. Show the same layout that will be used in PNG and PDF exports. Supply sample artwork states for missing images and text-heavy posters.
4. Save a draft, publish a version, then release bibs separately. A published design resolves a specific asset version or snapshot. Further drafts stay private. Publishing a revision keeps existing numbers and changes subsequent downloads only once the organizer releases that revision.
5. For on-site events, assign or update bib numbers using the existing organizer tools. Export one PDF page per eligible entrant in a category, with print export filtering by assigned numbers. Include a bounded export size and report expected omissions, such as registrations awaiting a number.

## Design specification

| Region | Content and behavior |
|---|---|
| Artwork | Crop within a fixed landscape region. Preserve proportions and use the selected focal point. Use a solid fallback if an image is absent or cannot load |
| Event identity | Event title, optional category or goal, event logo, and optional event date when configured |
| Number panel | Large, bold official bib number on a solid high-contrast background. Use spacing and type scaling that keep the largest supported number legible |
| Runner identity | Optional display name. Fit long names within the available width. On virtual bibs, apply the runner’s preview and download preference server-side |
| Check-in | Keep the QR on the private on-site Race Pass. The shareable PNG and standard PDF omit check-in tokens and registration confirmation codes |

For the 2027k pilot, use the existing Cordillera event banner as the artwork source and the event logo if available. The text should read **2027k HelloRun Challenge** and **2,027 KM VIRTUAL RUN**. Place the assigned bib number on the separate number panel. Use sample numbers during preview and a participation label for the released design. The event’s existing verified finisher certificate, badge, and merchandise flow continue to handle completion.

Create a single layout calculation for preview and exports. Start with one landscape preset and configurable PDF page dimensions for organizer printing. Keep artwork and text inside the print-safe area and allow the organizer to proof the layout at its intended physical size. Use PNG for sharing and PDF for printing. Keep a full drag-and-drop editor outside this release.

## Numbering, eligibility, and storage

- Allocate a dedicated virtual bib number per eligible registration. Use a persisted event-level sequence with database-enforced uniqueness and an idempotent registration-to-bib mapping. Concurrent signup, retry, release, and backfill operations must converge on one bib per registration. Number gaps are acceptable.
- Read on-site bib numbers from the existing official assignment. Keep the current assignment and QR token lifecycle authoritative. Existing on-site and imported numbers must display exactly as they do in Race Pass.
- Reserve disjoint number ranges for virtual and on-site entries before releasing a hybrid event. Enforce the range across on-site manual, bulk, import, and reassignment paths that write assignments. Check existing numbers before turning on hybrid issuance and surface conflicting numbers for organizer resolution.
- Treat cancellation and mode changes as lifecycle events. When a registration loses eligibility, stop serving personalized downloads and invalidate any stored copies or cached render references as applicable. Preserve the existing check-in credential revocation behavior. For reactivation, reuse an existing virtual bib on the same eligible entry. For an approved mode change, retire the old mode’s bib and use the destination mode’s assignment rules.
- Resolve the viewer’s access server-side before fetching bib data or rendering files. Use the existing owner, guest token, and organizer permissions. Use authenticated responses or short-lived private download URLs and private caching for personalized output. Files downloaded before a reassignment or cancellation remain with whoever downloaded them.
- Reuse managed event artwork, logos, and the upload pipeline. Validate image type, decoded dimensions, and size before rendering. Use approved stored asset references and server-defined field positions. Avoid downloading arbitrary URLs supplied by organizers.
- Treat the existing 2027k event as the pilot target. Provide an idempotent dry run and apply workflow that reports eligibility, existing assignments, prospective assignments, and skipped entries by reason. Scope each run to the selected event. Process bounded batches and support restart without duplicate issuance. Do not recreate the event.

## Implementation sequence

1. **Template and renderer.** Add the event-level opt-in and Bib Design editor. Implement versioned drafts, publishing, and release. Verify previews with 2027k and an Active Quest edition, including a missing-image fixture.
2. **Virtual issuance and 2027k pilot.** Add issuance, My Registrations actions, PNG and PDF outputs, and the backfill. Verify the current free event workflow and a paid event fixture. Produce a 2027k preview using the actual event artwork for release review.
3. **On-site and hybrid support.** Connect the existing assigned bib number to the renderer. Add organizer PDF export, include private guest entry points where supported, and enforce hybrid number ranges. Verify check-in and reassignment with an on-site fixture.
4. **Release review.** Verify acceptance on staging or isolated fixtures, run the pilot backfill in dry-run mode against the intended event only when authorized, and report counts. For production activation, publish the approved 2027k design, release it for the existing event, and confirm existing and newly registered eligible runners can reach the bib screen. Keep other events opt-in.

## Acceptance checks

| Scenario | Expected result |
|---|---|
| Free 2027k entry, existing and new | One bib is available after release. Its number is stable through download, reload, backfill reruns, and template revisions |
| Paid virtual entry | Pending or rejected payment cannot issue the bib. Existing verified-payment logic makes the registration eligible without another signup |
| Hybrid entry | The design follows the registration mode. Numbering cannot collide, including during concurrent issuance and organizer bulk assignment |
| On-site bib reassigned | Subsequent Race Pass views and exports use the new number. The check-in QR follows the existing revocation and reassignment rules |
| Cancellation or unauthorized access | A cancelled entry cannot download through an old session or guest link. A different runner cannot preview or fetch the file by guessing an identifier |
| Guest claims a registration | The issued number is preserved. The account and guest link follow the existing claim and revocation rules |
| Event copied or draft revised | Destination event artwork appears in preview. Copying settings transfers no registration records, bib numbers, or release state. Draft changes remain private |
| Print and mobile download | PNG and PDF open on common phone and desktop browsers. Long text stays inside the safe area. Number remains readable in grayscale and at actual print size |
| Organizer category PDF | Only eligible registrations with official assignments appear. Each page matches the runner’s official number and contains no private check-in or confirmation code |
| Existing workflows | Registration, proof submission, race-day check-in, certificates, and finisher merchandise still function through their current entry points |

Report the implementation files, verification results, and any deployment prerequisites. Include the exact staging or production pilot state, the preview result, and the backfill dry-run counts when available.

## Product references

- [RunSignup digital bib setup](https://help.runsignup.com/support/solutions/articles/17000102845-setting-up-pre-race-virtual-bibs)
- [Race Roster bib assignment controls](https://help.raceroster.com/en-us/knowledge-base/how-do-i-edit-a-participants-bib-in-race-roster)
- [2027k HelloRun Challenge](https://hellorun.online/events/2027k-hellorun-challenge)
