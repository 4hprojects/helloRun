# Interactive annual recap

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Build original HelloRun-branded recap with a clear sequential flow: opening/year, total distance/runs, rhythm/months, highlights and events/achievements, goal if present, final summary and Studio CTA. Skip unavailable slides, allow back/next/skip/replay, close returns to dashboard. User can pause any animation; reduced-motion mode uses static cards. Do not require video, audio or automatic advancement.
- Snapshot same version of aggregate when opening. If underlying revision changes, offer refresh before export; never silently mix versions.
- Meaningful headlines come directly from metrics. Recap can be visited any time, not tied to December.
- Support no-data states and prior years. Ensure keyboard focus, progress indicator with accessible labels, mobile layout and no horizontal scroll.
- Acceptance: exact displayed numbers match dashboard fixture; navigation usable with keyboard/touch; no data leakage through HTML metadata or cache.
