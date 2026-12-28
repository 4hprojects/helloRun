# Testing, acceptance gates and production release

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Phase gates
| Phase | Deliverable | Gate |
|---|---|---|
| 0 | Audit/reconciled design and fixtures | Confirm data ownership, base commit, routes, environments |
| 1 | Eligibility, identity, schema and aggregate | Metric/dedup/timezone fixtures pass |
| 2 | Dashboard and year history | Owner access, empty/stale/months responsive |
| 3 | Recap and highlights | Metric parity, keyboard/reduced motion |
| 4 | Studio, graphics, QR export | Four formats, scan, privacy parity |
| 5 | Goals, achievements and challenge linkage | Idempotent and independent 2027K counters |
| 6 | Public campaign and analytics | Safe redirects, attribution, privacy |
| 7 | Admin, cache/observability, security and hardening | Reverse approvals, concurrency, performance and security |
| 8 | Staging validation and release readiness | Full regression, rollback proof and owner signoff |
## Test matrix
Unit: all 05–11 fixtures, zero/partial data, rounding, source restrictions. Integration isolated: auth, DB constraints, migration rerun, invalidation, concurrency and order-of-events. UI: 320px through desktop, keyboard, screen reader, zoom, reduced motion, exact image rendering, download and share fallback. Regression: auth, registration, approval/OCR, leaderboard, certificate, race bib, 2027K, Strava viewer, organizer/admin, public pages and PWA. Security: 21 negative tests. Performance: baseline existing service; measure p50/p95, memory, export load and query plans on synthetic representative data. Proposed initial targets warm summary p95 <=500ms, export p95 <=5s on staging; revise based on measured capacity, document agreed limits and core route regression budget.
## Release
Run npm run lint:check, format:check, docs:check, test:unit and applicable test groups; use isolated test config only for DB integration. Record commands, exit results, environment fingerprint without secrets and regressions. Staging smoke, dry-run migration, backups and rollback rehearsal, monitoring and flag behavior. No critical/high unresolved security or correctness failure. Owner reviews PR and activation plan. Release immediately when ready, not on a fixed January date. If December ends before launch, first edition remains 2026 and history accessible.
## Rollback
Disable flags, pause derived jobs, revert compatible code, preserve authority records; invalidate/expire derived caches and private artifacts, restore only approved backup if needed. Verify events and submission flow still healthy. Document incident and rerun gates.
