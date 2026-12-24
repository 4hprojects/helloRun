# Event completion and achievements

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Reuse the event/results completion authority. Event registered != event completed. Count distinct qualifying participation/event combinations as established by repository rules; one run can legitimately satisfy several events but is one run in personal distance. A cancelled/reversed completion must be excluded. Use completion date for completion/year attribution, document authoritative date fallback distinctly from activity-date metrics. Badge counts use earned/awarded date and stable award IDs; do not double count repeated display records.
- Reuse existing badge catalog and award services. If additional Year in Motion milestones are necessary, define versioned keys and deterministic eligibility, e.g. first eligible run, progress milestones, year distance, active months. Do not promise physical rewards or paid benefits.
- Achievements link back to private qualifying evidence. Rules must be idempotent and support revocation/correction.
- Do not synthesize events completed from a distance total. Use screenshots and demo values only as illustrative placeholders.
## Acceptance
Two valid completion records for distinct events on same activity = two events, one run. One reversed completion = one event. Badge duplicated in presentation still counts once.
