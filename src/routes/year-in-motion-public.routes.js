'use strict';
const express = require('express');
const router = express.Router();
const service = require('../services/year-in-motion.service');
const campaign = require('../services/year-in-motion-campaign.service');
const { requireCsrfProtection } = require('../middleware/csrf.middleware');
const { createRateLimiter } = require('../middleware/rate-limit.middleware');
const limiter = createRateLimiter({ windowMs: 60000, maxRequests: 30 });
router.get('/year-in-motion/open', limiter, async (req, res) => {
  await campaign.track(req, 'CTA_click');
  res.set('Cache-Control', 'no-store').redirect('/runner/year-in-motion');
});
router.get('/year-in-motion/c/:code', limiter, async (req, res) => {
  const code = campaign.campaignCode(req.params.code);
  if (code) await campaign.track(req, 'CTA_click', { campaign: code });
  res.set('Cache-Control', 'no-store').redirect('/year-in-motion');
});
router.get('/year-in-motion', limiter, async (req, res) => {
  try {
    const settings = await service.getSettings();
    const available = service.operatorEnabled() && settings.enabled && settings.campaignEnabled;
    if (available) await campaign.track(req, 'campaign_landing_view', { campaign: `yim-${service.currentYear('Asia/Manila')}`, settings });
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'same-origin' });
    res.render('pages/year-in-motion', { title: 'Your Year in Motion | HelloRun', available, campaignCopy: settings.publicCopy || 'Your approved HelloRun activity, one year at a time.' });
  } catch (_) { res.status(503).send('Year in Motion is temporarily unavailable. Please retry.'); }
});
router.post('/api/year-in-motion/events', limiter, requireCsrfProtection, async (req, res) => {
  if (!['CTA_click', 'recap_completed', 'share_requested'].includes(req.body.event)) return res.status(400).json({ success: false });
  await campaign.track(req, req.body.event);
  return res.status(204).end();
});
module.exports = router;
