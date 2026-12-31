'use strict';

// Event owners and admins manage the proof annotators of one event.

const express = require('express');
const User = require('../../models/User');
const { requireAuth } = require('../../middleware/auth.middleware');
const { requireCsrfProtection } = require('../../middleware/csrf.middleware');
const { createRateLimiter } = require('../../middleware/rate-limit.middleware');
const { resolveEventAccess } = require('../../services/event-access.service');
const { isEditSuggestionsEnabled } = require('../../utils/edit-suggestion-flag');
const {
  inviteAnnotator,
  resendInvitation,
  cancelOrRevoke,
  getAnnotatorErrorMessage
} = require('../../services/event-annotator.service');

const router = express.Router();
const limiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many annotator changes. Please wait a few minutes and try again.'
});

async function managerAccess(req, res, next) {
  try {
    const user = await User.findById(req.session?.userId).select('_id role').lean();
    const access = isEditSuggestionsEnabled()
      ? await resolveEventAccess({ eventId: req.params.eventId, userId: user?._id, userRole: user?.role })
      : null;
    if (!access) return res.status(404).render('error', { title: 'Event not found', status: 404, message: 'Event not found or inaccessible.' });
    if (!access.canManageTeam) return res.status(403).render('error', { title: 'Owner access required', status: 403, message: 'Only the primary event owner can manage annotators.' });
    req.user = user;
    return next();
  } catch (error) { return next(error); }
}

const guard = [requireAuth, requireCsrfProtection, managerAccess, limiter];

function back(req, res, type, message) {
  return res.redirect(`/organizer/events/${encodeURIComponent(req.params.eventId)}?type=${type}&msg=${encodeURIComponent(message)}#event-team`);
}

router.post('/events/:eventId/annotators', guard, async (req, res) => {
  try {
    const { user } = await inviteAnnotator({ eventId: req.params.eventId, email: req.body.email, invitedBy: req.user._id, actorRole: req.user.role });
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;
    return back(req, res, 'success', `Annotator invitation sent to ${name}.`);
  } catch (error) {
    return back(req, res, 'error', getAnnotatorErrorMessage(error));
  }
});

router.post('/events/:eventId/annotators/:membershipId/:action', guard, async (req, res) => {
  const { eventId, membershipId, action } = req.params;
  if (!['cancel', 'revoke', 'resend'].includes(action)) return res.status(400).send('Invalid action.');
  try {
    const input = { eventId, membershipId, actorId: req.user._id, actorRole: req.user.role };
    if (action === 'resend') await resendInvitation(input);
    else await cancelOrRevoke({ ...input, action });
    const done = { cancel: 'Invitation cancelled.', resend: 'Invitation resent.', revoke: 'Annotator access removed.' };
    return back(req, res, 'success', done[action]);
  } catch (error) {
    return back(req, res, 'error', getAnnotatorErrorMessage(error));
  }
});

module.exports = router;
