'use strict';

// Proof annotators check values on any published event and suggest corrections. There is
// deliberately no approve, reject, clarify, direct-edit or export route here.

const express = require('express');
const User = require('../models/User');
const logger = require('../utils/logger');
const { requireAuth } = require('../middleware/auth.middleware');
const { requireCsrfProtection } = require('../middleware/csrf.middleware');
const { createRateLimiter } = require('../middleware/rate-limit.middleware');
const { getClientIp } = require('../utils/client-ip');
const { isEditSuggestionsEnabled } = require('../utils/edit-suggestion-flag');
const editSuggestionService = require('../services/submission-edit-suggestion.service');
const editSuggestionReview = require('../services/edit-suggestion-review.service');
const { describeChanges } = require('../services/submission-correction.service');
const { listAnnotatorEntries, getAnnotatorEntry } = require('../services/annotator-queue.service');
const eventAnnotators = require('../services/event-annotator.service');

const router = express.Router();
const actionLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 60,
  message: 'Too many suggestions. Please wait before trying again.'
});

function renderError(res, status, title, message) {
  return res.status(status).render('error', { title, status, message });
}

// Read on every request, so removing the role takes effect at once.
async function requireAnnotator(req, res, next) {
  try {
    if (!isEditSuggestionsEnabled()) return renderError(res, 404, '404 - Not Found', 'Page not found.');
    const user = await User.findById(req.session.userId).select('firstName role isAnnotator accountStatus').lean();
    const scope = await eventAnnotators.getAnnotatorScope(user);
    if ((!scope.platform && !scope.eventIds.length) || ['suspended', 'closed', 'restricted'].includes(user?.accountStatus)) {
      return renderError(res, 403, '403 - Access Denied', 'Only proof annotators can open this page.');
    }
    req.annotator = user;
    req.annotatorScope = scope;
    return next();
  } catch (error) {
    logger.error('Annotator access check failed:', error);
    return renderError(res, 500, 'Server Error', 'An error occurred.');
  }
}

// Invitations come first: the person answering one is not an annotator yet.
function requireFeature(req, res, next) {
  return isEditSuggestionsEnabled() ? next() : renderError(res, 404, '404 - Not Found', 'Page not found.');
}

const findRespondent = (req) => User.findById(req.session.userId)
  .select('_id email emailVerified accountStatus').lean();

async function showInvitation(req, res, next, lookup, formAction) {
  try {
    const user = await findRespondent(req);
    const resolved = await eventAnnotators.resolveInvitation(lookup);
    return res.render('annotator/invitation', {
      title: 'Annotator invitation',
      event: resolved.ok ? resolved.event : null,
      blocked: resolved.ok ? eventAnnotators.checkRecipient(resolved.membership, user) : '',
      formAction
    });
  } catch (error) { return next(error); }
}

async function answerInvitation(req, res, next, lookup) {
  try {
    const user = await findRespondent(req);
    const decision = req.body.decision === 'decline' ? 'decline' : 'accept';
    const result = await eventAnnotators.respondToInvitation({ ...lookup, user, decision });
    if (!result.ok) {
      const forbidden = ['account_mismatch', 'account_ineligible'].includes(result.reason);
      return renderError(res, forbidden ? 403 : 400, 'Invitation unavailable', forbidden
        ? 'Sign in with the active, verified account that received this invitation.'
        : 'This invitation is no longer available.');
    }
    return res.redirect(decision === 'accept'
      ? '/annotator/submissions'
      : `/runner/dashboard?type=success&msg=${encodeURIComponent('Invitation declined.')}`);
  } catch (error) { return next(error); }
}

const answerGuard = [requireAuth, requireCsrfProtection, actionLimiter, requireFeature];

router.get('/invitations/account/:membershipId', requireAuth, requireFeature, (req, res, next) => (
  showInvitation(req, res, next, { membershipId: req.params.membershipId }, `/annotator/invitations/account/${req.params.membershipId}`)
));
router.post('/invitations/account/:membershipId', answerGuard, (req, res, next) => (
  answerInvitation(req, res, next, { membershipId: req.params.membershipId })
));
router.get('/invitations/:token', requireAuth, requireFeature, (req, res, next) => (
  showInvitation(req, res, next, { token: req.params.token }, `/annotator/invitations/${req.params.token}`)
));
router.post('/invitations/:token', answerGuard, (req, res, next) => (
  answerInvitation(req, res, next, { token: req.params.token })
));

