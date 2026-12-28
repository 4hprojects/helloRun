'use strict';

/**
 * Runner withdrawal of the optional OCR model-improvement consent (Phase 3).
 * Excludes every training sample cut from this entry's screenshot from future datasets.
 * It does not change the entry or its review. Models already trained are not "untrained"
 * by this (doc 05 "Retention and research").
 */

const mongoose = require('mongoose');
const logger = require('../utils/logger');
const Submission = require('../models/Submission');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const TrainingSample = require('../models/TrainingSample');
const { recordOcrAudit } = require('../services/ocr/ocr-audit.service');
const passwordService = require('../services/password.service');
const { checkPasswordUpdateThrottle, registerPasswordUpdateAttempt } = require('../utils/password-attempt-throttle');

const OCR_PASSWORD_ERRORS = Object.freeze({
  missing: 'Enter your password to change this setting.',
  incorrect: 'That password is incorrect. Your setting was not changed.',
  locked: 'Too many incorrect passwords. Wait up to 15 minutes and try again.'
});

exports.getOcrPasswordError = (code) => (Object.hasOwn(OCR_PASSWORD_ERRORS, String(code)) ? OCR_PASSWORD_ERRORS[code] : '');

/** Returns an error code, or '' when the change may go ahead. */
async function checkOcrPreferencePassword(user, req) {
  // Accounts that only sign in with Google have no password to check.
  if (!user.passwordHash) return '';
  if (!checkPasswordUpdateThrottle(req.session).allowed) return 'locked';
  const password = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  if (!password) return 'missing';
  const matches = await passwordService.comparePassword(password, user.passwordHash);
  registerPasswordUpdateAttempt(req.session, matches);
  return matches ? '' : 'incorrect';
}

exports.withdrawOcrTrainingConsent = async (req, res) => {
  const submissionId = String(req.params.submissionId || '');
  const back = `/runner/submissions/${encodeURIComponent(submissionId)}`;
  if (!mongoose.isValidObjectId(submissionId)) return res.status(404).render('error', { title: 'Not Found', status: 404, message: 'Submission not found.' });
  try {
    const runnerId = req.session?.userId;
    const filter = { _id: submissionId, runnerId, 'ocrTrainingConsent.granted': true };
    const update = { $set: { 'ocrTrainingConsent.granted': false, 'ocrTrainingConsent.withdrawnAt': new Date() } };
    let result = await Submission.updateOne(filter, update);
    let kind = 'run_submission';
    if (!result.matchedCount) {
      result = await AccumulatedActivitySubmission.updateOne(filter, update);
      kind = 'accumulated_activity';
    }
    if (!result.matchedCount) return res.redirect(back);
    const excluded = await TrainingSample.updateMany(
      { 'sourceEntry.id': submissionId, status: { $ne: 'excluded' } },
      { $set: { status: 'excluded', eligibility: 'ineligible', exclusionReason: 'consent_withdrawn' }, $addToSet: { ineligibleReasons: 'consent_withdrawn' }, $inc: { __v: 1 } }
    );
    await recordOcrAudit({
      action: 'ocr.training_consent_withdrawn',
      targetType: kind,
      targetId: submissionId,
      statusFrom: 'granted',
      statusTo: 'withdrawn',
      details: { samplesExcluded: Number(excluded.modifiedCount || 0) },
      req
    });
    return res.redirect(back);
  } catch (error) {
    logger.error('[ocr-consent] withdrawal failed', { error: error?.message });
    return res.status(500).render('error', { title: 'Server Error', status: 500, message: 'Could not withdraw permission. Please try again.' });
  }
};

/**
 * Account-level objection (opt-out) to OCR improvement use, for past and future entries.
 * Changing it needs the account password, when the account has one.
 * Opting out excludes every existing sample from this runner from future datasets.
 */
exports.updateOcrTrainingPreference = async (req, res) => {
  const back = '/runner/profile?section=notifications#ocr-training';
  try {
    const User = require('../models/User');
    const { excludeSamplesForRunner } = require('../services/ocr/training-sample.service');
    const runnerId = req.session?.userId;
    const optedOut = String(req.body?.optedOut || '') === '1';
    const user = await User.findById(runnerId).select('passwordHash').lean();
    if (!user) return res.redirect('/login');
    const passwordError = await checkOcrPreferencePassword(user, req);
    if (passwordError) return res.redirect(`/runner/profile?section=notifications&ocrPassword=${passwordError}#ocr-training`);
    const result = await User.updateOne(
      { _id: runnerId },
      { $set: { ocrTrainingOptOut: { optedOut, at: new Date() } } }
    );
    if (!result.matchedCount) return res.redirect('/login');
    const excluded = optedOut ? await excludeSamplesForRunner(runnerId, 'participant_objected') : 0;
    await recordOcrAudit({
      action: optedOut ? 'ocr.training_objection_recorded' : 'ocr.training_objection_withdrawn',
      targetType: 'user',
      targetId: String(runnerId),
      statusFrom: optedOut ? 'allowed' : 'objected',
      statusTo: optedOut ? 'objected' : 'allowed',
      details: { samplesExcluded: excluded },
      req
    });
    return res.redirect(back);
  } catch (error) {
    logger.error('[ocr-consent] preference update failed', { error: error?.message });
    return res.status(500).render('error', { title: 'Server Error', status: 500, message: 'Could not save your choice. Please try again.' });
  }
};
