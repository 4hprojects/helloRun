# Implementation and merchandise

## Phase 1. Inspect and configure

Check the latest main branch and its repository instructions. A read-only review found the relevant entry points below. Resolve paths and current behavior before editing because the repository may have advanced.

| Concern | Start here |
|---|---|
| Event builder | src/views/organizer/create-event.ejs and src/services/event-form.service.js |
| Public event page | src/views/pages/event-details.ejs and src/utils/event-public-view.js |
| Checkout and proof | src/routes/shop.routes.js, src/controllers/shop.controller.js, and src/views/pages/order-payment.ejs |

The builder supports immediate public listing, separate registration and virtual activity dates, Asia/Manila inputs, and distance inferred from the configured category. Verify the normalized target is exactly 2027. Look for an existing draft by name and slug before creating one through the supported organizer or admin entry point. Keep the 2026 event and existing links intact.

## Phase 2. Deliver the public page

Use the current public event template, header, design system, and registration entry points. Treat the reference screenshot as layout guidance. Reuse existing hero, schedule, proof guide, rewards, FAQ, and poster components where available.

- Upload event-banner.png as the text-free hero and event-poster.png as the portrait poster through the existing media workflow.
- Upload finisher-badge.png through the supported badge/media flow. Use the existing certificate template workflow. If it needs an event-specific template, configure and test one using supported tooling.
- The landing-page-reference.png is a visual reference. Keep page heading, price and dates as accessible HTML.
- The medal-design-reference.png contains the approved medal front and back alongside an older shirt treatment. Use only its medal views. Use shirt-design-reference.png for the latest shirt mockup. Treat both as concept artwork until product samples are available.
- Use the event’s optional rewards content or an existing product surface for the bundle presentation. If a code addition is needed for the photo-and-price card, make it reusable and conditional on event configuration. The public card leads with availability after completion. The order action belongs in a verified finisher's dashboard.
- On mobile, place the goal and free registration action before the merchandise. Use meaningful alt text for informative art and decorative treatment for the redundant hero image.

## Phase 3. Reuse the shop for finisher orders

Use one product with shirt-size variants at ₱1,099 in PHP. Persist the verified catalog price on the order. Handle shipping by delivery destination. Use existing shop, proof, fulfillment and tracking behavior where it fits.

- Gate ordering server-side on the account’s verified completion of this exact event using the canonical completion result. Apply the check at all order entry points that can add or purchase the product, including direct requests and existing cart links. Recheck eligibility at checkout.
- Domestic orders require the selected size and a Philippine address. The shipping fee is ₱0 and the total is ₱1,099 for one bundle. Display payment instructions only in the intended signed-in order flow. Support GCash, Maya, MariBank and CIMB through configured manual instructions. QR images are available for GCash, Maya and CIMB from the organizer. For MariBank use manual details unless a QR is supplied.
- Show the selected recipient, exact order total, ways to copy transfer details or save the QR, and a reference field. A submitted receipt moves the payment to review. Mark it paid after confirming the actual incoming amount and transaction reference. Prevent assigning the same transfer to two orders using existing payment identity rules.
- An international address routes to an order quote request, with no generic domestic transfer instructions or immediate payment. Record the quote amount, delivery address, service, what the buyer must pay on delivery if known, and quote acceptance. After acceptance, use the organizer’s configured PayPal business invoicing workflow to send an itemized PHP invoice referencing the order. Reconcile payment before fulfillment, use the matching confirmed shipment address, and record tracking. Domestic address delivery remains available to overseas buyers.
- Keep account numbers, payment QR originals, receipt files, production credentials and the PayPal sender configuration out of this package, the application source tree, and the public event page. Use the organizer-provided details in the intended authorized configuration. Confirm the displayed recipient before enabling payment.
- If the existing shop lacks a finisher gate or the international quote workflow, deliver the smallest changes consistent with the repository. Keep any unverified order path disabled with the preview wording from 01. No order should collect payment before merchandise ordering is operational.

Implementation and activation may span separate releases. The first release must meet the registration checks in 03. Report merchandise implementation and activation status independently.
