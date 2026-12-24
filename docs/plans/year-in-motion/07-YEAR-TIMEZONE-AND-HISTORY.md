# Calendar year and historical rules

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Activity date determines annual membership, not upload/approval time. Use existing trusted activity-local date where available; otherwise convert trusted UTC timestamp with runner's configured IANA timezone, falling back to Asia/Manila. Date-only inputs are calendar dates, not UTC-midnight timestamps. Record attribution strategy/version; do not reinterpret ambiguous legacy date fields silently.
- Range is local Jan 1 inclusive through next Jan 1 exclusive. Build timezone-aware boundaries, not 365-day offsets. Include leap day. Preserve historical years; no annual reset deletion.
- Month and active-day grouping use same policy. Define activity spanning midnight by recorded start date. Explicitly record timezone-change behavior: recompute affected years or preserve trusted original local dates as appropriate.
- Current year is year-to-date, previous year complete but subject to late approval/correction. Show as-of date and scope.
- Prior-year comparison only when comparable: full year to full year, or same calendar cutoff for YTD. No percent change from zero; show absolute difference.
- Test UTC Dec 31/Jan 1 crossing, Feb 29, DST zone and fallback, late approval in January, corrected date moving across years.
