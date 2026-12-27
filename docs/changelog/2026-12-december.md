# December 2026 Implementation History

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
