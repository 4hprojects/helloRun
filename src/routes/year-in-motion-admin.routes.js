'use strict';
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { requireAdmin, requireFullAdmin } = require('../middleware/auth.middleware');
const { requireCsrfProtection } = require('../middleware/csrf.middleware');
const { createRateLimiter } = require('../middleware/rate-limit.middleware');
const { recordCriticalAuditEvent, recordCriticalAuditEventInBackground } = require('../services/critical-audit.service');
const service = require('../services/year-in-motion.service');
const { Job } = require('../models/YearInMotion');
const { wrap } = require('./year-in-motion.routes');
const limiter = createRateLimiter({ windowMs: 600000, maxRequests: 20, keyFn: (req) => `yim-admin:${req.session?.userId}` });
router.use('/admin/year-in-motion', requireAdmin, requireFullAdmin);
router.get('/admin/year-in-motion', wrap(async (req, res) => {
  const settings = await service.getSettings();
  const jobs = await Job.aggregate([{ $group: { _id: '$state', count: { $sum: 1 } } }]).option({ maxTimeMS: 3000 });
  res.render('admin/year-in-motion', { title: 'Year in Motion operations', settings, health: service.health,
    jobs, analytics: await require('../services/year-in-motion-campaign.service').aggregates(), operatorEnabled: service.operatorEnabled() });
}));
router.post('/admin/year-in-motion/settings', requireCsrfProtection, limiter, wrap(async (req, res) => {
  const previous = await service.getSettings();
  const version = Number(req.body.version);
  if (version !== previous.version) throw service.fail('Settings changed. Reload before saving.', 409);
  const reason = String(req.body.reason || '').trim();
  if (reason.length < 5 || reason.length > 500) throw service.fail('Give a reason of 5–500 characters.');
  const publicCopy = String(req.body.publicCopy || '').trim();
  if (!publicCopy || publicCopy.length > 500 || /[<>\u0000-\u001f]/u.test(publicCopy)) throw service.fail('Use plain campaign copy of at most 500 characters.');
  const values = Object.fromEntries(['enabled', 'exportEnabled', 'campaignEnabled', 'analyticsEnabled'].map((key) => [key, req.body[key] === 'on' || req.body[key] === true]));
  // Persist an audit record before changing switches; an audit outage blocks this control.
  await recordCriticalAuditEvent({ actorMongoUserId: req.session.userId, action: 'year_in_motion.settings_change_requested', targetType: 'year_in_motion', targetId: 'settings',
    statusFrom: JSON.stringify({ enabled: previous.enabled, exportEnabled: previous.exportEnabled, campaignEnabled: previous.campaignEnabled, analyticsEnabled: previous.analyticsEnabled }), statusTo: JSON.stringify(values), notes: reason, occurredAt: new Date() });
  let result;
  try {
    if (version === 0) result = await service.Settings.create({ key: 'year-in-motion', ...values, publicCopy, reason, changedBy: req.session.userId, version: 1 });
    else result = await service.Settings.findOneAndUpdate({ key: 'year-in-motion', version }, { $set: { ...values, publicCopy, reason, changedBy: req.session.userId }, $inc: { version: 1 } }, { new: true, runValidators: true });
  } catch (error) { if (error.code !== 11000) throw error; }
  if (!result) throw service.fail('Concurrent change detected. Reload before saving.', 409);
  recordCriticalAuditEventInBackground({ actorMongoUserId: req.session.userId, action: 'year_in_motion.settings_changed', targetType: 'year_in_motion', targetId: 'settings', statusTo: String(result.version), notes: reason, occurredAt: new Date() });
  res.redirect('/admin/year-in-motion');
}));
router.post('/admin/year-in-motion/recompute', requireCsrfProtection, limiter, wrap(async (req, res) => {
  const year = service.validateYear(req.body.year);
  if (!mongoose.isValidObjectId(req.body.runnerId)) throw service.fail('Enter a valid runner reference.');
  await service.runner(req.body.runnerId);
  const reason = String(req.body.reason || '').trim();
  if (reason.length < 5 || reason.length > 500) throw service.fail('Give a reason of 5–500 characters.');
  await recordCriticalAuditEvent({ actorMongoUserId: req.session.userId, action: 'year_in_motion.recompute_requested', targetType: 'year_in_motion', targetId: String(year), notes: reason, occurredAt: new Date() });
  const key = require('../utils/year-in-motion-identity').hash([req.body.runnerId, year]);
  await Job.updateOne({ key, state: { $ne: 'running' } }, { $set: { runnerId: req.body.runnerId, year, state: 'pending', attempts: 0, requestedBy: req.session.userId, errorCode: '' }, $setOnInsert: { key } }, { upsert: true }).catch((error) => { if (error.code !== 11000) throw error; });
  res.redirect('/admin/year-in-motion');
}));
router.post('/admin/year-in-motion/identity', requireCsrfProtection, limiter, wrap(async (req, res) => {
  await require('../services/year-in-motion-review.service').reviewIdentity({ firstId: req.body.firstId, secondId: req.body.secondId, decision: req.body.decision, reason: req.body.reason, actor: req.session.userId });
  res.redirect('/admin/year-in-motion');
}));
module.exports = router;
