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
Append decisions: ID, date, options compared, final choice, rationale, tests/impact, owner action if required. Do not silently change approved scope.
