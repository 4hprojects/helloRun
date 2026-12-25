# Scope and phases
| Phase | Deliverable | Exit gate |
|---|---|---|
| 0 | Repository and provider compliance audit | Evidence-backed inventory and policy matrix |
| 1 | Provider registry and deny-by-default policy | Negative authorization tests |
| 2 | Shared OAuth primitives | Security tests pass |
| 3 | Strava compatibility | Existing behavior and connections preserved |
| 4 | COROS MCP feasibility | Mock tests; live test only if authorized |
| 5 | Connections UI | Owner-only access and accessible states |
| 6 | Operational monitoring | Redacted metrics and lifecycle controls |
| 7 | Security and regression | Test evidence and threat model |
| 8 | Controlled release preparation | Explicit release gates satisfied |
| 9 | COROS Partner API | Written approval and separate design review |
| 10 | Event submission | Explicit provider permission and separate release gate |
Phases 9–10 are conditional, not commitments. Work on independent tasks while blocked. Initial planning estimate 16–27 working days, to be revised after audit. Do not implement speculative provider integrations beyond adapters/contracts.
