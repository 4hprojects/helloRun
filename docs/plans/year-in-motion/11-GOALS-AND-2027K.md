# Personal goals and challenge separation

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Let a runner choose a year and set/edit/remove a private positive finite distance target in km. Use reasonable product bounds confirmed in audit; reject invalid/negative values. Track annual eligible distance and percentage; do not cap actual progress, visually cap progress bar at 100% and show exceeded status. Default no goal. Never preselect a target as health advice.
- Goal owner only, retain change history minimally if useful, update version on concurrent saves, explicit reset.
- Offer discoverable existing HelloRun challenges, including Active Quest and 2027K where eligible; link to real event page and normal registration.
- 2027K is a separate 2,027 km 2027 event with its own registered participation, eligibility window, rules and progress. Year in Motion goal of 2,027 km does not enroll or credit event; event counters are not replaced by annual summary. Existing dual counting policy unaffected.
- A runner can see both personal and event progress with clear labels. No goals inferred from private external activity.
- Test goal ownership, no target, edits, year change, progress decrease after reversal, event not joined, challenge completion differing from annual mileage.
