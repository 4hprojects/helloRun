# Decision log

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

| ID | Decision | Status / rationale |
|---|---|---|
| D01 | Year in Motion v1.1, 2026 first edition, free/year-round/private | Agreed |
| D02 | Release when ready, no January target | Agreed |
| D03 | Unique approved first-party activities and date attribution | Agreed |
| D04 | QR promotional campaign and customizable graphic | Agreed |
| D05 | Provider connected Strava excluded from recap | Verified README and current provider terms |
| D06 | 2027K event remains independent | Agreed |
| D07 | Exact endpoints, export dimensions, retention and storage design | Proposed defaults, reconcile at Phase 0 |
| D08 | No hosted public personal data in baseline unless explicitly approved | Conservative implementation default |
| D09 | Node >=22 and existing rendering/QR libs | Verified package.json |
| D10 | 2026-12-24: additive identity references, explicit provenance, date-only preservation, direct PNG bytes | Reconciled against main f377c0c; see reconciliation.md |
| D11 | 2026-12-24: canonical identity derives from owner plus server-stored proof key/hash; legacy fallback also requires shared attempt | No client identity accepted; metrics remain on source. No heuristic merge. Legacy timing stays unknown. |
| D12 | 2026-12-24: source adapter caps each owner source at 10,000 rows and fails explicitly above bound | Prevent unbounded fallback; larger accounts require operational recompute work before activation. |
| D13 | 2026-12-24: source fingerprints are validated on every read, including cache hits | Covers every mutation path and cross-year change without relying on fire-and-forget invalidators; old keys expire after 15 minutes. |
| D14 | 2026-12-24: image text uses outlines from existing licensed font files | Avoids host-font substitution; preview and PNG share the same renderer. Unsupported alias characters return an actionable error. |
| D15 | 2026-12-24: full-admin identity correction requires Mongo transactions and the existing audit ledger | Atomic references only; source metrics, proof and event credit stay unchanged. Ambiguous groups fail closed. |
| D16 | 2026-12-24: generic campaign HTML uses no-store | Existing authenticated navigation and consent-aware session attribution make shared HTML caching inappropriate. |
| D17 | 2026-12-24: migration and live fallback share one legacy identity function | Partial migration cannot double-count proven siblings. Legacy non-midnight dates remain unattributed; migration never infers an instant. |
| D18 | 2026-12-27: reconcile main's manual-file and link proof methods | Canonical manual-file identity uses server-parsed hash; legacy linking also requires a shared attempt. File timing needs exact elapsed agreement. Link-only provenance and API/Strava residues fail closed. No new provider grant is inferred. |
| D19 | 2026-12-27: detect stripped-ID provider residues inside the database | The adapter receives only a computed residue boolean and minimal provenance markers, never provider metric/name payloads. Nonempty malformed payloads and explicit foreign provenance fail closed. Synthetic fixtures prove the exclusion. |
| D20 | 2026-12-28: owner approved isolated local rehearsal because no remote staging exists | Dedicated MongoDB/PostgreSQL/Redis, real audit/award/cache paths, outage tests and binary backup/restore replace the unavailable remote rehearsal. This does not establish production capacity. |
| D21 | 2026-12-28: suppress automatic production DDL for seven feature-owned/augmented models | Retain index definitions; require explicit approved collection/index creation before activation. Production child-process test proves autoCreate/autoIndex are false. |
| D22 | 2026-12-28: bound stalled Redis commands to one second and renew each worker claim from current time | Real paused-Redis HTTP test passes; fake-clock regression proves every batch claim receives a fresh 60-second lease. |
| D23 | 2026-12-28: preserve strict process ownership during local AT-SPI inspection | Host bus isolation failed; stop before traversing unowned applications. Record blocked, retain automated accessibility evidence and require human usability assessment before activation. |
| D24 | 2026-12-28: owner approved merge with switches off after automated gates pass | Physical Safari and human screen-reader checks are deferred to activation, not waived. Production collection/index writes, policy/retention and activation still require separate approval. CI green on b412fc2; approval record introduces no runtime changes. |
Append decisions: ID, date, options compared, final choice, rationale, tests/impact, owner action if required. Do not silently change approved scope.
