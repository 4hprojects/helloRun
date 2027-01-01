# HelloRun Current Status

January 1, 2027: the [unified leaderboard engine](reference/features/unified-leaderboard.md) is
implemented and locally verified, not deployed. Every `LEADERBOARD_*` flag is off. Production still
serves `private_until_published` standings publicly until the fix in it is deployed. Load targets
were partly missed; see the [release report](implementation/unified-leaderboard/RELEASE-REPORT.md).

December 31: the [voluntary support page](operations/support-page.md) (`SUPPORT-01`) is implemented and
locally verified, not deployed. Every `SUPPORT_*` flag is off and no receiving account is verified.

December 31: [suggested edits in run-proof review](plans/run-proof-suggested-edits/README.md)
are implemented and locally verified, not deployed. The flag
`SUBMISSION_EDIT_SUGGESTIONS_ENABLED` is off. Before enabling: deploy, run
`src/scripts/repair-submission-shadow-values.js` as a dry run (then `--apply` if rows
drifted), and confirm the privacy policy covers annotators viewing proofs, including
[annotators an event owner invites](plans/run-proof-suggested-edits/06-event-annotators.md).

December 31: [Year in Motion personalized recap and highlight sharing](plans/year-in-motion/personalized-recap.md)
are implemented and locally verified (`yim-1.3.0`), pending a known-SHA HelloDeploy
release and authenticated production smoke tests. Existing historical evidence remains dated.

**Source of truth for delivery status**

**Last reconciled:** December 30, 2026

**Evidence window:** historical repository and November 15 production evidence,
plus dated feature-specific updates below. The December 30 Year in Motion attempt
includes public probes, production MongoDB settings/index inventory and backup
work. Authenticated deployment/runner and second-operator evidence remain absent.

A December 31 Year in Motion correction is implemented but not deployed:
[separate walking totals and individually validated badge counts](plans/year-in-motion/activity-coverage-fix.md).
It preserves running pace/goal semantics and labels partial badge coverage.
The 43 focused units and 18 isolated feature integrations pass. This is separate
from the live December 30 state below; no production activity or awards changed.

Year in Motion is implemented and enabled in production following the owner's
December 30 environment update/deployment. The owner confirmed physical Safari
and screen-reader checks December 29. December 30 public health/readiness and
results-CTA checks pass; required feature collections/indexes, including telemetry
TTL options, are present. A private logical backup has checksum/gzip integrity
proof, but no full compatible production-archive restore. Authenticated runner
results, recap, export and empty/incomplete behavior remain unverified. The served
commit is still `unknown`, and Render backup identity/alignment is unavailable.

The 10:32 PM Asia/Manila read-only snapshot finds all four stored switches on
(version 1). Campaign/analytics must be turned off through audited controls to
match the approved feature/export-only rollout; policy review is separate. The
announcement ledger reports 30 sent, 279 pending and two suppressed, which are
application states rather than confirmed inbox deliveries. Snapshot counts are
not a permanent queue size or adoption metric.

The feature documentation, actual contracts, runner guide and implementation
matrix are reconciled. Earlier full-test counts remain tied to their original
revisions; the unchanged-source 35-test focused result is reused. Remaining
acceptance and candidate improvements belong to YIM-01 with shared OPS-01/OPS-03
dependencies. See the [feature overview](plans/year-in-motion/00-README.md),
[activation evidence](plans/year-in-motion/production-activation.md) and
[improvement acceptance details](plans/year-in-motion/improvements.md).

The homepage hero leaderboard is a carousel of active and upcoming public events. It was
deployed December 28, 2026, and the signed-out live check passed at desktop and mobile
widths, including 2026K standings that match its leaderboard page. A real-phone swipe
and the removal of events that end December 31 remain pending under HOME-01. A Featured
events and blog layout follow-up is repository-complete but not deployed.

AdSense rejected the site for "Low value content" on or before December 28, 2026. Fixes for
blog discovery, finished events, and proof guides are repository-complete but not deployed.
Do not request another review until the gate under REL-08 passes.

Kickstart Run 2027 was published in production December 29, 2026 and is open for
registration. Signed-out checks passed for the event page, its search and share tags,
artwork, events listing and sitemap. Signed-in registration, proof submission, approval and
award flows have not been exercised, locally or in production. Steps and rollback are under
[operations/kickstart-run](operations/kickstart-run/README.md) (REL-12).

Miles for Learning 2027 (January 18-24, 2027) was published in production December 29,
2026 and is open for registration. Signed-out checks passed. Signed-in registration, proof
submission, approval and award flows have not been exercised in production. See
[operations/miles-for-learning](operations/miles-for-learning/README.md) (REL-14).

On December 29 the owner deployed `afba433f`; `/healthz` reports no commit, so the served
SHA is not proven. Other items described above as not deployed were not rechecked. Past
finishers of accumulated events now hold their finisher badges.

January Active Quest 2027 now has its own sunrise artwork, January badges and a navy and
amber certificate template.

February Active Quest 2027 was published December 29, 2026 with its own artwork, badges and
certificate. Registration opens January 25, 2027. See
[the release runbook](operations/active-quest/february-2027-release-runbook.md) (REL-15).

Lunar Run 2027 (February 1-7) was published December 29, 2026 and is open for registration.
See [operations/lunar-run](operations/lunar-run/README.md) (REL-16).

Run with Love 2027 (February 8-14) was published December 29, 2026 and is open for
registration. See [operations/run-with-love](operations/run-with-love/README.md) (REL-17).

On December 29 the live December Active Quest 2026 page text was corrected and the edition
received its own artwork, badges and certificate design.

Explore More Run 2027 (February 11-17) was published December 29, 2026 and is open for
registration. See [operations/explore-more-run](operations/explore-more-run/README.md)
(REL-18).

Flower Festival Run 2027 was published December 31, 2026, with HelloRun's own dates (February 1-28). See
[operations/flower-festival-run](operations/flower-festival-run/README.md) (REL-19).

March Active Quest 2027 was published December 29, 2026. Registration opens
February 22, 2027. See
[the release runbook](operations/active-quest/march-2027-release-runbook.md) (REL-20).

Sakura Strides 2027 (March 1-14) was published December 30, 2026 and is open for
registration. See
[operations/sakura-strides](operations/sakura-strides/README.md) (REL-21).

Women in Motion 2027 (March 2 to 8) was published December 30, 2026 and is open for
registration. See
[operations/women-in-motion](operations/women-in-motion/README.md) (REL-22).

World Strides Challenge (March 15 to 28) was published December 30, 2026 and is open for
registration. See
[operations/world-strides-challenge](operations/world-strides-challenge/README.md) (REL-23).

April Active Quest 2027 was published December 30, 2026. Registration opens
March 25, 2027. See
[the release runbook](operations/active-quest/april-2027-release-runbook.md) (REL-24).

Peace in Motion 2027 (April 1 to 7) was published December 30, 2026 and is open for
registration. See
[operations/peace-in-motion](operations/peace-in-motion/README.md) (REL-25).

Valor Run 2027 (April 3 to 9) was published December 30, 2026 and is open for
registration. See
[operations/valor-run](operations/valor-run/README.md) (REL-26).

