# HelloRun Unified Leaderboard Engine | Implementation master plan
Version 1.0 | 2027-01-01 | Implementation instructions

Design baseline: https://docs.google.com/document/d/1aOKFH4p3_n7irggsAeVFi_y9Yz2ubflx_DSKsPUiZrM/edit
Repository: https://github.com/4hprojects/helloRun/

## Required outcome
One ranking engine, one consistent published read model, multiple consumers: homepage (six events by default, top ten verified runners and own rank), /leaderboard discovery, event detail, existing personal and nearby standings. MongoDB source records remain authoritative; Redis optional acceleration; preserve Supabase reporting. No duplicate raw activity ledger. No new paid infrastructure by default.

## Execution order
Execute phases P01 through P10 using the numbered phase files. Each phase begins only after preceding phase passes its tests and a continuous minimum 600-second observation gate. The gate starts after tests pass, and is repeated after remediation. During the gate inspect logs, metrics, regression behavior and job health in the relevant environment; do not start implementation of the next phase. For local-only phases observe staging/local processes and repeat smoke checks; no need to deploy every phase. Final phase also has a post-release observation gate. Record actual UTC start/end and elapsed seconds; never invent elapsed time. If execution is interrupted, resume from durable status and repeat any unverified gate. Use shell sleep or timed monitoring if supported; do not substitute a simulated interval. No background agent assumption.

## Autonomy and limits
Use existing authorized repository, terminal, database, deployment and monitoring access. Inspect CLAUDE.md and existing conventions. Resolve ordinary design choices independently using evidence, compatibility, correctness, security, cost and reversibility. Record alternatives, rationale, tests and consequences. Do not ask routine confirmation. Do not circumvent tool permissions, branch protections, credentials or service access. Never print secrets, delete source records, disable authorization, incur new fees, or perform destructive migrations without explicit authorization. Existing production release workflow may be used after all release gates pass, provided actual access and repository rules allow it. If production release is blocked, deliver tested branch/PR and exact blocker, not a false deployment claim.

## Phase gate checklist
- Read phase, prior notes, repo state and baseline; record start and expected tests.
- Implement smallest compatible change; keep unrelated changes untouched; use feature flags and reversible migrations.
- Run targeted unit/integration tests, lint/build as applicable, then relevant regression suite. Discover actual commands from package.json. Record commands, exit codes and evidence. No fake passes or skipped tests marked passing.
- Review diff and security/correctness; fix failures and rerun. Commit coherent phase checkpoint if permitted. Record commit hash and rollback action.
- Observe minimum ten minutes after passing tests. Check at start, midpoint and end at minimum. Any material regression resets gate after repair.
- Update progress, decision log, test evidence, owner task list and next phase status. Mark PASS only with evidence. BLOCKED dependencies prevent dependent phases; unrelated safe work may proceed within current phase or a documented independent workstream, without falsely marking the next sequential phase started.

## Source references
Claude Code permissions/hooks: https://code.claude.com/docs/en/hooks-guide and https://code.claude.com/docs/en/how-claude-code-works
MongoDB computed views: https://www.mongodb.com/docs/manual/core/materialized-views/
Atomicity and transactions: https://www.mongodb.com/docs/manual/core/write-operations-atomicity/
Query explain: https://www.mongodb.com/docs/manual/reference/command/explain/
HTTP caching: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching

