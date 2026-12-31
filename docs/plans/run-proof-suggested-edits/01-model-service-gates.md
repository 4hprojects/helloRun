# Phase 1: model, service and gates

**Status:** Implemented, verified locally December 31, 2026. Not deployed; flag off.

## Flag

Add `SUBMISSION_EDIT_SUGGESTIONS_ENABLED` to `BOOLEAN_VARS` in `src/config/validate-env.js`
and as a commented line in `.env.example`. When off, no suggestion can be created or
answered and no gate changes behaviour.

## Model: `src/models/SubmissionEditSuggestion.js`

| Field | Notes |
|---|---|
| `submissionId`, `submissionKind` | `standard` or `accumulated` |
| `eventId`, `registrationId`, `runnerId` | Required |
| `proposedBy`, `proposerRole` | `admin`, `organiser`, `co_organizer`, `annotator` |
| `changes[]` | `{ field, from, to }`; `distanceKm`, `elapsedMs`, `runDate` only |
| `note` | Reviewer note, 5 to 500 characters |
| `status` | `pending`, `accepted`, `declined`, `withdrawn`, `expired`, `superseded` |
| `runnerReply` | Required on decline, 5 to 500 characters |
| `respondedAt`, `expiresAt`, `remindersSentAt[]` | |

Indexes: a unique partial index on `submissionId` where `status` is `pending`, and
`{ status, expiresAt }`. Do not add a submission status value; that would touch Postgres
constraints and many queries.

## Service: `src/services/submission-edit-suggestion.service.js`

`propose`, `respond`, `withdraw`, `supersede`, `expire`, and a batch lookup of pending
suggestions for queue screens.

**propose**
- Authorize with `resolveEventAccess`, or admin. Refuse the reviewer's own entry, guest
  entries, and statuses other than `submitted` and `approved`.
- Accept only the three fields and validate them with `buildCorrection`.
- Set `expiresAt` to 5 days from now.

**respond**
- Only the entry's runner may respond. Claim the row with
  `findOneAndUpdate({ _id, status: 'pending', expiresAt: { $gt: now } })`, so a second
  response fails.
- On accept, compare each stored `from` with the current value (whole seconds for time). If
  any differs, mark the suggestion `superseded` and tell the runner nothing was changed.
- Check the run date against the event window.
- Apply through the shared apply step below. If applying fails before the entry is saved,
  return the suggestion to `pending`.
- Apply to linked entries under the rules in the [overview](README.md). Reuse
  `findLinkedEntries`. A failure on a sibling is logged and does not undo the source.
- A decline changes no entry value.

## Refactor the apply step

In `correctSubmissionValues`, extract everything after authorization and `buildCorrection`
(assign, `refreshOcrComparisons`, history, save, audit, approved-entry effects) into one
function. The direct edit and acceptance both call it. Notification stays with the caller.
Extend `src/models/organizer-correction.schema.js` with optional `suggestionId` and
`acceptedBy`, so history shows who proposed and who consented. A direct edit calls
`supersede`.

## Gates while a suggestion is pending

- `reviewSubmission` and `reviewAccumulatedActivitySubmission`: refuse approve, reject and
  clarify on a `submitted` entry, with a clear message. This covers quick, bulk, linked and
  admin approval, which all call these functions.
- `applyAutoApprovalIfEligible` and `applyAccumulatedAutoApprovalIfEligible` save the entry
  directly, so each needs its own check.
- Approval reversal of an `approved` entry is allowed and calls `supersede`.
- `src/services/accumulated-certificate-finalization.service.js` counts pending reviews in
  two places. Both must also block on a pending suggestion for that registration, including
  one on an `approved` activity.

## Audit

Record `submission.edit_suggested`, `.edit_accepted`, `.edit_declined`, `.edit_withdrawn`
and `.edit_expired` with `recordCriticalAuditEventInBackground`. Check whether audit actions
are restricted to a list or a database constraint.

## Tests

- 30:04 to 30:40: propose, accept, value applied, history holds both actors.
- Decline, withdraw, stale `from`, double response, response after expiry.
- Own entry, guest entry, wrong runner and unrelated organizer are refused.
- Every approval path, including both auto-approval functions, respects the gate.
- An approved entry is re-ranked and its certificate regenerated.
- Accumulated finalization waits.
- Flag off: behaviour is unchanged.
