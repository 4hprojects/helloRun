# HelloRun Event Pricing, Registration and Payment Framework

Version 1.0 | December 24, 2026 | Implementation specification for Claude Code

## 1. Objective and authority

Implement configurable virtual-event pricing, optional merchandise, package upgrades and mandatory proof of manual payment. Preserve existing registrations and event functionality. Claude Code has authority to inspect the repository, choose compatible implementation details, implement and test without routine confirmation. Do not expose secrets, execute destructive migrations, deploy to production or perform real financial transactions without authorization. Record external dependencies and owner actions while continuing independent work.

## 2. Approved pricing baseline

All amounts are PHP, excluding shipping. The cutoff is February 1, 2027, 00:00 Asia/Manila (January 31 is inclusive). Store timestamps in UTC; this cutoff is January 31, 2027, 16:00 UTC.

| Package code | Display name | Before cutoff | At/after cutoff |
|---|---|---:|---:|
| PARTICIPATION | Participation Only | 0 | 250 |
| MEDAL | Medal Only | 599 | 599 |
| SHIRT | Shirt Only | 599 | 599 |
| BUNDLE | Medal and Shirt | 1099 | 1099 |

- Merchandise prices include participation. Never add PHP 250 to a merchandise package.
- All confirmed registrations receive applicable digital bib, badge, certificate, leaderboard and activity tracking under existing event completion rules. Participation Only has no physical merchandise.
- Existing confirmed free participants retain access after cutoff. No retroactive charges.
- Apply this template to explicitly configured HelloRun events, not indiscriminately to existing events or third-party organizers. Dates, enabled packages, prices and registration windows must be configurable per event. Preserve existing event-specific commitments.
- Distance does not change pricing by default. Shipping is separate, applicable only to physical merchandise. Use configured courier/pickup rates, not invented rates.
- Use integer centavos, server-side calculation and immutable order price snapshots. Never trust client totals.

## 3. Repository audit (first phase)

Inspect current branch, README, agent instructions, package manifests, registration routes, event schemas, payment/order models, merchandise, shipping, authentication, admin roles, storage, OCR, notifications, tests and migrations. Identify existing implementations and reuse them. Check whether HelloPay integration exists and is operational; do not assume it is. Map existing statuses to the state model below rather than introducing duplicate systems. Produce a short audit and implementation checklist before editing. Use existing Node/Express/EJS and database conventions where confirmed by the repository.

## 4. Registration and checkout

1. Display enabled packages, prices, inclusions, cutoff and Philippine timezone. Show shirt size/color only when applicable and configured. Collect delivery address or pickup selection only for physical orders.
2. Server validates event availability, package, inventory/variants, shipping and eligibility; calculate itemized total.
3. For zero total, atomically confirm registration without payment proof.
4. For positive total, create a pending order with unique ID, currency, price version, line items, shipping, credit, total and expiration. Show approved payment instructions and exact payable amount.
5. Participant pays and submits proof. Show pending verification, not payment success.
6. Automated pre-validation flags inconsistencies; authorized payment admin reconciles against actual funds received.
7. On verification, atomically confirm order and activate registration or upgrade; issue notifications and fulfillment eligibility as appropriate.

Use a configurable quote/payment deadline. Proposed default: 24 hours, subject to event closing rules; expired quotes must be repriced, but payments actually made against valid quotes must be routed for reconciliation rather than discarded. Free registration eligibility is based on successful server-side confirmation before cutoff, not merely opening checkout. Handle concurrent requests and duplicate clicks idempotently.

## 5. Package upgrades

Proposed policy accepted as part of the preceding framework: credit verified amounts previously paid for the same event package, excluding shipping and refunded amounts. Never charge participation twice.

| Current package | Target | Additional package amount at baseline |
|---|---|---:|
| Free participation | Medal or Shirt | 599 |
| Free participation | Bundle | 1099 |
| Paid participation (250) | Medal or Shirt | 349 |
| Paid participation (250) | Bundle | 849 |
| Medal or Shirt (599) | Bundle | 500 |

