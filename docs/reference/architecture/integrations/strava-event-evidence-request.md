# Strava Event-Evidence Permission Request

Status: **drafted December 25, 2026; not sent**

The private viewer stays disabled and event submission stays blocked until Strava
replies in writing. Send this from the address registered to the Strava application, and
keep the reply in the controlled compliance record.

**To:** developers@strava.com

**Subject:** Can a runner consent to sharing one activity with an event organizer?

> Hello Strava Developer team,
>
> I run HelloRun (https://hellorun.online), a platform for virtual running events in the
> Philippines. Runners join an event, then submit an activity for the organizer to review.
> Today they upload a screenshot.
>
> We would like a runner to choose one of their own Strava activities and send its date,
> distance, duration and activity type to the organizer of an event they joined. The runner
> would confirm each activity before it is shared. We have not enabled this, and we do not
> share Strava data with anyone today.
>
> Could you help with these questions?
>
> 1. API Policy section 5.13 mentions the user's prior express consent, but sections 2.3
>    and 6.2 limit display to that user. Does express consent for a single activity allow
>    us to show it to that event's organizer?
> 2. If so, may the approved result (name, distance and time) appear in the event's results
>    or leaderboard?
> 3. Section 6.2 limits caching to seven days. May an approved event result be kept longer,
>    and what must we delete when the runner disconnects?
> 4. Some events charge an entry fee or sell a medal. Does that change your answer, given
>    sections 5.8 and 5.10?
> 5. Our requests to the push_subscriptions endpoint return HTTP 403. Is this caused by our
>    API tier or subscription status, and what do we need to change?
>
> We will keep the feature disabled until we hear from you.
>
> Thank you,
> Henson M. Sagorsor
> HelloRun / 4HProjects

## Before sending

- Repeat `npm run strava:webhook:list` and confirm that it still returns 403. The result on
  record is from October 2026.
- Check that the Strava account that owns the application has an active subscription.
  Strava's Standard Tier has carried subscription requirements since June 2026. That is a
  possible cause of the 403, not a confirmed one.

References: [API Policy](https://www.strava.com/legal/api_policy) and
[API Agreement](https://www.strava.com/legal/api), both effective June 1, 2026.
