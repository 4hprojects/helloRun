# Payment Verification Routine

How event owners and co-organizers check manual payments (GCash, Maya, bank transfer).
Never write account numbers, wallet logins, or receipt images in this repository.

**The rule:** a receipt picture is not proof of payment. A payment is confirmed only after
the event owner finds the money in the receiving account.

## Roles

| Role | Can do |
|---|---|
| Co-organizer, two-step approval on | Check receipts, mark them ready or a problem, ask the runner to fix them |
| Event owner or administrator | All of the above, plus approve and reverse |

Two-step approval is a setting of each event, off by default. The owner turns it on at the
top of **Payment Proof Review**. A co-organizer needs an approved organizer account. They do
not need, and must not be given, a wallet or bank login. Nobody can approve their own
payment.

## Daily routine

1. **Co-organizer: To check.** Compare amount, payee, date, and reference with the order.
   Read the yellow flags. Choose **Ready for approval** or **Has a problem** with a note.
2. **Owner: Ready for approval.** Open the receiving account and find the transfer. Enter
   the amount and reference shown there, not the ones on the receipt. Tick **I saw this
   money arrive**, then approve.
3. **Owner: Problems.** Follow up each note. Leave a payment here while money is missing.
4. **Owner: daily close.** Compare the day's approved payments with each account's history.

## Exceptions

| Case | What to do |
|---|---|
| Unclear receipt | **Ask the runner to fix it**, with a reason |
| Short payment | Enter the amount that arrived and tick **The amount is different**. The runner is asked for the rest, and only the rest is due |
| Overpayment | Same steps. The order is approved and the extra is recorded as a refund owed |
| Reference already used | The approval is blocked and names the other registration. Check both |
| No reference in the account | Open **No reference, or a different amount** and write why |
| Money not found | **Money not found, or another problem**. Never approve from the picture |
| Approved by mistake | **Approved**, then **Reverse this approval**. The receipt returns to the queue. Blocked once the package has shipped |
| Receipt for a closed order | It arrives in **Problems**. If the money arrived, approve it and the registration reopens. If its category is full, add a slot first or return the money |

## Unpaid orders

**Close unpaid orders** at the top of **Payment Proof Review** is a setting of each event, off
by default. When it is on, new registrations that owe a payment get a reminder after 24
hours and close after 72 hours. Orders with a receipt waiting, or with any confirmed payment,
stay open. Turning it off clears the deadlines of orders that are still open.

## Merch for registered runners

**Start merch sales** in the same place lets registered runners add a shipped package. It
needs at least one package with physical items and the payment details. It is off by default.

- Merch orders are in the same queue, marked **Merch added after registering**. Check and
  approve them the same way. The amount due is the package price less the entry fee paid.
- Approving puts the package on the registration. Reversing takes it off; the runner stays
  registered. If the runner's registration also needs reversing, reverse the merch first.
- New runners see the merch in their confirmation email and get one follow-up after three
  days. Nobody who registered earlier is emailed automatically.
- To tell earlier runners, run `node src/scripts/send-merch-offer.js --event <slug>`, check
  the counts, then repeat it with `--apply`. Nobody gets the offer twice.
- Stopping sales hides the offer. Orders that are already open can still be paid.

## Reversals and refunds

Reversing keeps a bib number or participant badge that was already issued. HelloRun records
a refund owed after an overpayment, but sending and recording refunds is not built yet.

## Records

Each receipt has a payment record with what the runner stated, the check result, and the
confirmed amount and reference. Every decision is also in the audit log.
