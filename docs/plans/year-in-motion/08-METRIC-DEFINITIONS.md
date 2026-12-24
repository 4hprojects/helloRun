# Metric contracts and worked examples

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Compute with integer meters and seconds (or validated authoritative precision); convert for display only. Use a single formatter shared with exports.
| Metric | Formula / rule |
|---|---|
| Total distance | Sum unique eligible meters / 1000 |
| Total runs | Count of unique eligible runs |
| Average distance | total km / count; null if no runs |
| Total time | Sum valid comparable seconds only |
| Average time | valid comparable seconds / count with valid comparable time |
| Average pace | total valid comparable seconds / total corresponding km; weighted, not arithmetic average of paces |
| Longest run | max eligible distance; tie deterministically by date then ID |
| Active days | count distinct attributed activity dates |
| Active months | count distinct months containing runs |
| Busiest month | highest eligible distance; earlier month on ties; null when none |
| Completed events | distinct qualifying event participation completions as in 10 |
| Badges | distinct qualifying earned badge instances as in 10 |
| Monthly | counts, distance and comparable time for each month |
Do not combine moving time with elapsed time without documented policy. Show unavailable instead of zero for unknown time. Use `m:ss/km`, carry seconds on rounding, meaningful precision and thousands separators. For 5 km/1800s and 10 km/4200s: 15 km, 2 runs, 7.5 km average, 100 min total, 50 min average, 6:40/km. With one untimed run only, timed cohort excludes that run and indicates partial coverage.
