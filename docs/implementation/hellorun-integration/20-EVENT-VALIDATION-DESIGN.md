# Event submission design

**Status:** Not implemented
**Last reconciled:** December 25, 2026
**Blocked by:** O4, written permission for each use

This is a design for later. No provider has granted permission, and no code exists.

## Before any code

- Written permission must name event proof, organizer display and storage. Rankings,
  certificates and achievements each need their own permission.
- Each permission becomes one reviewed entry in `src/config/activity-providers.js`.
- `restricted-provider-scope.js` and the `source` field need a decision for the new provider.
- COROS MCP returned documented examples as display text, not structured data. It is not a
  sound base for event credit even if the terms allow it.

## Flow

1. The runner chooses one activity and one event they joined. Nothing is submitted for them.
2. The server fetches that activity again. Values from the browser are not trusted.
3. The server checks the activity, reserves it, and creates a submission.
4. A person reviews it. A provider record does not prove who ran.

## Stored values

Distance in meters, duration in seconds, start time in UTC with the source time zone,
activity type, recording method, provider and provider activity id. Each is stored only if
the permission covers it. Routes and heart rate are never stored.

## Checks

| Check | On failure |
|---|---|
| The activity belongs to the connected account | Refuse |
| The runner is registered and the event accepts this proof | Refuse |
| Date falls inside the event window in the event's time zone | Refuse |
| Activity type is allowed | Refuse |
| Distance and duration are present and above zero | Refuse |
| Pace is faster than 10 meters per second | Refuse, as file import does |
| The activity was typed in by hand | Send to review with a notice |

## Duplicate credit

- **Same activity:** a unique index on event, provider and provider activity id. The insert
  decides the winner, so two requests cannot both succeed.
- **Same run from two sources:** if start times are within 5 minutes and distance and duration
  are each within 3%, send it to review. Never reject it automatically. These limits are
  starting points to test with real, permitted data.
- **Across events:** allow only when both events' rules say so.
- **Totals:** add distance once, in the same transaction that approves the submission.
  Reversal removes it once.

## Test cases for later, with synthetic data

Two simultaneous submissions; midnight in Manila; a run on the window edge; mismatched
account; a manual entry; the same run from a file and a provider; approval followed by
reversal; and disconnect or withdrawal of permission after approval.