Next Generation Run (April 8 to 11) was published December 30, 2026 and is open for
registration. See
[operations/next-generation-run](operations/next-generation-run/README.md) (REL-27).

Run for the Planet 2027 (April 9 to 22) was published December 30, 2026 and is open for
registration. See
[operations/run-for-the-planet](operations/run-for-the-planet/README.md) (REL-28).

Songkran Splash Run 2027 was published December 31, 2026, with HelloRun's own dates (April 10-16). See
[operations/songkran-splash-run](operations/songkran-splash-run/README.md) (REL-29).

May Active Quest 2027 was published December 30, 2026. Registration opens
April 24, 2027. See
[the release runbook](operations/active-quest/may-2027-release-runbook.md) (REL-30).

Manggagawa Run 2027 (May 1 to 7) was published December 30, 2026 and is open for
registration. See
[operations/manggagawa-run](operations/manggagawa-run/README.md) (REL-31).

Miles for Mom 2027 (May 3 to 9) was published December 30, 2026 and is open for
registration. See
[operations/miles-for-mom](operations/miles-for-mom/README.md) (REL-32).

Asia in Motion 2027 (May 28 to June 2) was published December 30, 2026 and is open for
registration. See
[operations/asia-in-motion](operations/asia-in-motion/README.md) (REL-33).

June Active Quest 2027 was published December 30, 2026. Registration opens
May 25, 2027. See
[the release runbook](operations/active-quest/june-2027-release-runbook.md) (REL-34).

One World Run 2027 (June 1 to 14) was published December 30, 2026 and is open for
registration. See
[operations/one-world-run](operations/one-world-run/README.md) (REL-35).

Blue Planet Run 2027 (June 2 to 8) was published December 30, 2026 and is open for
registration. See
[operations/blue-planet-run](operations/blue-planet-run/README.md) (REL-36).

Miles for Dad 2027 (June 14 to 20) was published December 30, 2026 and is open for
registration. See
[operations/miles-for-dad](operations/miles-for-dad/README.md) (REL-37).

July Active Quest 2027 was published December 30, 2026. Registration opens
June 24, 2027. See
[the release runbook](operations/active-quest/july-2027-release-runbook.md) (REL-38).

Cordillera 40 Challenge (July 2 to 15) was published December 30, 2026 and is open for
registration. See
[operations/cordillera-40-challenge](operations/cordillera-40-challenge/README.md) (REL-39).

Run Together 2027 (July 24 to 30) was published December 30, 2026 and is open for
registration. See
[operations/run-together](operations/run-together/README.md) (REL-40).

72727 Run (July 27) was published December 30, 2026 and is open for
registration. See
[operations/72727-run](operations/72727-run/README.md) (REL-41).

August Active Quest 2027 was published December 30, 2026. Registration opens
July 25, 2027. See
[the release runbook](operations/active-quest/august-2027-release-runbook.md) (REL-42).

ASEAN60 Unity Challenge (August 1 to 14) was published December 30, 2026 and is open for
registration. See
[operations/asean60-unity-challenge](operations/asean60-unity-challenge/README.md) (REL-43).

Asia Virtual Relay 2027 (August 12 to 13) was published December 30, 2026 and is open for
registration. See
[operations/asia-virtual-relay](operations/asia-virtual-relay/README.md) (REL-44).

Bayani Run 2027 (August 24 to 30) was published December 30, 2026 and is open for
registration. See
[operations/bayani-run](operations/bayani-run/README.md) (REL-45).

September Active Quest 2027 was published December 30, 2026. Registration opens
August 25, 2027. See
[the release runbook](operations/active-quest/september-2027-release-runbook.md) (REL-46).

Baguio Heritage Run 2027 (September 1 to 7) was published December 30, 2026 and is open for
registration. See
[operations/baguio-heritage-run](operations/baguio-heritage-run/README.md) (REL-47).

Global Endurance Challenge (September 10 to 19) was published December 30, 2026 and is open for
registration. See
[operations/global-endurance-challenge](operations/global-endurance-challenge/README.md) (REL-48).

Explore the World Run 2027 (September 14 to 27) was published December 30, 2026 and is open for
registration. See
[operations/explore-the-world-run](operations/explore-the-world-run/README.md) (REL-49).

Southeast Asia Unity Run (September 18 to 29) was published December 30, 2026 and is open for
registration. See
[operations/southeast-asia-unity-run](operations/southeast-asia-unity-run/README.md) (REL-50).

October Active Quest 2027 was published December 30, 2026. Registration opens
September 24, 2027. See
[the release runbook](operations/active-quest/october-2027-release-runbook.md) (REL-51).

Miles for Teachers 2027 (October 1 to 7) was published December 30, 2026 and is open for
registration. See
[operations/miles-for-teachers](operations/miles-for-teachers/README.md) (REL-52).

Run for the Mind 2027 (October 4 to 10) was published December 30, 2026 and is open for
registration. See
[operations/run-for-the-mind](operations/run-for-the-mind/README.md) (REL-53).

Miles Against Hunger 2027 (October 10 to 16) was published December 30, 2026 and is open for
registration. See
[operations/miles-against-hunger](operations/miles-against-hunger/README.md) (REL-54).

Midnight Run 2027 (October 25 to 31) was published December 30, 2026 and is open for
registration. See
[operations/midnight-run](operations/midnight-run/README.md) (REL-55).

November Active Quest 2027 was published December 30, 2026. Registration opens
October 25, 2027. See
[the release runbook](operations/active-quest/november-2027-release-runbook.md) (REL-56).

Move for Health 2027 (November 8 to 14) was published December 31, 2026 and is open for
registration. See
[operations/move-for-health](operations/move-for-health/README.md) (REL-57).

Katipunan Run 2027 (November 24 to 30) was published December 31, 2026 and is open for
registration. See
[operations/katipunan-run](operations/katipunan-run/README.md) (REL-58).

December Active Quest 2027 was published December 31, 2026. Registration opens
November 24, 2027. See
[the release runbook](operations/active-quest/december-2027-release-runbook.md) (REL-59).

Miles for a Cause 2027 (December 1 to 7) was published December 31, 2026 and is open for
registration. See
[operations/miles-for-a-cause](operations/miles-for-a-cause/README.md) (REL-60).

Movement for All 2027 (December 1 to 14) was published December 31, 2026 and is open for
registration. See
[operations/movement-for-all](operations/movement-for-all/README.md) (REL-61).

Summit Challenge 2027 (December 1 to 14) was published December 31, 2026 and is open for
registration. See
[operations/summit-challenge](operations/summit-challenge/README.md) (REL-62).

Christmas Run 2027 (December 12 to 25) was published December 31, 2026 and is open for
registration. See
[operations/christmas-run](operations/christmas-run/README.md) (REL-63).

Final Miles 2027 (December 31) was published December 31, 2026 and is open for
registration. See
[operations/final-miles](operations/final-miles/README.md) (REL-64).

The 20.26K Year-End Run (December 25-31, 2026) was published on December 30 and passed
signed-out checks; signed-in flows are untested (REL-13).

**Forward priorities and the tracked checklist:** [ROADMAP.md](ROADMAP.md)

