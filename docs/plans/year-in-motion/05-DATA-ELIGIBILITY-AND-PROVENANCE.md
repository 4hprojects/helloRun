# Eligible activity policy

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Only approved, eligible, non-deleted HelloRun first-party activity proofs/records with valid activity date, supported activity type and positive finite distance contribute to running metrics. Use repository's authoritative status transitions, not guessed field names. Pending, rejected, revoked, suspicious/unverified where policy excludes, test/demo, cancelled/deleted and provider-restricted records do not count.
- Distinguish first-party user-submitted proof metrics from provider API-connected content. Never launder restricted provider data through duplicated source rows, screenshots generated from API records, summaries or analytics.
- Non-running/step-based activities are excluded from running distance and records unless existing product policy explicitly permits and separately labels them. No step-to-distance guess.
- Missing or invalid time permits distance/count only if authoritative policy allows approval; exclude from timed metrics and show coverage. Do not invent pace or elevation.
- Source changes after approval trigger recomputation of all affected years, including previous year after date correction.
- Record reason codes for exclusion, not sensitive screenshot content. Existing moderation policy governs disputes.
## Test
Approved 5 km + pending 10 km + revoked 3 km + restricted API 20 km -> 5 km (assuming no other eligible activities). Test invalid numbers, time units, deletion, ownership and event scope.
