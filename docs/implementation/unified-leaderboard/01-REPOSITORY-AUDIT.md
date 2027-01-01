# P01 | Audit and baseline
Goal: verify live code rather than assume the design document matches HEAD.
- Inspect git status, branch, package scripts, CLAUDE.md, deployment config, environment variable names (never values), MongoDB model indexes, Redis health/capacity, Supabase ranking synchronization and current release procedure. Preserve pre-existing dirty files.
- Trace home.controller.js, leaderboard.controller.js, leaderboard.service.js, pageRoutes.js, main.js, EJS partials, ranking.service.js, approval/reversal/correction/edit suggestion/payment/registration/event/consent hooks. Inventory all official/pending mutations and direct DB writes. Locate current test fixtures and public visibility checks; verify getMyStanding limit behavior, multiple registrations and guest identity.
- Capture baseline with reproducible local/staging fixtures, cold/warm cache, logical DB operations, docs/keys examined, p50/p95/p99, payload, CPU/RSS, writes and error rate. Inspect production metrics read-only if available; no production stress tests. Distinguish measured versus modeled numbers.
- Record ranking semantics by metric, category, tie, publication and pending rules. Document exact file/line and source revision; preserve existing behavior unless a confirmed bug is addressed and tested.
Gate: baseline test run and known failures documented, source mutation matrix complete, environment readiness and actual access checked, baseline artifact saved. If no staging or metrics access, document limitation and use isolated fixtures; do not claim production measurements.

