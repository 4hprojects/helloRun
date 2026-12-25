# Activity-File Import Rollout

Use this runbook to turn on `.FIT` and `.TCX` import for run results. The code is on `main`
with `ACTIVITY_FILE_IMPORT_ENABLED` off. Follow the steps in order.

## 1. Check a real COROS file

In the COROS app, export one run as `.fit` and as `.tcx`. On a computer with this repository:

```bash
npm run activity-file:check -- ~/Downloads/run.fit ~/Downloads/run.tcx
```

The command works offline and prints no location. Compare the date, distance, time, activity
type, and elevation with the app. Stop if the date or activity type is wrong, or if distance
or time differs by more than rounding. Do not commit the files, because they contain GPS data.

## 2. Deploy with the flag off

Follow the [production release procedure](deployment-runbook.md#production-release-procedure).
Leave `ACTIVITY_FILE_IMPORT_ENABLED` unset. Then open Submit Run Result while signed in and
confirm that no activity-file field appears.

## 3. Publish the policy wording

**Do not publish the repository policy files as they are, and do not run
`npm run privacy:prepare-draft` for this rollout.** On December 25, 2026 those files also
contained unpublished wording about using runner screenshots to improve screenshot reading
(Privacy Policy section 2.5.1 and related text). That is a separate decision with its own
30-day objection period.

Add only the activity-file text to the live versions, as a full admin:

1. Open `/admin/privacy-policy`, open the live version, and clone it.
2. From [privacy-policy.md](../policy-markdown-pack/privacy-policy.md), copy the paragraph that
   starts "Where HelloRun offers it, a runner may also upload an activity file". Paste it just
   above "Pending activity does not become an official result until approved."
3. Set the summary of changes to "Explains what HelloRun keeps from an uploaded activity file."
4. Preview, check that nothing else changed, then publish.
5. Repeat at `/admin/data-usage-policy`. From
   [data-usage-policy.md](../policy-markdown-pack/data-usage-policy.md), copy the list item that
   starts "details read from an activity file". Paste it just above "activity date, type,
   distance, duration, pace" in section 6.

Publishing takes effect at once and queues an in-app notice to existing accounts for each
policy. Finish both edits before publishing either one.

Confirm that `/privacy` and `/data-usage-policy` both show the new text.

## 4. Enable and supervise one entry

1. Set `ACTIVITY_FILE_IMPORT_ENABLED=true` in the production environment and redeploy.
2. Submit one real run with a file and no screenshot, to an event that does not require one.
   A Personal Record also works, but it does not exercise organizer review.
3. Open the entry as the organizer. Confirm that the Activity file panel matches the app and
   that the entry was not approved automatically.
4. Approve it, then confirm that the runner sees the correct result.
5. Try a file without a screenshot on 2027k. It must ask for a screenshot.

Record the results in the monthly changelog and close `ACT-FILE-01` in the
[roadmap](../ROADMAP.md).

## Rollback

Unset the flag and redeploy. The file field disappears and screenshot submission continues.
Saved entries keep their activity summary and can still be reviewed.