**Deploying, verifying or rolling back:** [operations/deployment-runbook.md](operations/deployment-runbook.md)

## Implemented and Repository-Verified

The repository contains implementation and focused automated coverage for the
core platform:

- the admin Run Submissions review modal (December 29) now loads the submission instead of
  staying on "Loading submission…". Merged in PR #102 and covered by DB-free tests. Not
  deployed, and not checked in a real browser;
- a Register again button after a paid registration is cancelled (December 28). It creates a new
  registration at the current price and keeps the cancelled record and its receipt for the
  organizer. Not deployed;
- receipt reading and exact payment time (December 28): choosing a receipt picture fills the
  method, amount, date, time, and reference on the runner's device. The time is required unless
  the runner ticks that the receipt shows none. Organizers see the time and a flag when the
  runner's details differ from the reading. A reading never approves a payment. PDFs are typed
  by hand. Browser-checked locally with one MariBank receipt. Not deployed;
- BPI as a choice on the receipt form and payment review page (December 28), listed in the
  payment tab order: Maya, BPI, GCash, CIMB. Not deployed;
- activities before payment is approved (December 27): runners with a pending payment may add
  them, but they cannot be approved and stay off public leaderboards until it is approved.
  Payment methods are tabs, and runners can no longer send a cancel request. Not deployed;
- a deny-by-default provider policy with Strava connection fixes (December 25): lost
  deauthorization events, needless reconnects, refresh races, and tokens left after account
  deletion. An admin page shows connection counts. No integration was enabled, and COROS
  remains disabled. PR #79 was merged and deployed on December 25 with both provider flags
  off. It has not been tested with a real provider account. See the
  [tracker](implementation/hellorun-integration/15-IMPLEMENTATION-TRACKER.md);
- Screenshot, Link and Sync tabs in Submit Run Result (December 25), behind
  `ACTIVITY_URL_ENABLED=false`. A runner may submit a Strava, Garmin Connect or COROS
  activity link instead of a screenshot, except where the event requires a screenshot. The
  server never opens the link. An organizer opens it and records what it shows, and approval
  is refused until then. Sync is a "Coming soon" placeholder. It is on a local branch, not
  deployed, and no real link from a phone app has been tested;
- activity-file import for run results (December 25), behind
  `ACTIVITY_FILE_IMPORT_ENABLED=false`: runners add a `.FIT` or `.TCX` export from COROS or
  another app, the server stores a summary only, and a person reviews every such entry. It
  is not deployed and has not been tested with a real COROS file. No direct COROS or Strava
  activity sync is available;
- a self-confirmed HelloRun Community badge, claimed from the runner dashboard after
  visiting the Instagram and Facebook pages (December 25). The claim hides the card on
  every device. It is not deployed, and no live claim has been made;
- authentication, account recovery, role-aware access, abuse protection, and
  administrator permission tiers. Password, Google, and email-verification
  auto-login now regenerate the session ID before authenticated state is set;
  focused tests also prove a demoted administrator immediately loses sync-health
  access;
- one validated client-IP resolver now supplies all abuse, rate-limit, consent,
  provider-metadata, blog-view, and audit paths. Raw forwarded-header parsing is
  gone and Cloudflare header trust defaults off pending the deployed origin
  spoof check;
- Lucide and Quill browser assets are pinned and served locally, their former
  CDN origins are removed from CSP, and all 336 view script elements carry a
  response nonce. All legacy event-handler attributes are migrated and
  `script-src-attr 'none'` is enforced; deployed CSP-console verification is
  still pending;
- shared accessible confirm, prompt, and toast primitives replace native
  browser dialogs; declarative handlers replace inline attributes. A static
  inventory covers all 171 same-origin POST forms and caught the repaired
  payment-proof CSRF omission. Deployed keyboard, assistive-technology, and
  no-JavaScript checks remain pending;
- repository CI, Dependabot, syntax/template, non-rewriting format, and
  Markdown-link gates are defined. Local gates pass; GitHub required-check and
  deployment enforcement remain unverified;
- the five BUG-01 persistence/worker defects are repository-fixed: standard
  honor confirmation and treadmill OCR persist, bulk rejection uses a narrow
  not-found fallback, new critical-audit failures replay idempotently, and both
  scheduled blog publishers share an atomic lease claim. Legacy audit failures
  without a payload remain unrecoverable; the owner accepted the documented
  non-reconstruction controls under DEC-02 on October 22;
- event creation and management for virtual, onsite, and hybrid workflows;
- an opt-in reusable race bib generator with three structured template families,
  locally bundled typography, measured text fitting, partner-logo slots, responsive
  creator proofs, optional square social exports, immutable publishing, separate
  release, one shared PNG/PDF renderer, transactional virtual issuance, existing
  on-site assignment reuse, private guest access, hybrid range enforcement, and
  bounded organizer print export. Existing `landscape_v1` designs remain compatible.
  Production 2027k activation and backfill remain operator-controlled and unrun;
- runner registration, payment proof, run-proof and accumulated-activity
  submission, organiser review, results, leaderboards, certificates, and
  achievement badges;
- organiser dashboards, registrant/review queues, bulk actions, event
  promotion, analytics, audit workflows, and running groups;
- event promotion now includes signed email-context unsubscribe, opt-out-aware
  and platform-quota-capped recipient previews, exact-count confirmation,
  atomic same-day duplicate prevention, hardened email URLs/subjects, and
  direct admin/organizer route coverage. Admin campaigns now queue their full
  audience and send up to 20 emails per day in total, split evenly between active
  campaigns, with cancellation. The queue is live, and its first production campaign stopped at
  20 on December 29. The next daily batch, after 9:00 AM December 30, is unconfirmed;
- event scheduling now interprets organizer wall-clock input in Asia/Manila
  independently of the Node process timezone. Critical registration, dashboard,
  history, and confirmation-email times show confirmed runner-local and official
  Manila equivalents; Strava keeps authoritative UTC and source-local evidence
  separately. Historical production timestamp sampling remains pending;
- the Submitted Entries workspace has its completed responsive polish: compact
  summary/filter controls, clear standard/personal-record/challenge identity,
  touch-safe entry actions, distinct empty states, and accessible progressive
  feedback, with ownership and action contracts unchanged;
- organiser onsite operations surfaces added August 7 — race-day check-in
  console, live check-in board, bib assignment with previewed sequential ranges,
  race-kit release, bib scanning, and onsite results entry/approval — built over
  the existing Phase 7 endpoints, which previously had no user interface;
- the onsite participant loop, also August 7 — a runner race pass showing their
  own bib and an opaque encrypted check-in QR, approved onsite results reaching
  rankings/leaderboards/certificates through the existing submission pipeline,
  and organiser-initiated registration cancellation that frees the slot and
  releases the bib;
- atomic race-category capacity reservation, replacing a count-then-insert that
  let two runners take the same last slot;
- revocable bib QR codes, withdrawn on cancellation and bib reassignment, with
  scanning distinguishing withdrawn from unrecognised and unreadable;
- guest registration without an account, with hashed manage/claim links, plus
  organiser walk-in registration at the check-in desk — repaired August 8 and
  verified from its own form in a browser on August 9, which is the check that
  found the defect in the first place — and bulk registrant import
  from a CSV or XLSX — all three sharing one guest path, so a person with no
  HelloRun account can be entered by any route and later claim the entry with a
  verified email;
