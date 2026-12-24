# Codex execution instructions

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

You are authorized to implement approved scope in a feature branch, choose best implementation trade-offs after audit, and proceed phase by phase without asking routine questions. Prefer existing code and patterns. This authority excludes credentials, spending, new third-party agreements, sensitive policy changes, destructive production actions, merging/releasing without owner approval. Do not access production databases or use real user data for tests.
- Start with repo instructions and 02 audit. Reconcile plan with code; use repository's documentation conventions and actual schema. Document changes in DECISION-LOG.
- Keep phase commits narrow; use existing architecture and avoid unrelated refactors. No external redistribution of private code.
- After every phase update IMPLEMENTATION-PROGRESS, UPDATE-TRACKING, OWNER-ACTIONS and DECISION-LOG with evidence and unresolved items. State exact tests and failures; no false completion.
- If safe decision is possible, choose it and continue. If a true owner action is needed, isolate it, continue independent work and mark blocked gate.
- Run all applicable checks in safe environment; open PR with summary, test evidence, migration/flag plan, screenshots, benchmark, security assessment and rollback. Do not merge/deploy without owner authorization.