const guard = [requireAuth, requireAnnotator];
const mutationGuard = [requireAuth, requireCsrfProtection, actionLimiter, requireAnnotator];

router.get('/submissions', guard, async (req, res) => {
  try {
    const queue = await listAnnotatorEntries({
      annotatorId: req.annotator._id,
      scope: req.annotatorScope,
      eventId: String(req.query.eventId || ''),
      flagged: req.query.flagged === '1',
      page: req.query.page
    });
    const items = await editSuggestionReview.addSuggestionBadges(queue.items);
    return res.render('annotator/submissions', { title: 'Proof annotation - HelloRun', ...queue, items });
  } catch (error) {
    logger.error('Annotator queue failed:', error);
    return renderError(res, 500, 'Server Error', 'An error occurred while loading the queue.');
  }
});

router.get('/submissions/:submissionId', guard, async (req, res) => {
  try {
    const found = await getAnnotatorEntry({ annotatorId: req.annotator._id, scope: req.annotatorScope, submissionId: req.params.submissionId });
    if (!found) return renderError(res, 404, '404 - Not Found', 'Entry not found.');
    const panel = await editSuggestionReview.buildReviewerPanel(found.entry, {
      viewerId: req.annotator._id, describeChanges
    });
    // Only the person who sent a suggestion may withdraw it from this page.
    const latest = panel?.latest;
    return res.render('annotator/submission', {
      title: 'Check entry - HelloRun',
      entry: found.entry,
      row: found.row,
      panel: latest && latest.status === 'pending' && latest.proposedBy !== String(req.annotator._id)
        ? { ...panel, latest: { ...latest, canWithdraw: false } }
        : panel,
      message: ['success', 'error'].includes(req.query.type)
        ? { type: req.query.type, text: String(req.query.msg || '').slice(0, 300) }
        : null
    });
  } catch (error) {
    logger.error('Annotator entry failed:', error);
    return renderError(res, 500, 'Server Error', 'An error occurred while loading the entry.');
  }
});

function parseElapsedInput(value) {
  const raw = String(value || '').trim();
  if (!raw) return undefined;
  const match = raw.match(/^(\d{1,3}):([0-5]\d):([0-5]\d)$/);
  if (!match) return NaN;
  return ((Number(match[1]) * 3600) + (Number(match[2]) * 60) + Number(match[3])) * 1000;
}

function action(run) {
  return async (req, res) => {
    const back = (type, msg) => res.redirect(`/annotator/submissions/${encodeURIComponent(req.params.submissionId)}?type=${type}&msg=${encodeURIComponent(msg)}#suggest-edit`);
    try {
      const found = await getAnnotatorEntry({ annotatorId: req.annotator._id, scope: req.annotatorScope, submissionId: req.params.submissionId });
      if (!found) return renderError(res, 404, '404 - Not Found', 'Entry not found.');
      return back('success', await run(req));
    } catch (error) {
      logger.warn('Annotator action refused:', { submissionId: req.params.submissionId, error: error.message });
      return back('error', error.message || 'The suggestion could not be saved.');
    }
  };
}

router.post('/submissions/:submissionId/edit-suggestions', mutationGuard, action(async (req) => {
  await editSuggestionService.propose({
    submissionId: req.params.submissionId,
    actorUserId: req.annotator._id,
    actorRole: req.annotator.role,
    asAnnotator: true,
    changes: {
      distanceKm: req.body.distanceKm || undefined,
      elapsedMs: parseElapsedInput(req.body.elapsed),
      runDate: req.body.runDate || undefined
    },
    note: req.body.note,
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent')
  });
  return 'Suggestion sent. The runner was notified.';
}));

router.post('/submissions/:submissionId/edit-suggestions/:suggestionId/withdraw', mutationGuard, action(async (req) => {
  await editSuggestionService.withdraw({
    suggestionId: req.params.suggestionId,
    submissionId: req.params.submissionId,
    actorUserId: req.annotator._id,
    actorRole: req.annotator.role,
    ownOnly: true,
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent')
  });
  return 'Suggestion withdrawn.';
}));

module.exports = router;