Calculate using actual verified eligible payments and applicable target price, not hardcoded differences. Recalculate shipping separately, credit previously paid shipping only where applicable to the same shipment. Prevent duplicate active upgrade orders and negative balances. Do not auto-refund or downgrade; route exceptions to admin. Preserve existing access and package until upgrade is verified. Respect merchandise cutoff, stock and fulfillment state; disallow self-service upgrades after dispatch unless supported by an explicit policy.

## 6. Mandatory proof of manual payment

For every positive manual payment, including upgrades, require a proof upload before verification. Capture order ID (server generated), payment method, amount, payment date, transaction reference (required when available; otherwise record reason), receipt file and optional remarks. Accept JPG/JPEG, PNG, WebP and PDF. Proposed upload limit: 10 MB, configurable. Validate MIME and file signature, reject unsafe or oversized files, use private storage and authorized short-lived access, strip unnecessary metadata where safe without destroying original evidence. Never expose receipts in public URLs, logs or leaderboard responses. Preserve submission versions and review history. Allow resubmission after rejection or request for clarification.

Pre-validation may use existing OCR to extract amount, date, recipient and reference. Check exact expected amount, currency, recipient, duplicate reference (scoped by provider/account), exact file hash and possible near-duplicate or tampering signals. OCR failure must route to manual review, not block legitimate users. Do not claim image authenticity or auto-approve based on OCR. Admin must verify actual received funds against bank/provider records. Underpayment, overpayment, mismatched references and suspected duplicates require reconciliation; no silent approval. Record verifier, timestamp, reconciliation reference and reason. Prevent one payment from funding multiple orders. For future automated gateways, authenticated verified provider callbacks may replace screenshots; do not implement a new gateway solely for this task.

## 7. HelloPay integration

HelloRun owns event registration, package pricing, shipping, orders and fulfillment. HelloPay, when operational, owns payment instructions, proof storage, pre-validation, reconciliation and confirmation. Inspect existing contract; use an adapter rather than coupling to an assumed API. If unavailable, reuse or implement a local manual-payment adapter with equivalent states. Avoid double verification or duplicated receipts. Configure exactly one authoritative payment provider per order. Authenticate service calls and callbacks, verify order ID, amount, currency and provider transaction, deduplicate event IDs, handle retries and out-of-order events, and provide reconciliation for missed callbacks. Never activate access from an untrusted browser redirect. Keep credentials in environment/secret management. Document configuration and any owner setup.

## 8. Data and state model

Adapt existing models and names; suggested logical entities:

- Event pricing configuration: event ID, timezone, cutoff, registration and merchandise deadlines, enabled packages, prices in centavos, version, shipping rules, variants and audit fields.
- Registration: user/event unique key, status, confirmed package, confirmed timestamp, early eligibility, order references.
- Order: unique ID, user/event, type (registration/upgrade), package, immutable price snapshot, currency, subtotal, credits, shipping, total, provider, expiry, state and timestamps.
- Payment attempt: order, provider/account identifier, amount, reference, proof object key/hash, submission version, OCR flags, state, reviewer and reconciliation metadata.
- Fulfillment: order/registration, items, variant, delivery method, address snapshot, shipment state.
- Audit record: actor, action, target, before/after state (redacted), reason, timestamp and correlation ID.

Payment states: awaiting payment, proof required, pending verification, under review, verified, resubmission required, rejected, expired, refunded. Registration states: pending, confirmed, cancelled (map to existing). Fulfillment states independent: not applicable, pending, ready, shipped, delivered, cancelled. Enforce allowed transitions server-side. Use database transactions where supported or durable idempotent state transitions and reconciliation otherwise. Add unique indexes after checking legacy duplicates. Keep payment proof separate from activity proof.

## 9. Participant and administrator interfaces

Participant: mobile-first package cards, explicit free cutoff, no hidden fee, itemized checkout, payment instructions, secure upload with progress/error feedback, payment status, resubmission, order history and eligible upgrade action. Do not show paid confirmation before verification. Provide accessible labels, keyboard navigation and readable contrast; reuse existing HelloRun design system.

