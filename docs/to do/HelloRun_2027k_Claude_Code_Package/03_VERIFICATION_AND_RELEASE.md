# Verification and release

## Registration launch acceptance

| Check | Pass condition |
|---|---|
| Production identity | Exactly one intended 2027 event. Existing records and the 2026 URL still resolve. |
| Public visibility | Event listing and canonical event URL work for a signed-out visitor at launch time. |
| Registration CTA | The live event says “Register for free” or the platform’s equivalent. It does not say “Coming soon” or show the old December 1 opening date. |
| Before January 1 | A standard user can register before the activity window opens. Early registration does not grant credit for a 2026 workout. |
| Registration result | An authorized test runner completes a free registration and can see the event registration. Confirm 2027K and a 2,027 km target, with no merchandise selection or payment step. |
| Deadline handling | Verify Manila time on the UI and stored values. Registration closes after the intended November 30 window. Activities end after the intended December 31 window. Proof submission stays possible through the intended January 14 cutoff. |
| Late registrant | An eligible 2027 activity with a timestamp before the runner registered can count. |
| Proof validation | Verify acceptance of the chosen workout types, including treadmill, rejection for out-of-window activity, and no duplicate annual credit. Confirm verified totals drive digital rewards. |
| Page and media | Banner, poster, badge and copy render on mobile and desktop. Public prices show one ₱1,099 optional bundle with free Philippine shipping. |

Use fixtures or staging to exercise future boundaries and prize awards. Reuse a designated account for the production registration smoke test if available, and record any test registration so results are interpretable. Check that sign-up actions and registration receipts work through the standard flow.

## Merchandise acceptance before activation

- Verify a non-finisher is denied direct purchase, a finisher can choose a valid size, and payment cannot change the catalog price.
- Verify a Philippine address shows ₱1,099 total for one bundle, ₱0 shipping, and local payment instructions after order creation.
- Verify an international address enters quote review, the buyer can accept the displayed total, and the expected invoice is linked to the order. Test in staging or use provider sandbox access if available.
- Verify payment under review, verified payment, shipment and tracking. Verify duplicate proof, mismatched amount, checkout retry and direct request behavior.
- Check the order CTA and public wording against actual rollout state.

## Activation

1. Run the repository’s relevant lint and tests. Add targeted regression coverage where a changed code path has no existing coverage.
2. Use the normal deployment workflow for approved code changes. The event may be configured through the existing organizer or admin flow if the deployed build already meets the registration acceptance criteria.
3. If authorized production access is available, publish the prepared event with immediate public listing and registration opening at or before publication. Use the current Manila timestamp, not a hard-coded launch date. Retain January 1, 2027 as the activity start.
4. Open the public URL and verify the accepted registration flow from the live deployment. If the event or code needs a correction, preserve participant registrations already created. Use the platform’s normal event edit, visibility and code rollback mechanisms.
5. If production access is unavailable, complete the implementation and staging verification that you can, then identify the precise blocker. Report the event as ready for activation only when supported by those checks. Only describe sign-ups as live after verifying them.

Report the commit or PR, environment tested, canonical event URL if known, exact publication/open timestamps in Philippine time if activated, registration evidence, and the merchandise activation state.
