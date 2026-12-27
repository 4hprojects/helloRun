# Year in Motion review evidence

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
Safari, physical devices and assistive technology remain staging gates.

[Firefox results](firefox-checks.json) add 15 native WebDriver BiDi scenarios with
the same widths and text resizing, reduced motion, ready previews and keyboard
navigation. Example captures: [dashboard](firefox-dashboard-320.png),
[recap](firefox-recap-320.png), [Studio](firefox-studio-1440.png).
Safari, physical devices, browser UI zoom and assistive technology remain staging
gates. Both local drivers use only invented loopback fixtures.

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

Identity review uses real local Mongo transactions with an isolated audit stub;
it proves cross-owner rejection and preservation of authority metrics. Production
PostgreSQL audit/award interoperability still requires staging credentials.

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
steps; production migration, merge, deployment and activation remain owner gates.
