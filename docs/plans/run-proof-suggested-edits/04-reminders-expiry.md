# Phase 4: reminders and expiry

**Status:** Implemented, verified locally December 31, 2026. Not deployed; flag off.

## Worker: `src/workers/edit-suggestion-worker.js`

Copy the shape of `src/workers/unpaid-order-worker.js` (interval with an `isRunning` guard)
and register it in `src/server.js`. It does nothing when the flag is off.

On each run:

1. Expire pending suggestions past `expiresAt` with a conditional update on `status`, then
   send `result.edit_responded` to the proposer and organizer.
2. Send the day-2 and day-4 reminders. Claim each reminder with a conditional update before
   sending, so two processes cannot send it twice.
3. Supersede pending suggestions whose entry is missing or is no longer `submitted` or
   `approved`.

Expiry never changes an entry value or status. If a run is delayed, send at most one
reminder per suggestion per run.

## Tests

With an injected clock: each reminder once, none after a response, expiry once, concurrent
runs, flag off.
