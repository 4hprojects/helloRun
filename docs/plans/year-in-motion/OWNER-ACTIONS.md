# Owner actions and approvals

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

| ID | Action | When | State |
|---|---|---|---|
| O01 | Import package into repository work folder and start Codex | Start | Complete 2026-12-24; docs/plans/year-in-motion |
| O02 | Accept isolated rehearsal or supply staging; verify award/audit/Redis and accessibility/device evidence | Phase 8 | Local substitute approved by owner December 28; real stores and 51 automated browser scenarios pass. Owner confirmed the human screen-reader and physical Safari checks done December 29 |
| O03 | Approve campaign consent copy, seven-day attribution, 30-day raw retention and provider/privacy policy before enabling telemetry | Before activation | Pending owner review; all switches default off |
| O04 | Review synthetic artwork and campaign copy using existing licensed logo/fonts | PR review | Evidence complete; optional brand review remains |
| O05 | Approve deployment database targets, backup, additive indexes and production migration dry-run before any production writes | Phase 8 | Pending; no production access or migration performed |
| O06 | Review PR/evidence; approve any remaining manual-check exception for merge with flags off, then separately approve production activation | Phase 8 | Owner approved December 28: merge with switches off after automated gates pass; retain physical Safari and human screen-reader checks before activation. Production-data writes and activation remain unapproved |
No routine coding decisions require approval. If blocked on an owner action, state exact required decision and impact; continue safe independent work.
