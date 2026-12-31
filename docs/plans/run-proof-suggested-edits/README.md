# Run-proof suggested edits

**Status:** Implemented and verified locally (December 31, 2026). Not deployed; flag off.
**Last reconciled:** December 31, 2026
**Canonical owner:** [`../../ROADMAP.md`](../../ROADMAP.md), `REVIEW-01`

## Problem

A runner submits 30:04, but the screenshot shows 30:40. OCR misread the value and the
runner did not check it. A reviewer can only reject the entry, or overwrite the value and
tell the runner afterwards. The reviewer should instead **suggest** a correction that the
runner **accepts or declines**.

## Current behaviour

- Entry status is `submitted`, `approved` or `rejected`. Accumulated entries add
  `needs_clarification`, a free-text question and reply.
- A time mismatch is flagged only above 60 s (`src/utils/ocr/ocr-integrity.js`), so 30:04
  against 30:40 raises nothing. With server OCR auto-approval on, the entry can be approved
  before anyone sees it. The production flag value has not been checked.
- `correctSubmissionValues` (`src/services/submission-correction.service.js`) changes
  values without runner consent and without a stale-value check.
- `applyAdminSubmissionCorrection` (`src/services/submission.service.js`) is a second,
  weaker edit path.
- The Postgres shadow sync misses some corrected values (see phase 0).
- No annotator role exists.

## Decisions

| Topic | Decision |
|---|---|
| Fields | Duration, distance, run date |
| Entry states | `submitted` and `approved`, standard and accumulated |
| No response | Remind, then return to the reviewer. Never apply automatically |
| Runner declines | Return to the reviewer, with the runner's reason |
| Direct edit | Full admin only |
| Annotator | Sees proofs on all events and suggests edits. Cannot approve or reject |

## Defaults (the owner may change these)

- The deadline is 5 days. Reminders go out on day 2 and day 4.
- An entry has at most one pending suggestion. A reviewer can withdraw it.
- While a suggestion is pending, a `submitted` entry cannot be approved or rejected. An
  `approved` entry stays approved and ranked with the old values.
- `needs_clarification` and `rejected` entries cannot receive a suggestion.
- After a decline or expiry the reviewer keeps the values, rejects or reverses the entry,
  or suggests again.
- Annotator suggestions go straight to the runner. The organizer sees them and can withdraw.
- Nobody can suggest an edit on their own entry.
- Guest entries have no account, so they get no suggestions. Admin direct edit covers them.
- An accepted edit also applies to linked entries (same `submissionAttemptId`) that are
  `submitted` or `approved`, hold the same old values, have no pending suggestion of their
  own, and belong to an event without manual review.
- The existing free-text clarification stays unchanged. The suggestion carries its own
  reviewer note and runner reply.

## Flow

```text
reviewer suggests -> pending -> runner notified (in-app and email)
  accept    -> values applied and derived data recalculated
               a submitted entry returns to the queue as "Runner confirmed"
  decline   -> reviewer queue, with the runner's reason
  no reply  -> reminders -> expired -> reviewer queue
  withdraw  -> withdrawn
  admin direct edit, approval reversal -> superseded
```

Accepting does not approve a `submitted` entry. A reviewer still approves it.

## Phases

| Phase | File | Release |
|---|---|---|
| 0 | [Postgres sync fix](00-postgres-sync-fix.md) | Alone, first |
| 1 | [Model, service and gates](01-model-service-gates.md) | Behind flag |
| 2 | [Notifications and runner response](02-notifications-runner-ui.md) | Behind flag |
| 3 | [Reviewer UI and direct-edit restriction](03-reviewer-ui-direct-edit.md) | Behind flag |
| 4 | [Reminders and expiry](04-reminders-expiry.md) | Behind flag |
| 5 | [Annotator role](05-annotator-role.md) | After 1 to 4 |
| 6 | [Per-event annotators](06-event-annotators.md) | After 5 |

Flag: `SUBMISSION_EDIT_SUGGESTIONS_ENABLED`, default off. Phases 1 to 4 are enabled together.

## Rules for every phase

- Read the named files before editing. Names and behaviour were checked on December 31,
  2026 and may have moved.
- Use DB-free unit tests with mocked models (`npm run test:unit`).
- Do not run integration suites or scripts against a database without owner approval.
  `.env` may point at production.
- Every new `POST` route needs CSRF protection and a rate limiter.
- Use `<%= %>` in EJS. Runner notes and reviewer notes are untrusted text.
- Persisted role values use `organiser`; product copy uses `organizer`.

## Owner checks before enabling

- The privacy policy covers annotators viewing proofs across events.
- Known gap, out of scope: rank badges of displaced runners are not revoked.
