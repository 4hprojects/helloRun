# Personalized recap and highlight sharing

Implementation record: December 31, 2026. Policy: `yim-1.3.0`.
Status: implementation and automated verification passed. The owner will deploy
manually through HelloDeploy and perform authenticated production acceptance. This record supersedes
older descriptions of a fixed recap, campaign-dependent private entry, and
Studio-only sharing. It builds on the [walking/badge correction](activity-coverage-fix.md).
No new integrations, schema migrations, notification rules, analytics events,
rankings, media generation, or year comparisons are introduced.

## Delivered behavior

The [shared story builder](../../../src/services/year-in-motion-story.service.js)
feeds the owner-only summary API, EJS recap and Sharp highlight renderer.
It produces up to eight chapters: opening, primary activity, secondary activity
when present, rhythm, memorable efforts, achievements, running goal when set,
and closing. Empty years have an honest opening and closing with export disabled.
An existing goal may still appear. Incomplete activity coverage remains visible
and blocks every export.

Primary activity is the type with more deduplicated activities. Ties use distance,
then running. Overall active days/months use the union of approved run/walk dates;
running pace, timing, longest-run and goal semantics remain running-only.
The first qualifying date and longest walk come from the same eligible dataset.
Each achievement list contains the latest three confirmed badges or completed
event milestones, sorted by descending date then stable ID. Names and artwork
are optional presentation metadata: missing values never erase confirmed counts.
Unresolved provenance remains unresolved. Partial badges are labeled **Confirmed
badges**, with expandable coverage details and a private collection link.

The recap has manual chapter selection, Back/Next, replay and arrow-key control.
Inputs and the share dialog do not trigger chapter navigation. Motion uses brief
opacity/transform animation; reduced motion is static. Nothing autoplays.
Existing branding, dashboard layout and Express/EJS/Sharp infrastructure remain.

## Owner API and revision contract

`GET /api/runner/year-in-motion/:year` adds `summary.recap` with `revision`,
`primaryActivity`, `overview` and `cards`. The recap revision includes the source
summary revision, policy, displayed achievement metadata, generated cards and
goal version. Policy `yim-1.3.0` isolates older cached aggregates. Goals load
fresh before building the story. No public personal-summary endpoint exists.

Existing CSRF-protected POST `preview` and `export` requests remain compatible:
`revision` and `settings` retain their prior meaning. An optional `card` enables
highlight rendering and requires the current `recapRevision`. Allowed cards:
`overview`, `running`, `walking`, `rhythm`, `highlights`, `achievements`, `goal`.
Cards without qualifying data are rejected. Highlight sizes are `square`
(1080 × 1080) and `story` (1080 × 1920). Studio retains square, portrait, story
and landscape. All values derive from current server data; client values cannot
replace totals, achievements or milestones. Source and recap revisions plus
eligibility are checked again after rendering. Stale requests return 409;
invalid cards/sizes return 400; existing quotas/concurrency limits remain.

The sheet prepares a PNG/File before enabling native sharing, preserving a fresh
button gesture. Download works independently. Cancellation preserves the image;
errors disable stale downloads and provide retry or fallback guidance. Alias
inclusion stays explicit. QR destinations stay generic. Studio displays a live
six-metric counter and disables additional choices until one is removed.

Renderer artwork uses approved local badge files, converted to embedded PNG
before SVG rasterization. Other awards use a local trophy drawing with name/date.
The renderer makes no remote image requests. No proof, owner ID, email, award ID,
registration ID or private summary URL enters image projection. Unsupported
metadata glyphs receive a safe label; unsupported opt-in aliases retain the
existing validation error. Long metadata is fitted/truncated to avoid clipping.

## Entry and trust

Public copy describes running and walking. Private results availability depends
on the operator and stored feature switches; campaign promotion and analytics
remain independently controlled. `/year-in-motion?year=2026` carries the validated
year through `/open` and the existing internal login return path. No notification
or scheduling behavior changes. Badge incompleteness never claims a complete
collection; activity incompleteness continues to prevent export.

## Verification evidence

Node 22.23.1, isolated synthetic fixtures, December 31:

| Check | Result and boundary |
|---|---|
| DB-free full unit suite | Final integrated runtime: 3,534 passed, zero failures/skips; runtime revision `b16f2b58`, subsequent changes are documentation only |
| Focused feature units | 52 passed, zero failures/skips; see [validation](evidence/validation.md); separate running/walking, ties, empty/incomplete, dates, reversals, metadata fallback/outages, revisions, privacy and dimensions |
| Feature integration suite | 20 passed, zero failures/skips; loopback MongoDB on port 27018, independent database, SQL/Redis disabled |
| Chromium | 57 layout/chapter/sheet checks across 320, 390, 768 and 1440px, plus 320px at 200% text; keyboard, focus trap/restoration, reduced motion, metric cap, mocked native cancellation and fallback |
| Highlight PNG/QR | Seven cards in both formats; 28 independent full-size/75% QR decodes; generic destination only |
| SQL metadata joins | Read-only nonexistent-owner probe validates existing joins against configured PostgreSQL; no authority-data writes |

Synthetic browser evidence is recorded in [recap browser checks](evidence/recap-browser-checks.json).
No local test proves actual device share-sheet availability, physical assistive
technology behavior, production latency, or signed-in production results.
Earlier test counts and historical release records remain unchanged.

## Release and rollback gate

Review: [PR #217](https://github.com/4hprojects/helloRun/pull/217), integrated with
`origin/main` `f52c64284d0f4189657f164969b711dfb4a921d1`.
Feature runtime review revision: `b16f2b58e9fead15be28e256241fad22c9c880f5`.
Use the final reviewed PR head for deployment and record its full SHA separately;
documentation-only follow-ups can advance the head. No candidate is recorded as live.
[Repository checks](https://github.com/4hprojects/helloRun/actions/runs/52876521217)
passed on `a6fac0d100f55e6b2c76c67ef488f505f250d911`; later changes record evidence
and the owner-operated deployment handoff only.

The latest public probe still reports healthy MongoDB readiness, Redis absent,
and served commit `unknown`. HelloDeploy sign-in still requires human Turnstile;
there is no configured production SSH connection or authenticated deployment
session. The owner clarified that deployment is a manual owner action; no SSH access is
needed for this coding task. No release has been activated for this implementation. The prior
[activation record](production-activation.md) remains historical production evidence.

Deploy the reviewed full SHA using **Deploy a Specific Commit** under the
[existing deployment runbook](../../operations/deployment-runbook.md). Retain the
previous healthy release. Record release ID, SHA, activation time, operator,
previous release, final switches and backup-origin configuration. Require the
served commit to match; an unknown commit or healthy old release is insufficient.
Verify signed-in 2026 totals, chapter order, badge coverage, highlight download,
Studio compatibility and empty/incomplete export protection. Verify campaign-off
private entry without altering notification policy. Roll back the container
release if correctness fails; no authority-data rollback is required. Existing
operator/stored feature/export switches remain the emergency disable mechanism.
Campaign/analytics policy correction and compatible backup restoration remain
separate acceptance gaps under [owner actions](OWNER-ACTIONS.md).
