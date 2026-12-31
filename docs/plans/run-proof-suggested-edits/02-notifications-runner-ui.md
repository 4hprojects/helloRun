# Phase 2: notifications and runner response

**Status:** Implemented, verified locally December 31, 2026. Not deployed; flag off.

## Notifications

| Key | Recipient | When |
|---|---|---|
| `result.edit_suggested` | Runner | Suggestion created |
| `result.edit_reminder` | Runner | Days 2 and 4 (phase 4 sends it) |
| `result.edit_responded` | Proposer and organizer | Accepted, declined or expired |

Follow the pattern of `result.corrected`: registry entry in
`src/services/communication-events.registry.js`, sender in `src/services/email.service.js`,
branch in `sendEventEmail` and subject in `getSubjectForEvent`
(`src/services/communication.service.js`), then `notifyWithRetry`.

- Do not add these keys to the runner opt-out list; they are transactional.
- Show old and new values with `describeChanges`, plus the note and deadline (Manila time).
- Keep the in-app message within 600 characters.
- Set a `dedupeKey` per suggestion and message type.
- Link to `/runner/submissions/:id` for both entry kinds. The existing correction notice
  sends accumulated entries to `/my-registrations`, which is not enough here.
- A failed notification never undoes a saved suggestion or response.

## Runner response

- Route: `POST /runner/submissions/:id/edit-suggestions/:suggestionId/respond`, next to the
  other runner submission routes. Fields: `decision` (`accept` or `decline`) and `reply`.
- In `src/views/runner/submission-detail.ejs`, add a panel near the clarification panel:
  - The proof image or file beside a table of current and suggested values.
  - The reviewer's note and the deadline.
  - **Accept change** and **Keep my value**. The second requires a reason.
- After a response, show the outcome and keep it in the entry history.
- In `src/services/runner-submissions.service.js`, add an "Action needed: review a suggested
  edit" badge and include these entries in the action-needed filter.

## Interface checks

The values differ by as little as a few digits, so show them side by side and mark the
changed field with text, not color alone. The proof must be viewable at 320 px without
losing the values or buttons.

## Tests

Presentation and template tests for pending, accepted, declined, expired and superseded
states, for both entry kinds; route tests for ownership and a missing decline reason;
escaping of both notes.
