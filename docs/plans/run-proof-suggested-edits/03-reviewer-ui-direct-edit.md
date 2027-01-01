# Phase 3: reviewer UI and direct-edit restriction

**Status:** Implemented, verified locally December 31, 2026. Not deployed; flag off.

## Suggest edit

- Add **Suggest edit** to the run-proof review page
  (`src/views/organizer/run-proof-review.ejs`, `submission-review.ejs`), the per-runner page
  (`registrant-submissions.ejs`) and the admin review page.
- The form holds duration, distance, run date and a required note, beside the proof.
- Prefill from the OCR reading where it differs from the submitted value. Reuse `FIELD_MAP`
  in `src/utils/ocr/reviewer-verification.js`. Never submit without the reviewer's action.
- Show the pending suggestion with its deadline and a **Withdraw** action. Disable approve
  and reject on a `submitted` entry and say why.
- A co-organizer with the `runner` role fails `canAccessRegistrantReview` today. Keep that
  behaviour unless the owner asks to change it.

On the review page, suggestions sit in the Decision column, in the **Clarify** tab with the
clarification question (changed January 2027). Standard entries get the tab too.

## Queue

Add the filters **Awaiting runner**, **Runner confirmed** and **Declined or expired** to the
organizer and admin queues, with a badge on each entry. Load suggestions in one batch query.
Bulk approve skips pending entries and reports how many it skipped. "Declined or expired"
and "Runner confirmed" clear once the entry is approved or rejected, or a new suggestion is
made.

## Direct edit

With the flag on:

- Only a full admin may change values directly: the server checks `adminTier` is not
  `support`. Hide the control from everyone else and refuse the `POST` in
  `src/routes/organiser/registrant-submissions.js`.
- Replace `applyAdminSubmissionCorrection` with the shared apply step for the three run
  values, so admin edits also get history, notification, re-ranking and certificate
  regeneration. First list the extra fields it handles (location, run type, review reason,
  auto-approval eligibility) and preserve them.

With the flag off, organizer direct edit works as it does today.

## Tests

Extend `registrant-submissions-*.unit.test.js` and the run-proof review UI tests: button
matrix in `src/utils/entry-decision-actions.js`, organizer refused with the flag on and
allowed with it off, support-tier admin refused, queue filters, bulk skip count.