- results import from a CSV or XLSX with preview-then-commit, and event-scoped
  race-day staff who can be given `check_in`, `race_kit`, or `results` access to a
  single event without touching the global `User.role`; and runner-initiated
  cancellation requests that the organiser reviews rather than auto-cancelling;
- organiser-defined registration questions, added August 8 — a deliberate subset of
  the form-builder spec (short answer, pick from a list, agreement), asked on every
  registration path and included in the registrants export;
- onsite results for participants without an account, August 8 — a marshal-recorded
  finish time now ranks and reaches the leaderboard, with the certificate and badges
  issued when the registration is claimed with a verified email (migration `025`);
- race-category capacity enforced for the first time, August 8 — the identifier
  fix also repairs the accumulated-challenge target, the minimum submission
  distance and the slot release on cancellation, which all matched the same slug;
- registration transfers, added August 8 — emailed invite, recipient signs their own
  waiver, organiser approval by default, reissued bib QR, and a policy that moves the
  person without touching any payment;
- per-size race-kit stock, added August 8 — sizes chosen at registration by every
  route, atomic claim at the kit table, substitution recorded, and stock returned
  when a registration is cancelled; releasing a kit no longer blanks the
  registration's Postgres shadow row, which had been removing the runner's bib and
  check-in from the race-day console (fixed August 10);
- a waitlist for full categories, added August 8 — joining, organiser-managed and
  automatic promotion, offers that hold a real slot and expire, and a worker that
  passes a lapsed slot to the next person in line;
- deploy and test guards added August 8 — `/healthz` reports the running commit,
  the tessdata download cannot fail or hang an install, and `npm test` refuses to
  run database-touching suites against a non-local database;
- shop, cart, registration add-ons, platform merchandise, reporting, and
  settings;
- blog authoring/moderation, scheduled publishing, community comments,
  editorial content, policies, contact, FAQ, consent, and AdSense-related
  crawl/content support;
- responsive runner, organiser, administrator, event-discovery, policy, and
  public-content refinements committed through July 29;
- session-based organizer and runner workspaces, including verified-organizer
  participation in any event, their own included, with reviewing your own
  submission or payment proof as the one remaining conflict-of-interest guard
  (September 14 — replaced the former blanket own-event participation ban);
- organiser self-participation, audited September 16 — organisers and co-organisers can
  register, upload and submit end to end, including on events they manage; reviewing your
  own entry is permitted and recorded as `submission.self_reviewed` rather than blocked,
  which previously deadlocked a sole organiser; admins remain excluded from participating
  by design; payment-proof self-approval remains blocked;
- approved-entry reversal, added September 16 — a dedicated approved-entries page for
  organisers, co-organisers and admins, where an approval can be reversed to rejected;
  the reversal revokes any issued certificate, withdraws badges earned off the entry
  (restoring them if it is approved again), deletes the published ranking row and flushes
  the leaderboard cache, under its own audit action;
- status decisions on the per-runner submissions page, added September 20 — organisers,
  co-organisers and admins can approve, reject or reverse an entry without leaving the page.
  Pending entries offer Approve and Reject, approved entries offer Reject approval (the
  existing reversal, which also revokes the certificate, withdraws badges and ranking, and
  notifies the runner) with a quick-reason dropdown and an optional note, and rejected
  entries offer Approve again. Approving still requires the
  full proof checklist and rejecting a reason, because it calls the same review services;
  each decision is audited and the runner is notified as on the review page;
- per-event submission review mode, added September 20 — organisers choose on the event
  create and edit forms how run submissions are reviewed: "Reviewed and validated by
  HelloRun" (default; entries that pass the checks are auto-approved, anything flagged
  waits) or "I review every submission" (nothing is auto-approved, Strava syncs included).
  It applies to new submissions only, events created before it default to system
  validation, validation still runs and its signals are shown to the reviewer, and runner
  submit messages follow the event's mode;
- per-runner submissions page and organizer value corrections, added September 20 —
  a "Submissions" button on each registrants row (also linked from the individual review
  page and the run-proof queue) opens every entry one runner submitted for the event,
  standard and accumulated. Organisers, co-organisers and admins can correct an entry's
  distance, elapsed time, run date, location, activity type, elevation gain, steps and
  tracking app or device on any status (reason required; steps and device stay required
  where the event requires them, and OCR mismatch warnings are recomputed from the
  corrected values); the runner is notified by email and in-app, each correction is audit-logged
  as `submission.values_corrected` and kept as before/after history on the entry, and an
  approved entry's ranking, leaderboard cache, certificate (standard) or challenge
  progress (accumulated) are recalculated, and value-dependent badges follow the
  corrected values in both directions (lifetime distance milestones and the corrected
  runner's rank badges are revoked or restored, accumulated challenge badges are
  refreshed); per-entry badges depend only on status and category and are unaffected.
  Rank badges of runners displaced by someone else's entry are not revoked, as before;
- run-proof review queue redesign, September 20 — responsive desktop, tablet and phone
  layouts with visible validation signals, moved to a dedicated scoped stylesheet;
- post-signup registration edits, added September 15 — organisers and co-organisers
  change a registrant's leaderboard choice, contact snapshot and name from the
  registrants page (reason required, audited, runner notified), and runners change
  their own leaderboard choice and event contact details from their registrations
  page; both flush the cached leaderboard;
- the reusable `@hellorun/threaded-comments` package and HelloRun blog
  integration.
- Active Quest series and immutable templates, deterministic Manila schedules,
  draft generation, full-administrator controls, selected-category rewards,
  reusable certificates, public series pages, aggregate analytics, finalized
  streak achievements, and a fail-closed scheduler. Migration 028, release
  assets, verification commands, and focused tests are present at `a30bfdb`.

Repository verification means the implementation and its recorded focused
tests exist. It does not imply that every workflow has been exercised against
production services.

- The October–December editorial calendar was reconciled read-only against production
  on October 20. All 47 planned slugs exist: ten due records are published and 37 are
  scheduled on their canonical future dates. All are publication-eligible, every one of
  the 38 health/safety records passes its review gates, metadata is present, and the
  101-article/1,041-link repository audit has zero failures. All remain deliberately
  `noindex` pending separate expert/value indexing review. See the
  [calendar audit](analysis/2026-10-20/editorial-calendar-audit.md); final scheduler
  confirmation remains time-gated through December 31 under `CONTENT-01`.

- The October 20 production time audit compared five Mongo/Postgres instants for every
  active non-personal event. Ten events match completely; CNS Move More has stale shadow
  values for registration open, registration close, and final submission deadline. No
  value was changed pending organiser confirmation. The same review fixed Manila-midnight
  birth-date validation and server-local age calculation, with 29 new/related focused
  cases passing. See the [timezone audit](analysis/2026-10-20/production-timezone-audit.md).

## Implemented, Production or Live Verification Pending

- **PWA install guide article (January 2, 2027).** Article, assets and install button
  are ready to merge, with DB-free and isolated browser checks. Deployment, publication,
  indexing review and real-device install checks are pending. See the
  [release record](implementation/pwa-blog-guide.md).
