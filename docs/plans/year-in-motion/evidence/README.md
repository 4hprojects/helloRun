# Year in Motion review evidence

December 31: [personalized recap release and current evidence](../personalized-recap.md)
supersede earlier fixed-story/share contracts. Historical test records below retain
their original tested revisions. Deployment remains pending.
See the synthetic [recap browser and QR checks](recap-browser-checks.json).

December 31 follow-up: [walking and badge correction](../activity-coverage-fix.md)
records 43 focused units, 18 isolated integrations and nine mixed-activity Chromium
checks. New synthetic artifacts stay under ignored tmp; the historical files below
were not overwritten. This correction remains pending deployment.


## Evidence boundary — December 30, 2026

The visual/browser/benchmark artifacts below are historical local synthetic proof.
They are not fresh screenshots of production or proof of production capacity.
Owner-reported physical Safari and human screen-reader checks were confirmed
December 29; the original automated AT-SPI block remains a historical tool result.
For actual live observations and remaining acceptance, see the
[activation record](../production-activation.md) and [implementation matrix](../implementation-matrix.md).
Current status and priorities remain in [STATUS](../../../STATUS.md) and
[ROADMAP](../../../ROADMAP.md). Do not infer approval or activation state from the
older local-only paragraphs below.

## Historical review package


Exact commands, results and corrected failures: [verification record](validation.md).

All artifacts use invented fixtures and local services. No production runner data,
connected provider activity, credentials, or persistent personal recap is included.
The supplied reference PNG remains design-only.

## Visual and interaction proof

- Dashboard: [desktop](dashboard-1440.png), [320px](dashboard-320.png),
  [200% text](dashboard-320-zoom200.png).
- Recap: [desktop](recap-1440.png), [320px](recap-320.png),
  [200% text](recap-320-zoom200.png).
- Studio: [desktop](studio-1440.png), [320px](studio-320.png),
  [200% text](studio-320-zoom200.png).
- PNG downloads: [1080 square](square.png), [1080 × 1350](portrait.png),
  [1080 × 1920](story.png), [1200 × 630](landscape.png).

[Browser results](browser-checks.json) record 15 Chromium scenarios across 320, 390,
768 and 1440 CSS pixels, plus 200% text. Tests require zero horizontal overflow,
reduced-motion preference, keyboard recap navigation/replay and ready Studio previews.
An early run exposed Studio grid/table minimum widths and footer link wrapping at
200% text; scoped CSS fixes passed the rerun. Screenshots are viewport captures.
Physical Safari/devices and human assistive-technology usability remain activation checks.

[Firefox results](firefox-checks.json) add 15 native WebDriver BiDi scenarios with
the same widths and text resizing, reduced motion, ready previews and keyboard
navigation. Example captures: [dashboard](firefox-dashboard-320.png),
[recap](firefox-recap-320.png), [Studio](firefox-studio-1440.png).
WebKit adds 15 scenarios and native Firefox 200% browser zoom adds six, for 51
automated scenarios total. See [WebKit results](phase8-webkit.json),
[native zoom](phase8-native-zoom.json), and the three WebKit accessibility-tree
snapshots. Physical Safari and human screen-reader usability remain unavailable.
The [AT-SPI attempt](phase8-assistive.json) stopped at its strict ownership guard;
it is blocked, not a passing usability assessment. Drivers use invented loopback fixtures.

## Fixtures and security

The isolated feature suite verifies two event approvals for one 7 km activity plus
another 7 km activity produce 14 km and two runs. Reversing one approval preserves
eligibility; reversing the remaining approval removes it. Event completions remain
independent. Restricted provider residues contribute nothing.

Unit and integration fixtures cover owner isolation, cross-session cache reads,
role changes, explicit CSRF, optimistic races, alias injection, fixed redirects,
stale export rejection, first-party provenance, cross-year corrections, DST, leap
days, unknown timing, weighted pace, conflict quarantine, badge revocation,
unavailable awards/Redis, consent-off and telemetry failure. Export bytes have
fixed dimensions and no EXIF/XMP. Three simultaneous renders admit two and reject
the third. Existing service-worker rules send HTML, API, writes and downloads to
the network; only allowlisted static paths enter the cache.

The [phase 8 real-store rehearsal](phase8-stack.json) passes 14 checks against
dedicated local MongoDB 7, PostgreSQL 16 and Redis 7. It proves real PostgreSQL
award/revocation, audit idempotency, transactional identity correction, Redis cache
isolation/invalidation and quota sharing, audited flag rollback, PostgreSQL outage
fail-closed behavior, stalled-Redis fallback and scoped deletion. Eight concurrent
preview requests complete three renders and reject five in the latest run; slots
may be reused as renders finish. The focused limiter fixture proves a maximum of
two active renders. No remote staging exists; owner
approved this isolated substitute. Local proof does not establish production capacity.

## Performance and migration proof

[Compute/render results](benchmarks.json) include Node version, sample counts,
p50/p95, process memory and eight independent QR decodes across all formats at
100% and 75% size. QR always points to the generic campaign page.
[Database results](database-benchmarks.json) measure 9,001 source activities and
record an IXSCAN query plan. Redis is disabled, so this includes source validation
and recomputation rather than a synthetic cache-only hit.
[Core route comparison](core-route-benchmarks.json) compares audited main
`be542fdf2dd744d0ca19269a3816a679b91f97e5` with the feature disabled: 30 alternating
samples after five warmups per route. No material slowdown was observed locally.
These measurements do not establish staging capacity or release SLOs.

Migration fixtures run dry-run, apply and apply again against loopback Mongo.
They assert authority metrics, status, timestamps and unknown timing remain intact.
Non-midnight legacy dates receive no inferred attribution. A partial migration
fixture verifies linked siblings still deduplicate. Checkpointing is bounded to
500 rows per model. No PostgreSQL schema or destructive down-migration is needed.

Rollback rehearsal closes private routes with the stored switch while the generic
QR page stays available. Audited main also boots and serves local core routes with
the additive feature records present. Account cleanup removes only the selected
owner's derived records. Follow the [runbook](../operational-runbook.md) for operator
steps. Actual binary backup/restore now proves a restored working private summary,
including its goal and badge. Nonce restore databases are removed after proof;
backups remain local mode-0600 files. Production migration and activation remain
owner gates; main push remains conditional on regression and unresolved-gate review.

## Phase 8 fixes

Real outage testing exposed an unbounded stalled Redis command; commands now time
out after one second. Slow-batch testing exposed shortened worker leases; each
claim now receives 60 seconds from its own claim time. Production child-process
testing proves automatic collection/index DDL is off for seven feature-owned or
augmented models. WebKit exposed low-contrast focus on blue buttons and sticky-nav
interception; scoped focus, scroll margin and reduced-motion fixes pass.

Final clean regression: 3,037 unit tests, 580 general integration tests, 48 dedicated
OCR integration tests and 61 smoke checks pass. No unresolved automated failures.
Warm source summary p95 is 359.70 ms; real HTTP export p95 is 934.99 ms.
See the verification record for environment guards, CI skips and manual gates.
