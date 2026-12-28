# Event Promotion Feature — Implementation Record

## Document Role
- **Purpose:** Spec and implementation tracker for the organiser/admin event promotion (bulk email) feature.
- **Status:** Implemented through the July 5 delivery fixes; residual follow-ups
  are tracked in `../improvement-plan/event-promotion-follow-ups.md`.

---

## Feature Summary

Organisers and admins can email runner audiences about upcoming events directly from the platform.

- **Organiser scope:** Own runner pool only (previous participants OR runners who haven't joined their events). Daily cap: 25 emails/day (basic package).
- **Admin scope:** Any published event that is open for registration, any audience (including all runners). Queued; all admin campaigns share 20 emails/day (`ADMIN_PROMOTION_DAILY_LIMIT`).
- **Platform email limit:** Resend free tier — 100 emails/day total.
- **Email content:** Auto-generated professional template with event poster, event details, and "Register Now" CTA.

---

## Implementation Status

| Phase | Description | Status | Completed |
|-------|-------------|--------|-----------|
| 1a | `EventPromotion` MongoDB model | ✅ Done | Jun 30, 2026 |
| 1b | `sendEventPromotionEmail` HTML template in email.service.js | ✅ Done | Jun 30, 2026 |
| 1c | Register `event.promotion` event key in communication.service.js | ✅ Done | Jun 30, 2026 |
| 2 | Organiser promotion page (GET/POST /organizer/promote + preview AJAX) | ✅ Done | Jun 30, 2026 |
| 3 | Admin promotion page (GET/POST /admin/promote + preview AJAX) | ✅ Done | Jun 30, 2026 |
| 4 | Polish, tests, CLAUDE.md fix, commit, push, docs update | ✅ Done | Jun 30, 2026 |
| 5 | Admin dashboard discoverability link for `/admin/promote` | ✅ Done | Jul 3, 2026 |
| 6 | Refinement: event-promotion opt-out UI, unsubscribe route, opt-out-aware recipient preview/send | ✅ Done | Jul 3, 2026 |
| 7 | Refinement: campaign outcome counts for sent/skipped/suppressed/failed/queued sends | ✅ Done | Jul 3, 2026 |
| 8 | Admin selected email recipient mode for `/admin/promote` | ✅ Done | Jul 3, 2026 |
| 9 | Admin daily promotion queue, 20 emails/day shared | ✅ Done, not deployed | Dec 29, 2026 |

---

## Phase Details

### Phase 1 — Foundation

**1a. `src/models/EventPromotion.js`**
Fields: `organizerId`, `eventId`, `audience` (previous_participants / non_participants / all_runners), `recipientCount`, `dateKey` (YYYY-MM-DD), `status` (sending/completed/failed), `adminTriggered`, `sentAt`, `createdAt`.
Indexes: `{ organizerId, dateKey }` and `{ eventId, dateKey }`.

**1b. `src/services/email.service.js`**
New function `sendEventPromotionEmail(to, firstName, eventTitle, posterUrl, eventUrl, organiserName)`.
- 600px max-width container, orange gradient header.
- Event poster image inline (CDN URL from `Event.posterImageUrl || bannerImageUrl`).
- Subject: `Don't miss it: {eventTitle} — Register Now`
- "Register Now" CTA button.
- Footer attribution + opt-out note.

**1c. `src/services/communication.service.js`**
Add `case 'event.promotion'` to `sendEventEmail()` switch.
Seed `CommunicationEventSetting` for `event.promotion` (priority: low, email: true, inApp: false).

### Phase 2 — Organiser Page

Routes in `src/routes/organiser/event-management.js`:
- `GET /organizer/promote` — page with event picker + audience selector + quota bar + campaign history
- `GET /organizer/promote/preview` — JSON: recipient count + quota status
- `POST /organizer/promote` — validate quota → resolve audience → fan-out via `notifyWithRetryInBackground`

View: `src/views/organizer/event-promote.ejs`

Daily quota: 25 emails/day tracked via `EventPromotion` aggregate on `(organizerId, dateKey)`.

### Phase 3 — Admin Page

Routes in `src/routes/admin.routes.js`:
- `GET /admin/promote`, `GET /admin/promote/preview`, `POST /admin/promote`

Handlers in `src/controllers/admin/events.controller.js`.
View: `src/views/admin/promote.ejs`

Admin extras: all-runners audience option and a shared daily queue.

Queue (Dec 29, 2026): `POST /admin/promote` creates a `scheduled` campaign whose `deliveries` list is the queue. `src/services/promotion-queue.service.js` sends one email per active campaign in turn until the daily limit is used, and `src/workers/promotion-queue-worker.js` continues it from 9:00 AM Philippine time. `PromotionDailyUsage` holds the daily count by Manila date. Slots and recipients are claimed atomically, so two servers cannot exceed the limit or email a runner twice. `POST /admin/promote/:id/cancel` drops waiting recipients. A delivery status of `pending` means waiting for a batch; `queued` means a failed send awaiting retry.

Dashboard discoverability: the admin promotion send flow exists at `/admin/promote` and is linked from the Admin Dashboard tools and shortcuts sections.

Refinement: `event.promotion` is now available in runner notification preferences, the email footer `/unsubscribe?key=event.promotion` path is backed by a route, and admin/organiser preview + send recipient resolution excludes users who opted out of event promotion emails.

Campaign outcome refinement: promotion sends now use the reliable communication path directly, record selected/sent/skipped/suppressed/failed/queued counts on `EventPromotion`, and show outcome detail in admin and organiser campaign history.

Admin selected-recipient refinement: `/admin/promote` now supports a `selected_emails` audience. Full admins can paste specific email addresses, preview the parsed eligible count, and send the promotion to that selected list. Existing HelloRun users who opted out of `event.promotion` are excluded.

### Phase 4 — Ship

- Fix CLAUDE.md ("Nodemailer" → "Resend")
- `npm test` full suite
- Commit → push
- Update `docs/STATUS.md` + `docs/ROADMAP.md`

---

## Key Files

| File | Role |
|------|------|
| `src/models/EventPromotion.js` | New — campaign log + quota source |
| `src/services/email.service.js` | Add `sendEventPromotionEmail` |
| `src/services/communication.service.js` | Add `event.promotion` event key case |
| `src/routes/organiser/event-management.js` | Add 3 organiser promotion routes |
| `src/views/organizer/event-promote.ejs` | New — organiser promotion page |
| `src/routes/admin.routes.js` | Add 3 admin promotion routes |
| `src/controllers/admin/events.controller.js` | Add 3 admin promotion handlers |
| `src/views/admin/promote.ejs` | New — admin promotion page |
