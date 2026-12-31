# Running, walking and badge coverage correction

Reconciled December 31, 2026. Status: **Implemented; production/live verification pending**.
Owner: ROADMAP YIM-01. The owner selected separate running and walking totals,
with both included in the yearly recap. This change is in the checkout; deployment
and authenticated live verification remain pending. No production activity,
award, index or rollout-setting writes were performed.

## Problem and correction

The original aggregate rejected walking entries as non-running. The source adapter
read account history, but the year view therefore omitted approved walks. Badge
loading returned unavailable for the entire award list when any award lacked
qualifying evidence. Synthetic regressions reproduced both mechanisms before edits.

Approved first-party walks now deduplicate under the same ownership, provenance,
identity and date rules as running, but retain separate yearly and monthly totals.
Running distance, elapsed pace, longest run, active-day/month metrics and the
existing annual running goal keep their original running-only meaning. Hikes,
restricted-provider records, pending/rejected activity and unresolved identities
are not newly included. Conflicting run/walk classification within one canonical
activity fails closed rather than double-counting.

Dashboard and recap label the two activity types separately. The monthly walking
table shows all twelve months. Walking-only years have meaningful results and can
export when coverage is complete. Summary Studio offers walking distance/count;
images with walks show separately labeled running and walking distances. Existing
saved metric selections remain valid. New designs include walking metrics by default.

The award adapter validates each award separately. Qualifying awards remain
countable while missing links, restricted/rejected evidence and invalid earned
dates remain unresolved. Global milestones without qualifying activity links do
not automatically become eligible because the ledger marks them verified.
Partial counts are labeled **Confirmed badges** on pages and exports and show a
coverage notice on the dashboard/recap. They are not presented as the full badge
collection. Database outage or an over-limit award query still returns unavailable,
not a fabricated zero.

## Compatibility and evidence

- Existing running metric keys keep their meaning. Additive metrics are
  `walkingDistanceMeters`, `walks`, `walkingActiveDays`, `walkingActiveMonths`.
- Monthly rows gain `walkingDistanceMeters` and `walks`.
- Coverage gains `eligibleWalks`, `unresolvedBadges` and `awardsComplete`;
  `awardsAvailable` distinguishes a readable ledger from complete eligibility.
- Policy version is `yim-1.2.0`, creating fresh summary cache/revision keys.
  Old settings work without a migration or backfill. No event counting or goal
  enrollment policy changes are introduced.
- A scoped, read-only comparison confirmed the revised calculation on the reported
  account. No account identity, source records or personal totals are stored here.
  This comparison is not proof that production HTTP serves the new code.

## Validation

On Node 22.23.1, 43 focused Year in Motion unit tests pass with zero failures/skips.
The 18 feature integration tests pass against the dedicated loopback
`hellorun_yim_walking_test` MongoDB replica set, PostgreSQL/Redis unset and
DOTENV_CONFIG_PATH=/dev/null. Tests use invented records only. They cover duplicate
walks, type separation, ownership/provenance exclusion, walking-only exports,
monthly/year boundaries, partial awards, outages, labeled PNGs and an owner API
preview. Syntax and non-rewriting format checks pass. Nine mixed-activity Chromium
checks pass across dashboard, recap and Studio at 320px, 1440px and 320px with
200% text, including a ready preview and no horizontal overflow. A new recap
heading overflow at 200% was corrected before the clean browser rerun. All four
PNG formats render, and the square image/mobile dashboard were visually inspected.
Documentation/link checks pass across 720 Markdown files; git diff --check passes.

Local test logs and synthetic visual artifacts remain under ignored
`tmp/yim-walking-*`. The earlier December 28 artifacts and counts remain historical
baseline evidence and were not overwritten.

## Release and follow-up

Deploy the reviewed correction through HelloDeploy, record the exact served SHA
and verify the owner's selected 2026 year after sign-in. Check separate distances,
walking-only behavior, monthly details, partial-badge copy, Studio downloads and
an existing running goal. Confirm no walks were added to running pace or goal
progress. Revert the release if correctness fails; no authority-data rollback or
schema migration is needed. Retain the existing campaign/analytics approval and
release-identity/backup acceptance work.

Further review of unresolved awards belongs to the existing badge/source review
workflow; do not assign fabricated provenance or rewrite awards to force a count.
