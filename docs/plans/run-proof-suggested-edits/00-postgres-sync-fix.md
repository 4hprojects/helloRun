# Phase 0: Postgres sync fix

**Status:** Merged to `main` (PR #228). Repair script not run on production.

## Problem

1. The `submissions_core` upsert in `src/services/submission-shadow.service.js` does not
   update `elapsed_ms`, `run_date` or `run_type` on conflict. A corrected duration never
   reaches Postgres. Rankings are unaffected because their own upsert updates `elapsed_ms`;
   `platform-analytics`, `ranking` and `achievement` services read `submissions_core`.
2. Accumulated entries have no post-save shadow hook (only `src/models/Submission.js` has
   one), and `correctSubmissionValues` does not sync them.

## Work

- Add `elapsed_ms`, `run_date` and `run_type` to the `ON CONFLICT DO UPDATE SET` list.
- `normalizeMongoSubmission` substitutes today's date when `runDate` is missing. Do not let
  an update overwrite a stored date with that fallback.
- Check how `buildSubmissionChecksum` is used. It omits `run_date` and `run_type`.
- After a correction of an accumulated entry, call `syncSubmissionShadow` explicitly and
  record failures with the existing sync-failure helper.
- Add a repair script for rows that have already drifted. It must be a dry run by default,
  report counts, and write only with an explicit apply flag. The owner runs it.

## Tests

Extend `tests/submission-shadow.service.unit.test.js` and
`tests/submission-correction.service.unit.test.js`:

- A second sync with a new duration, date or type updates the row.
- An accumulated correction triggers a sync.

## Done when

Unit tests pass and the owner has reviewed the dry-run output.
