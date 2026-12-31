# Phase 6: per-event annotators

**Status:** Implemented, verified locally December 31, 2026. Not deployed; flag off.

## Who can do what

- The primary event owner and admins invite, resend, cancel and remove annotators for one
  event, from the Event team section of the organizer event page. Co-organizers cannot.
- The invited person needs an active, verified account and accepts within seven days.
- An event annotator sees proofs and values of that event only and can suggest edits. They
  cannot approve, reject, edit values, export or manage the event.
- The admin platform annotator flag from phase 5 stays and covers all events.
- The owner and active co-organizers are not invited; they can already suggest.

## Records and routes

- `src/models/EventAnnotator.js`, separate from `EventCoOrganizer` because an active
  co-organizer record grants full event management.
- `src/services/event-annotator.service.js`
- `/organizer/events/:eventId/annotators` (management)
- `/annotator/invitations/:token` and `/annotator/invitations/account/:membershipId`

Removal applies on the next request. A pending suggestion stays and the organizer can
withdraw it.

## Before enabling

The owner confirms the privacy policy covers annotators chosen by organizers viewing
runner proofs.
