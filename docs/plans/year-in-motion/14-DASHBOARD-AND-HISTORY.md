# Runner dashboard and history UI

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Integrate into current runner navigation without clutter. Mobile first: year picker, title/status and as-of, primary total km, compact metric cards, 12-month chart/table, highlights, event/badges, annual goal and actions View Recap / Create My Summary.
- Empty year: explain approved HelloRun activity is needed, link normal event discovery/submission only where available. No fabricated chart or sample data presented as actual.
- Pending or stale state: show pending/recomputing notice and retry; never expose another runner's cached response.
- History switch preserves year query; browser back works. Year-to-date label and timezone.
- Existing styles and real HelloRun identity, no unrelated navigation refactor. Keyboard and screen-reader access, readable numbers, reduced motion, chart alternative, responsive at 320px and desktop.
- Show upcoming feature only if flag and scope allow. No forced onboarding or sharing.