Admin: event pricing template editor with preview, validation and explicit save; payment queue with filters, receipt viewer, OCR flags, actual amount reconciliation, approve/reject/request-resubmission actions and required reasons for exceptions. Restrict access by role and event ownership. Display gross verified revenue, package counts, pending payments, refunds, shipping and upgrade credits separately; do not count pending orders as revenue or double-count upgrades. Export authorized operational data without exposing receipts by default.

## 10. Security, privacy and notifications

Enforce authentication, ownership and role checks on every route, including receipt retrieval. Use existing CSRF protection, rate limits, input validation, secure cookies and upload controls. Avoid logging financial identifiers or personal addresses. Define configurable receipt retention with owner/legal review under applicable Philippine privacy requirements; do not invent a statutory retention period. Use audit trails and least privilege. Notify participants of proof submission, verification, rejection/resubmission and upgrade confirmation through existing in-app/email mechanisms. Queue retries; email failure must not roll back verified payments. Use HelloPay notification ownership where integrated to avoid duplicate emails.

## 11. Migration and rollout

Create additive, backward-compatible migrations with dry-run, backup and rollback instructions. Do not infer payment status from missing legacy receipts. Preserve historical orders and existing confirmed participants. Keep feature disabled by default for legacy events until explicitly configured. Provide seed/template configuration for the approved 2027 schedule, without modifying live events automatically. Test in local/staging with synthetic receipts and sandbox payment adapters. Document feature flag, environment variables, operational setup, monitoring and rollback. Do not deploy automatically.

## 12. Acceptance tests

- January 31, 2027 23:59:59 Manila: participation is free; February 1 00:00:00: PHP 250. Test UTC equivalence and server timezone independence.
- Medal 599, Shirt 599, Bundle 1099 before and after cutoff; no extra participation fee.
- Free confirmed participant retains access after cutoff; no proof required for zero total.
- Paid registration remains pending without proof and until actual payment verification.
- All five upgrade cases in section 5 produce expected differences; shipping is separate and no duplicate credit.
- Invalid variant, disabled package, expired quote, closed event, stock conflict and manipulated client total rejected safely.
- Invalid file type, oversized upload, unauthorized receipt access, duplicate references/hashes, OCR failure and resubmission handled correctly.
- Admin cannot verify without reconciliation evidence; unauthorized users cannot approve or view another user's proof.
- Repeated submissions, concurrent approvals, callback replay and out-of-order callbacks cannot duplicate registration, credit or fulfillment.
- Payment rejection does not revoke previously confirmed free access; failed upgrade leaves existing package intact.
- Legacy events and registrations unaffected; migration dry-run and rollback tested.
- Mobile checkout and admin review tested; existing regression suite passes. Add unit, integration and end-to-end tests using repository tooling.

## 13. Execution and handoff

Implement in phases: (1) audit and design mapping, (2) pricing/configuration and migrations, (3) registration/checkout and upgrades, (4) proof workflow and payment adapter, (5) admin/participant UI and notifications, (6) security, regression tests and rollout documentation. After each phase record files changed, tests run, results and remaining blockers. Continue independent phases if external setup is missing. Maintain a concise implementation progress file in the repository's existing documentation directory.

Final deliverables: working code, migrations, tests, configuration example, admin/user workflow documentation, rollout/rollback instructions, test results and a list of owner actions. Explicitly distinguish completed, tested, untested and blocked work. Owner actions may include enabling event template, confirming supplier prices and shipping, configuring authorized payment accounts, appointing reviewers, confirming retention and connecting HelloPay. No fabricated test results or production-readiness claims.

## 14. Claude Code kickoff prompt

Read this entire specification and repository instructions. Audit the existing HelloRun implementation first, then implement the complete framework in phases. Reuse existing architecture and avoid unnecessary rewrites. You have authority to make compatible technical decisions without routine confirmation. Keep the approved prices, cutoff and mandatory manual payment proof unchanged. If an external dependency or owner action blocks a task, document it and continue other work. Use synthetic data for testing. Do not deploy, move real funds, expose secrets or destructively modify production data. Finish with verified test results, changes, limitations, rollout instructions and owner action checklist.
