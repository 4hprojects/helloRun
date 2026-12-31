# Phase 5: annotator role

**Status:** Implemented, verified locally December 31, 2026. Not deployed; flag off.

## Role

- Add `isAnnotator` (boolean, default false) to `src/models/User.js`. Do not add a `role`
  value; `role` is checked across the application.
- A full admin grants and revokes it from the admin user screen. Audit both actions.
- Include the field in `AUTH_LOCAL_USER_FIELDS` (`src/middleware/auth.middleware.js`).
- Revoking takes effect on the next request. Pending suggestions stay and can be withdrawn.

## Access

- New routes under `/annotator`: a queue of `submitted` and `approved` entries across
  published and closed events, filtered by event and flag state, and a detail page with proof, values,
  OCR reading and the suggestion form.
- Allowed: view proof, suggest, withdraw own suggestion.
- Refused: approve, reject, clarify, reverse, direct edit, exports.
- Show only what checking a proof needs: runner name, event, values and proof. Do not show
  email, address, phone, payment data or emergency contacts.
- Hide the annotator's own entries. Exclude guest entries.
- `propose` authorizes an annotator by `isAnnotator`, not by event access.
- Check how the existing review page serves proof files and apply the same access rules.
- Log proof views if the platform already logs them for reviewers.

## Before enabling

The owner confirms the privacy policy covers annotator access.

## Tests

Route guards for every allowed and refused action, the field limits above, own-entry
exclusion, and revocation.