- **Reusable shipping address (December 27, 2026).** Runners can save one optional
  shipping address on `/runner/profile`, and shop checkout uses it. DB-free tests cover
  validation, profile save and removal, checkout, and the order's own address copy.
  Browser checks, publication of the updated Privacy and Data Usage policies, and
  deployment are pending (`SHOP-ADDR-01`).
- **2027k HelloRun Challenge is published in production (November 23, 2026, 3:53:10 PM
  Manila) and is taking registrations.** Event `6b03f0e6828e10075486eb83`
  (reference `2HC-262311`) was created from `main` at `776a790`. It is live at
  <https://hellorun.online/events/2027k-hellorun-challenge>. A read-only count on
  December 24, 2026 found five registrations, all confirmed with distance `2027K`. The
  December 24 deployment includes `776a790`, and the bundle preview card is visible
  signed out. The treadmill-proof and badge-form fixes shipped in that build but have not
  been exercised in production.
- **2027k card and signup clarity fixes are deployed (December 24, 2026).** Signed-out
  checks after deploying `8a7da8e` show "Jan 1–Dec 31, 2027" and "2,027 km" on the listing
  card, and the corrected event-page copy. The email-signup return path is not yet verified
  in production: no account had been created since the deployment when checked that
  evening. Tracked as `EVT-CLARITY-01`.
- **New 2027k challenge copy is published (December 25, 2026).** The live page was checked
  signed out. It says "join free" and must change before an entry fee starts.
- **2027k merch is on sale (December 27, 2026).** The four packages and the payment methods were
  loaded into production on December 25, and the owner started sales on December 27. The merch
  checkbox on the registration form is deployed. No test payment is recorded yet.
- **Versioned CSS and JavaScript addresses are repository-complete and not deployed.** (December 27)
  After the December 27 deploy, Cloudflare kept serving old stylesheets, which showed badge images at
  full size on the runner profile. Until this is deployed, purge the Cloudflare cache after a deploy.
- **One share menu with Instagram is repository-complete and not deployed.** (December 27)
  Badges, collections, runner profiles, certificates, events, and articles share the same seven
  options and a ready-made image. It was browser-checked locally. Sharing into the Instagram app
  must be checked on a real phone after deployment.
- **Artwork for the 16 badges HelloRun itself awards is repository-complete and not deployed.**
- **The badge image size fix and the password step for the screenshot reader setting, both on the
  runner profile, are repository-complete and not deployed.**
- **The three-column merch item with a photo viewer is repository-complete and not deployed.** It
  covers the merch choice on the registration form.
- **The compact shipping form with postal code lookup is repository-complete and not deployed.**
  It covers merch at registration and merch added later.
- **The Merch sales card on the event's Manage page is repository-complete and not deployed.** It
  replaces the switch in Payment Proof Review.
- **The shirt size chart is repository-complete and not deployed.** It covers XS to XL with the
  owner's proposed measurements, which the supplier has not confirmed.
- **2027k "Coming soon" merch preview is deployed and not published.** It lists the
  Challenger shirt, medal, and bundle with prices and shipping times, and replaces the
  old product photos. Publish it with `src/scripts/update-2027k-copy.js` after the next deploy.
- **Guest and waitlist registration fixes are deployed (December 27, 2026) and not
  yet checked on the live site.** Offers work with guest entry off, guests can choose a package, pay, and upload a
  receipt from their private link, and a cancelled entry no longer blocks a new one. 2027k is
  not affected: guest entry is off and it has no slot limit.
- **New 2027k medal, participant shirt, and finisher shirt artwork is prepared, not published
  (December 27, 2026).** Finisher items go only to verified finishers; other
  medal and bundle buyers receive the participant shirt. The owner approved the photos as
  they are; the printed shirts must read "ONE YEAR", not "DNE YEAR". The organizer shipping list must follow this rule.
- **2027k hero photo is repository-complete and not deployed.** The event page shows a
  text-free sunrise photo, placed above the title on phones. After deploying,
  `src/scripts/update-2027k-copy.js` uploads it and clears the saved short name, which hides
  "Cover 2,027 km in 2027" on the live page. Other events keep the banner background.
- **2027k campaign artwork is published; 2026k artwork is prepared, not published
  (December 24, 2026).** `src/scripts/update-challenge-media.js --only 2027k --apply`
  replaced the 2027k banner and poster, added its link preview, and repaired its guide line
  breaks. The live files match `docs/campaigns/2027k-launch/` by checksum. The 2026k images
  in `docs/campaigns/2026k-final-push/` await the owner's finisher-medal decision. The event
  editor fix that stops Markdown guides from collapsing is deployed. Tracked as
  `EVT-MEDIA-01`.
- **Pricing and receipt foundations (`PRICE-01`, Phase 1) are deployed (December 24, 2026).**
  New payment receipts are saved with an in-app address that only the uploader, an
  administrator, or a reviewer of that event can open, in the bucket named by
  `PAYMENT_RECEIPT_R2_BUCKET`. The first real upload to that bucket is not yet confirmed.
  Receipts uploaded earlier keep their public address until
  `src/scripts/move-payment-receipts-private.js` is applied.
- **Registration packages and the runner payment page (`PRICE-01`, Phase 2) are
  deployed.** Runners can choose a package, size, and Philippine address, then pay from a
  private page. 2027k uses them.
- **Registration emails and unpaid orders (`PRICE-01`, Phase 3b) are repository-complete and
  not deployed.** A runner who owes a payment gets payment steps instead of a confirmation.
  Events can remind runners after 24 hours and close unpaid orders after 72 hours; this is
  off by default. The saved live settings keep the confirmation and payment-approved emails
  off until an administrator turns them on. No real email was sent in testing.
- **Merch after registering and merch offers (`PRICE-01`, Phase 3c) are repository-complete
  and not deployed.** A registered runner can add a shipped package and pay the difference.
  The offer appears in the confirmation email, with one follow-up after three days. It is off
  for every event. Real email delivery is not tested.
- **Payment verification (`PRICE-01`, Phase 3a) is repository-complete and not deployed.**
  Approving any registration payment now requires the amount and reference seen in the
  receiving account. One transfer reference cannot confirm two payments, bulk approval is
  removed, and an event can let co-organizers check receipts while only the owner confirms
  them. The routine is in `docs/operations/payment-verification.md`. Order expiry, refund
  records, upgrades, and the organizer shipping list are not built.

- **2027k HelloRun Challenge build record (November 23, 2026).**
  The free worldwide 2,027 km challenge is defined in
  `src/content/events/2027k-hellorun-challenge.js` and created by
  `src/scripts/create-2027k-hellorun-challenge.js`. Registration opens at publication.
  Activity runs January 1 to December 31, 2027 (Manila), and proof closes January 14,
  2028. On the isolated stack the script published the event with its certificate
  template, 13 badges and media. A seed runner then registered for free through the
  real form: confirmed, `2027K`, no package or payment step. The event also gained a
  reusable `finisherMerchandise` preview card (₱1,099 bundle, no order action), and
  BUG-SRB-01 is fixed. Production publication and the live registration check are
  tracked as `EVT-2027K`. Bundle ordering is `SHOP-FIN-01`.

