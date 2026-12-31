# Your Year in Motion

Year in Motion shows your approved HelloRun running and walking activity for a calendar year.
Your results and saved design settings are private. Sharing is your choice.

Implementation note, December 31: the [personalized recap and sharing release](personalized-recap.md)
is repository-verified but not yet deployed. The behavior below describes that correction.

## Open your results

1. Sign in to your HelloRun account and open the Runner Dashboard.
2. Select **Year in Motion** in the blue dashboard header.
3. Choose **Your year**, then select **View year**. History starts at 2026;
   future years are unavailable until they become current in your timezone.

You can also open [your 2026 results](https://hellorun.online/runner/year-in-motion?year=2026)
after signing in. The public [Year in Motion page](https://hellorun.online/year-in-motion)
explains the feature; it does not display your personal results. Normal sign-in navigation preserves the selected year.

The current year is labeled **Year to date**. Earlier years are labeled
**Full calendar year**, but late approvals, corrections and reversals can still
change those totals. The page shows the timezone and as-of date.

## Understand the numbers

| Result | Meaning |
|---|---|
| Approved distance and runs | Eligible approved running, trail-running and treadmill activities, counted once across proven duplicate event entries; walks remain separate |
| Walking distance and walks | Eligible approved walks, counted once with separate walking days, months and monthly totals |
| Average running distance | Approved distance divided by unique runs |
| Running elapsed pace and average time | Only runs with known elapsed time; timing coverage is shown separately |
| Running active days and months | Distinct activity dates and months containing qualifying runs |
| Monthly numbers | All twelve months, with distance, runs and known elapsed time; expand the table for exact values |
| Longest run | Longest qualifying run, its date and a link to the private submission |
| Events completed | Qualifying event participations; the completion review date, or submission-date fallback, determines the year |
| Badges earned / Confirmed badges | Qualifying verified awards attributed by earned date. Partial counts are labeled confirmed and explain unresolved awards; a ledger outage is unavailable. |

Activity dates determine the separate running/walking distances and monthly totals. Event completion
and badge years can differ from the activity year. A run may count toward several
events while contributing once to personal distance.

Pending, rejected, reversed, restricted-provider and otherwise ineligible records
do not count. Connected Strava viewer activities are excluded. Steps are not
converted into running distance. Equal dates or distances alone do not establish
that two submissions are the same activity.

**Zero** means there is no qualifying activity for that number. **Unavailable**
means the required evidence is missing. Unknown time is not a zero-minute run. Walks do not contribute to running pace, longest run or the existing annual running goal.

## Explore your recap and set a goal

Select **View my recap** to browse highlights. Use Back, Next and Replay, or the
left/right arrow keys, or numbered chapters. Chapters adapt to your running, walking,
achievements and goal. Rhythm counts shared running/walking days once. There is no autoplay. **Close recap** returns to your year;
**Open Summary Studio** and **Skip to Studio** open image creation.

Set a private annual running distance target under **Your personal annual running goal**.
Targets accept 0.1–100,000 km with up to three decimal places. Save or remove the
goal at any time. Actual progress may exceed 100%; the progress bar stops at 100%.
Goals do not register you for Active Quest, 2027K or another event, and they do
not change event progress. Use the event links and normal registration separately.

## Share a recap highlight

Select **Share highlight** on a chapter. Opening and closing share the annual
overview. Closing also offers running and walking summaries when available.
Choose square (1080 × 1080) or portrait story (1080 × 1920), optionally include
an alias, then review the prepared image. **Download PNG** works without native
sharing. **Share image** appears only when your browser supports file sharing.
Canceling keeps the image ready. If you edit an alias, select **Update image**.
Coverage details remain available beside sharing; incomplete activity blocks export.

## Create and share a summary

1. Select **Create my summary** to open Summary Studio.
2. Choose Track or Clean, a theme, image size and up to six optional metrics.
3. Optionally include a plain display name or alias of at most 60 characters.
   Only the chosen alias is rendered; your account name is not filled in automatically.
4. Review the refreshed preview. You can also select **Update preview**.
5. Select **Download PNG**, or **Share image** if your browser supports file sharing.

| Format | Pixels |
|---|---|
| Square | 1080 × 1080 |
| Portrait | 1080 × 1350 |
| Story | 1080 × 1920 |
| Landscape | 1200 × 630 |

**Save settings** remembers your private design choices. **Reset / delete settings**
clears the saved choices after confirmation; it does not delete activity or files
you already downloaded. Unavailable metrics cannot be selected. A visible counter shows the six-metric
limit; remove a selected metric before choosing another.

Images containing walks label running and walking distances separately. The image
includes approved summary values, branding and a generic HelloRun QR.
It does not include your email, proof images, private evidence or a personal recap
URL. **Copy HelloRun link** copies the generic public page. Sharing opens your
device's share dialog; closing the dialog does not prove a post was published.
Images you share outside HelloRun cannot be recalled.

## When results or export are unavailable

| What you see | What to do |
|---|---|
| No eligible runs or walks | Review your submissions and selected year. Pending proof must be approved before it can count. You can still explore the recap and save settings. |
| Some badges need review | Confirmed badges remain visible. Unresolved awards are not part of that count; use your badge collection and normal support/review channels. |
| Some activity needs review | Totals are confirmed portions only. Review submissions or contact support about unresolved dates, identity or provenance. Export stays blocked until coverage is complete. |
| Activity changed | Refresh your year and update the preview before downloading again. An approval or correction changed the source revision. |
| Image creation disabled | Export is temporarily disabled by an operator; your saved settings remain available. |
| Image rendering busy or too many requests | Wait before retrying. Repeated preview/download requests can hit concurrency or request limits. |
| Unsupported display-name characters | Choose a different alias supported by the bundled font. |
| Summary needs support review | Contact support; a bounded source-history limit prevents an unsafe or incomplete calculation. |
| Button missing or feature unavailable | Confirm you are in the runner workspace. An operator switch, stored setting or temporary service failure may prevent access. |

The public results button follows private feature availability. Campaign
promotion and analytics remain separate from access to your private results.

For current release evidence, see the [activation record](production-activation.md).
This guide describes implemented behavior; it does not certify that a signed-in
production smoke test has passed.
