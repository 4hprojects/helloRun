# Owner actions and approvals

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

| ID | Action | When | State |
|---|---|---|---|
| O01 | Import package into repository work folder and start Codex | Start | Complete 2026-12-24; docs/plans/year-in-motion |
| O02 | Accept isolated rehearsal or supply staging; verify award/audit/Redis and accessibility/device evidence | Phase 8 | Local substitute approved by owner December 28; real stores and 51 automated browser scenarios pass. Owner confirmed the human screen-reader and physical Safari checks done December 29 |
| O03 | Approve campaign consent copy, seven-day attribution, 30-day raw retention and provider/privacy policy before enabling telemetry | Before activation | Pending policy review. December 30 post-deployment verification found campaign and analytics switches on; disable both through audited controls to match the approved activation plan |
| O04 | Review synthetic artwork and campaign copy using existing licensed logo/fonts | PR review | Evidence complete; optional brand review remains |
| O05 | Approve deployment database targets, backup, additive indexes and production migration dry-run before any production writes | Phase 8 | Owner authorized the activation plan December 30. Production target confirmed; index dry run reports nothing to do. Private backup completed with checksum/gzip integrity verification; full restore untested. No index or activity migration writes performed |
| O06 | Review PR/evidence; approve any remaining manual-check exception for merge with flags off, then separately approve production activation | Phase 8 | Merge approved December 28; manual checks confirmed December 29; activation authorized December 30. Owner updated environment and deployed; public availability verified at 10:08 PM Asia/Manila. Authenticated runner/export, exact release identity, backup origin and campaign/analytics correction remain pending; see [activation record](production-activation.md) |
December 31 personalized release: implementation/deployment are authorized by the
owner's approved plan. [PR #217](https://github.com/4hprojects/helloRun/pull/217)
contains the reviewable change. The owner will deploy manually through HelloDeploy; production SSH access is
not required for the coding handoff. No further routine coding permission is required. Deployment has not occurred; record the reviewed
SHA, retained release and authenticated smoke evidence before completion.

Current delivery and access boundaries are summarized in the [implementation matrix](implementation-matrix.md).
The [improvement acceptance details](improvements.md) support YIM-01 and shared OPS dependencies;
this documentation task does not grant new policy, production-write or restore authority.

No routine coding decisions require approval. If blocked on an owner action, state exact required decision and impact; continue safe independent work.