- **The event page landing layout (Phases A and B) is repository-complete and
  not deployed.** Phase B adds organiser-editable fields: a hero tagline,
  authored FAQs, and one photo per registration package. The Phase B upload
  route needs a supervised check with R2 configured. The November 22 isolated
  verification passed: integration 547/547 on this change set, and a browser
  check at 320 to 1280px with no overflow. It was finished on November 22 on `feat/event-experience-v2`.
  The public event page now has:
  - a goal subtitle and one-line tagline in the hero
  - a three-date key-dates strip
  - icon steps
  - a consolidated finisher-rewards section with bundle cards
  - generated FAQs

  DB-free unit tests pass. A browser check at 320–1280px on free accumulated,
  paid onsite, hybrid, ended, registered, restricted, and organiser preview
  states is still pending. See `UX-03` for that check.

- **Active Quest is publicly launched but not fully verified.** A November 15
  read-only check found the [November event](https://hellorun.online/events/november-active-quest-2026)
  published with registration open through November 22, activity dates of
  November 1–30, proof submission through December 14, six distance categories,
  and public reward artwork. Read-only database verification also proves
  migrations 027/028 are recorded and all 12 authoritative events have Postgres
  shadows. The deployed SHA, backup evidence, flag history, administrator audit
  records, and December reward and certificate finalization remain unverified.
  `REL-11` owns those checks.

  January Active Quest 2027 was published December 29, 2026 at 1:06 PM Asia/Manila
  through the existing generator and full-admin approval application services,
  with the configured full administrator and approved organizer verified first.
  Event `6b333fc0c6595d8d87be0552` uses frozen template version 2, six free
  categories, 19 badge definitions and active certificate template
  `6b333fc0c6595d8d87be055b`. Registration is open through January 22; activities
  count January 1–31, 2027; proofs close February 14, all Asia/Manila.
  The live detail, listing, 2027 archive, sitemap and leaderboard passed. Exact
  title, tagline, canonical and social metadata were verified on the served page.
  Signed-out registration redirects to login as expected. Live Chromium checks
  at 390 and 1440 px found no horizontal overflow or JavaScript errors. Repeated
  generation returned the same edition without creating another event. Generation,
  submission, publication and sitemap-inclusion audit records were verified.
  No schema, feature flags, other events or participant activity records were changed.
  The served build SHA remains unreported by `/healthz`; source deployment identity
  and post-deadline finisher issuance remain separate verification items under `REL-11`.
  Node 22 preparation validation passed 233 DB-free tests, repository syntax
  and format checks, Markdown audit and ten approved asset checks. Eight local
  Chromium detail/registration views at 320, 390, 768 and 1440 px showed no
  horizontal overflow or JavaScript errors; all six free categories were selectable.
  Synthetic checks do not establish live activity processing or final reward issuance.
  See the
  [January release runbook](operations/active-quest/january-2027-release-runbook.md).

- Platform-aware OCR, optional activity-link review, immutable extraction history,
  reviewer-labelled training samples, dataset snapshots, manually initiated training,
  model activation/rollback, reminders, analytics, and research export are merged into
  `main` as of October 19. The follow-up notice-and-objection training basis and guarded
  historical backfill are also merged. Every feature flag remains off by default, no
  production rollout has occurred, no real-screenshot accuracy baseline exists, the
  policy drafts still need legal review/publication, and native training tools have not
  been installed on the host. Repository completion must not be read as accuracy or
  deployment evidence. See
  [`plans/platform-improvement/ocr-platform-aware/implementation-progress.md`](plans/platform-improvement/ocr-platform-aware/implementation-progress.md)
  and the canonical rollout task `REL-03` in [ROADMAP.md](ROADMAP.md).

- Review decision history is repository-complete (October 15): an append-only
  `ReviewDecision` collection records every run-proof, accumulated-activity and
  payment-proof decision with its evidence snapshot, and run-proof `rejectionCode` /
  `manualReviewChecklist` are now actually persisted. On October 20 an isolated MongoDB
  integration wrote and read the decision evidence and persisted a rejected submission's
  code and reason. Not deployed; decisions made before deployment have no history rows.
- Linked-entry review is repository-complete (October 15): a manual approve or reject on
  one entry of a multi-event submission applies to every linked entry still awaiting
  review, across organisers and accumulated challenges, and is recorded with
  `ReviewDecision.linkedFrom`. The October 20 isolated integration wrote a source decision
  plus linked standard and accumulated decisions, verified both references, and confirmed
  that the source stayed independent. A supervised deployed workflow remains pending.
- The private Strava viewer launch implementation is repository-complete behind
  `STRAVA_PRIVATE_VIEWER_ENABLED=false`: owner-only on-demand activity viewing,
  production readiness checks, explicit consent copy, official connection branding,
  durable deletion confirmation, crash-recoverable webhook/revocation queues, and
  webhook subscription tooling. Official event submission remains hard-blocked.
  Commit `6e76cec34cfea872ea691d1d860741d241adb7da` was deployed disabled through
  HelloDeploy release 11 on October 9. Public `/readyz` reports Mongo ready, Redis not
  configured, and the Strava viewer disabled; the event-submission endpoint remains
  HTTP 403. Privacy Policy v1.8 and Data Usage Policy v1.3 are live and their Strava
  deletion-confirmation language was verified. The production remediation dry run
  recorded target fingerprint `6c5d9cb2d01a8b1e`, 10 accumulated records, 3
  connections, 1 affected user, 1 event, and 1 duplicate-athlete group. Remediation
  apply remains blocked pending explicit maintenance/backup approval, and Strava's
  subscription API returns HTTP 403 for the configured application credentials, so
  webhook registration, enablement, and supervised OAuth/deauthorization smoke tests
  are still required. HelloDeploy release 10 built but failed activation after a local
  development worker consumed the production job without Docker permission; pausing
  that worker allowed release 11 to complete, and it was then resumed. See
  [`implementation/private-strava-viewer-launch.md`](implementation/private-strava-viewer-launch.md).

- Verify the installable PWA added October 3 after deploy:
  - `/sw.js` now returns browser and CDN `no-store` with Cloudflare `BYPASS`.
    The cache-header gate is complete; device install/update behavior remains.
  - Chrome on Android shows **Install HelloRun** and installs the app.
  - iPhone Safari shows Add to Home Screen guidance and no native prompt.
  - The installed app hides the install control.
  - A second deploy surfaces the update prompt.
  - Registration, payment-proof and run-proof POSTs still reach the network.
  Remaining navigation and responsive work is tracked in
  [`plans/platform-improvement/ui-pwa-follow-ups.md`](plans/platform-improvement/ui-pwa-follow-ups.md).

The organiser race-day chain — walk-in, bib, check-in, kit release, result
record and approve, and cancellation — was walked through its own interfaces on
August 9 and is no longer on this list. It was checked against a **local server
on the current commit**, not against production, and not on a phone; both of
those remain open below.

- Validate runner, organiser, and administrator workflows on deployed phone,
  tablet, and desktop layouts, including weak-connectivity onsite behavior.
- Verify organiser onboarding with a real ID OCR upload, restricted paid-event
  gating, and trusted-organiser auto-publishing.
- The isolated administrator export, mutation-limit, permission-tier,
  submission, and OCR gates are complete. The final results were 527/527
  integration tests, 46/46 guarded OCR tests, and 2,486/2,486 unit tests. The
  named-volume reset/reseed left zero sync-failure or dead-letter rows. See the
  [baseline report](analysis/2026-10-20/isolated-integration-baseline.md).
- Confirm certificate, accumulated-challenge reconciliation, upload, policy,
  email, queue, Redis, and worker behavior in the deployed environment.
- Confirm the July public, runner, organiser, policy, blog, running-group, and
  proof-review refinements through supervised browser smoke tests.
- Apply and audit the additive step-competition migration and legacy backfill,
  run the step-only and legacy accumulated-distance smoke workflows, then
  enable `FEATURE_STEP_COMPETITIONS_ENABLED`. The repository implementation is
  complete and the flag is off by default. The write boundary now also rejects
  attempts to introduce step settings while disabled; existing step events retain
  their stored configuration when edited.


## Operational Work Pending

- **Active Quest private and post-event verification remains pending.** Preserve
  the live event and its history. Record the exact deployed SHA, approved backup
  and migration evidence, flag and administrator audit history, then verify badge
  and certificate finalization after the December deadlines. See the
  [runbook](operations/active-quest/november-2026-release-runbook.md) and `REL-11`.

- **Production Supabase Data API lockdown is applied but verification remains.**
  The November 15 read-only reconciliation found migration 027 recorded on
  October 29, RLS enabled on 36/36 public tables, `security_invoker` on 13/13
  views, no `anon`/`authenticated` table grants, and successful application-role
  reads. Migration 027 must not be reapplied. External Data API denial,
  Security Advisor, application smoke, and the original backup/rollback record
  remain pending; see the [baseline](analysis/2026-11-15/security-reliability-baseline.md).

- **October Active Run artwork remains unapplied.** The October 20 production dry run
  found the intended event, certificate template, and existing four CDN assets without
  mutating them. Dimension-normalized pixel comparisons show the live banner, poster,
  logo, and badge are not the committed replacements. `REL-09` therefore still requires
  an approved apply followed by public event, badge, and certificate visual checks.
- **Approved-organiser role reconciliation is complete.** The October 20 production
  dry run found zero accounts with `role: runner` and `organizerStatus: approved`, so no
  role writes or audit events were needed. All three focused role-transition cases pass.

- **PostgreSQL removal candidates are retained.** Production has 13
  public views: two are runtime onsite dependencies and 11 have no repository runtime
  consumer. The 11 candidates have no database dependents or retained statement calls;
  `shop_platform_fees` is empty with no foreign keys or runtime source reference. This
  cannot rule out dormant saved SQL, BI, dashboard, or ad-hoc consumers. On October 27
  the owner chose indefinite retention for all 12 candidates; no removal migration will
  be created and no object was dropped. Any future removal proposal must reopen the full
  external-consumer inventory. See the
  [consumer inventory](analysis/2026-10-20/postgres-object-consumer-inventory.md).

- **Fixture-account quarantine is selected and dry-run verified.** The October 27
  Mongo-only refresh found 102 active non-admin `@example.com` accounts, 38 test-data
  events, 70 fixture-only registrations, one fixture submission, and no real or guest
  participant. Five blogs remain, including one published, with five referenced assets.
  The reversible migration suspends accounts and archives blogs while preserving all
  records and R2 assets. Apply remains blocked because the full cross-store refresh hit
  Supabase DNS failure and a current MongoDB backup is not yet recorded. No production
  record changed; see the
  [fixture audit](analysis/2026-10-20/production-placeholder-user-audit.md).

- **Critical audit history has an unrecoverable coverage gap.** The malformed service
  insert was fixed on August 7, but the production ledger is not simply empty before
  then: 344 of 908 current rows carry earlier event dates. Three known legacy failures
  remain dead letters, and the total missing population is unknowable because neither
  deployment history nor every failed attempt was durably retained. Synthesizing actor,
  before-state, or timestamps would invent evidence. The October 20 review also fixed
  string-encoded retry context and verified the real failure-writer-to-worker path in
  isolation. On October 22 the owner accepted the prepared
  [decision record](analysis/2026-10-20/critical-audit-history-gap.md): no synthetic
  history, retention of the three dead letters, continued disclosure of the gap, and
  incident handling for new unresolved failures. Deployment remains tracked separately.

- **Residual shadow gaps are retained orphaned evidence, not sync faults.** The October 20 read-only
  refresh found 88 current onsite registrations; all reference unavailable events (48
  hard-missing and 40 soft-deleted). Across 1,076 single-activity and 1,325 accumulated
  submissions, 1,116 have an unavailable runner, event, or registration reference;
  every submission still resolves to a registration. The older August population has
  therefore been superseded by the [current count audit](analysis/2026-10-20/production-mongo-orphan-audit.md).
  On October 27 the owner chose retain-in-place: no source row, shadow row, or proof
  object is deleted, reconstructed, or relinked. Operator queues already require
  accessible events. OCR, shadow, and step-default backfills now exclude unavailable
  references while retaining legitimate guest rows. A future disposal proposal requires
  a new decision, current exact manifest, cross-store/R2 plan, and recoverable backup.
- **Step-competition production verification is still outstanding.** On October 20 the
  isolated database was audited: migration `022` is recorded, every expected PostgreSQL
  column has the intended nullability, and a real MongoDB legacy row passed dry-run,
  explicit apply, and repeat-apply idempotence checks. The operator command now defaults
  to dry-run and requires the separate `:apply` command to mutate. Seventy isolated
  form/backfill/submission cases and 87 step/UI cases pass. Production backfill output,
  supervised step-only and legacy browser workflows, flag enablement, and monitoring
  remain pending under `REL-06`.


- ~~Deploy `b70b50d` (guest event-page 500).~~ **Resolved August 7.** It shipped with
  the onsite merge; a signed-out request to a real event URL now returns `HTTP 200`,
  verified against production.
- ~~Production was fully down — `502` on every route, including `/healthz` and
  `/readyz`.~~ **Resolved August 10.** `hellorun`'s `.env` `PORT` had drifted to
  `3000`; nginx's live config for this site proxies to `3002`, and `3000` was
  already held by an unrelated app (`hellotasks`) on the same host, so `hellorun`
  crash-looped on `EADDRINUSE` for 600+ PM2 restarts. Fixed by correcting `PORT`
  and restarting only the `hellorun` process; `/healthz`, `/readyz`, and a spread
  of public pages verified live afterward. This also corrected a standing
  documentation error: this document and
  [the deployment runbook](operations/deployment-runbook.md) previously described
  Render hosting. That August topology was later replaced by a HelloDeploy-managed
  container behind nginx and the Cloudflare Tunnel; Render remains the unverified
  backup origin.
- **Current deployment evidence is incomplete (November 15).** Public `/healthz`
  and `/readyz` return HTTP 200, Mongo is ready, Redis is not configured, and the
  Strava viewer is disabled. The response includes
  `x-hellodeploy-route: hellorun.online`, confirming the HelloDeploy primary, but
  `/healthz` reports both `commit` and `commitShort` as `unknown`. The currently
  served revision therefore cannot be verified from the application until build
  metadata is supplied to the container and a new release is checked. See
  [the deployment runbook](operations/deployment-runbook.md#2-verifying-a-deploy-actually-landed).
- **Served-commit capture is repository-complete.** The install hook now records the
  checked-out SHA, branch, and build time into an ignored image artifact before runtime
  `.git` can disappear. `/healthz` reads environment metadata first, then that captured
  artifact, then development `.git`. Seventeen deploy-hygiene cases and a local capture
  of `0c1fd86` pass. Production remains `unknown` until this revision is deployed and
  verified, so `OPS-01` is still in progress rather than complete.
- **Public CSP and vendored assets now match repository hardening.** The
  November 15 homepage response uses a per-response nonce and
  `script-src-attr 'none'`; vendored Lucide and Quill assets return HTTP 200.
  Browser-console and CSP-report checks still gate `SEC-03`. See the
  [baseline](analysis/2026-11-15/security-reliability-baseline.md).
- **October Active Run 2026 artwork swap.** The event went live on October 3 with a
  banner and poster derived from the September artwork. Replacement artwork is
  committed; run `npm run event:update-october-active-run-2026-artwork -- --apply` to
  publish it to the live event and its badges.
- Deploy the current revision and complete the AdSense crawl/review procedure.
- Configure and verify production Redis plus Cloudflare Tunnel/nginx client-IP
  handling.
- The isolated loopback MongoDB/PostgreSQL development tier, deterministic seed,
  reset workflow, and strengthened boot/test guards were completed October 20.
  See the [environment runbook](operations/isolated-development.md). `OPS-06`
  is complete; provider-backed restore and deployed verification remain separate
  blocked or verification-pending tasks.
- The two narrowly identified `purge.runner` / `purge.organizer` placeholder users are
  already absent from both production stores; `DEC-04` closed without mutation. A
  separate November 15 cross-store audit finds the same 102 active non-admin
  `@example.com` fixture accounts, reviewed event/registration/submission/blog
  counts, zero non-fixture participant impact, and zero linked PostgreSQL rows.
  Reversible quarantine is selected under `DEC-07`; current backup evidence still
  gates apply. See the
  [baseline](analysis/2026-11-15/security-reliability-baseline.md).
- Verify backup/restore and graceful-deployment procedures.

## Active Engineering Follow-Up

The canonical backlog is [ROADMAP.md](ROADMAP.md). Detailed engineering and
rollout context is indexed by
[`plans/platform-improvement/README.md`](plans/platform-improvement/README.md).
Open themes include:

- remaining process and environment safety-net checks;
- CQ-3 organiser authorization-chain unification is repository-complete across
  event-scoped participant and proof-review routes; supervised deployed
  200/403/404 runtime verification remains;
- request-path and asset efficiency work that depends on measurement;
- server-spawning test open-handle investigation;
- platform-aware OCR, activity verification and training: Phases 0–6 plus the
  notice-and-objection/backfill follow-up are merged and repository-verified on
  `main` (not deployed; every feature flag defaults off). No accuracy has been
  measured on labelled real screenshots, no real Tesseract training run has
  happened (tools not installed; host change needs approval), and rollback has
  not been rehearsed in staging (none exists). See
  [`plans/platform-improvement/ocr-platform-aware/implementation-progress.md`](plans/platform-improvement/ocr-platform-aware/implementation-progress.md);
- residual event-promotion delivery/unsubscribe refinements listed in
  [`plans/platform-improvement/event-promotion-follow-ups.md`](plans/platform-improvement/event-promotion-follow-ups.md).

## Backlog

- Advanced platform analytics and reporting beyond the implemented baseline.
- Mobile-app integration after the web workflows and operational safeguards
  are stable.

## Historical Status

The former detailed completion table is preserved at
[`archive/status/status-through-2026-07-15.md`](archive/status/status-through-2026-07-15.md).
Implementation history after that date is summarized in
[`changelog/2026-07-july.md`](changelog/2026-07-july.md).

## Documentation Reconciliation Verification

On November 15, 2026, the Markdown corpus was re-audited and migrated into
canonical `reference/`, `plans/`, `implementation/`, `operations/`, `analysis/`,
and `archive/` ownership. One hundred eighteen tracked documents moved with
permanent compatibility pointers. Sixteen byte-preserved source-pack files moved
outside `docs/`. The dated evidence is in the
[documentation audit](analysis/2026-11-15/documentation-audit.md).

On October 19, 2026:

- all 262 Markdown files were reviewed under the canonical ownership rules;
- ROADMAP became the sole detailed backlog, with every incomplete task assigned
  a priority, phase, dependency, state, and completion-evidence requirement;
- every file containing unchecked task boxes was classified as active,
  verification-only, deferred, historical, or an acceptance example;
- the superseded June review and PWA pack moved into the existing archive
  taxonomy, and `docs/to do/` was removed; and
- the repository-wide Markdown audit found zero broken relative links, files
  without exactly one H1, unbalanced code fences, or heading-level jumps.

Application tests were not rerun for the October 19 documentation-only
reconciliation; no application code, route, schema, or runtime policy source
changed in that reconciliation. On October 20, the new isolated tier ran the
focused guard tests, the final 527/527 integration gate, the 46/46 OCR gate,
and the 2,486/2,486 unit gate described above.

After the October 20 implementation and audit follow-ups, the expanded DB-free
unit gate passed 2,524/2,524 in 720.1 seconds. The final October 22 candidate
also passed 545/545 isolated integration tests in 1,014.8 seconds and 46/46
isolated OCR tests in 58.0 seconds. The eight files whose source assertions were
synchronized with the nonce, shared-middleware, status-copy, image-fallback,
and client-IP changes also pass as a focused 134/134 group. The earlier 2,486
unit and 527 integration totals remain the evidence for the original
isolated-environment baseline at the time it was recorded. The final reset
left only deterministic seed data, zero registrations/submissions or sync
failures, and no OCR collections.

GitHub delivery controls are complete as of October 27. PR #19 merged the
repository gate, and the resulting `main` run passed. Branch protection now
requires an up-to-date `verify` check and a pull request, applies to
administrators, blocks force pushes and deletion, and requires resolved
conversations. Controlled PR #27 failed on deliberate invalid syntax at
`5e18c86` and reported `BLOCKED`; recovery commit `3660f5f` passed and restored
`CLEAN`. The proof PR closed without merging its temporary content. See the
[GitHub controls audit](analysis/2026-10-20/github-delivery-controls-audit.md).

After adding the isolated-environment runbook, test evidence, and calendar audit on October 20,
the same Markdown audit passed across all 265 Markdown files: one H1 per file,
balanced fences, no heading-level jumps, and zero broken relative links. Root-
relative application routes were checked as web paths rather than filesystem
links.

On July 31, 2026:

- the repository-wide Markdown audit found no missing H1 titles, unbalanced
  fences, heading-level jumps, exact duplicate documents, or broken relative
  links;
- the focused event-promotion documentation consumer test passed 9/9;
- the DB-free unit suite passed 933/933;
- no live-database integration suite was run.
