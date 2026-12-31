'use strict';
const express = require('express');
const router = express.Router();
router.use(['/runner/year-in-motion', '/api/runner/year-in-motion'], (req, res, next) => {
  res.set({ 'Cache-Control': 'private, no-store', 'CDN-Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
  next();
});
const { requireAuth, requireRunnerWorkspace, requireRunnerWorkspaceJson } = require('../middleware/auth.middleware');
const { requireCsrfProtection } = require('../middleware/csrf.middleware');
const { createRateLimiter } = require('../middleware/rate-limit.middleware');
const service = require('../services/year-in-motion.service');
const { formatMetric } = require('../services/year-in-motion-aggregate.service');
const limiter = createRateLimiter({ windowMs: 60000, maxRequests: 30, keyFn: (req) => `yim-read:${String(req.session?.userId || '')}` });
const mutationLimiter = createRateLimiter({ windowMs: 600000, maxRequests: 30, keyFn: (req) => `yim-write:${String(req.session?.userId || '')}` });
const exportLimiter = createRateLimiter({ windowMs: 600000, maxRequests: 10, keyFn: (req) => `yim-export:${String(req.session?.userId || '')}` });
const previewLimiter = createRateLimiter({ windowMs: 600000, maxRequests: 60, keyFn: (req) => `yim-preview:${String(req.session?.userId || '')}` });
const wrap = (fn) => async (req, res) => {
  res.set({ 'Cache-Control': 'private, no-store', 'CDN-Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin' });
  try { await fn(req, res); } catch (error) {
    const status = error.status || 503;
    const message = error.status ? error.message : 'Your summary is temporarily unavailable. Please retry.';
    if (req.path.startsWith('/api/')) return res.status(status).json({ success: false, message });
    return res.status(status).render('error', { title: 'Year in Motion', status, message });
  }
};
async function enabled(req, res, next) {
  try {
    req.yimSettings = await service.getSettings();
    if (!service.operatorEnabled() || !req.yimSettings.enabled) return res.status(404).send('Year in Motion is not available.');
    return next();
  } catch (_) { return res.status(503).send('Year in Motion is temporarily unavailable.'); }
}
const pageGuard = [requireAuth, requireRunnerWorkspace, enabled, limiter];
const apiGuard = [requireRunnerWorkspaceJson, enabled, limiter];
async function page(req, res) {
  const summary = await service.getSummary(req.session.userId, req.params.year || req.query.year);
  const view = req.path.endsWith('/recap') ? 'recap' : req.path.endsWith('/studio') ? 'studio' : 'dashboard';
  const saved = view === 'studio' ? await service.Design.findOne({ runnerId: req.session.userId, year: summary.year }).lean() : null;
  await require('../services/year-in-motion-campaign.service').track(req, { dashboard: 'dashboard_opened', recap: 'recap_started', studio: 'studio_opened' }[view]);
  return res.render(`runner/year-in-motion/${view}`, { title: 'Year in Motion | HelloRun', seo: { robots: 'noindex, nofollow' },
    summary: service.publicSummary(summary), user: summary.user, formatMetric, metricLabels: { ...service.METRICS, ...(summary.coverage.unresolvedBadges > 0 ? { badges: 'Confirmed badges' } : {}) }, sizes: service.SIZES,
    design: saved?.settings || service.normalizeDesign(), designVersion: saved?.version || 0,
    buildRecapStory: service.buildRecapStory, currentYear: service.currentYear(summary.timezone), exportsEnabled: req.yimSettings.exportEnabled });
}
router.get('/runner/year-in-motion', ...pageGuard, wrap(page));
router.get('/runner/year-in-motion/:year/recap', ...pageGuard, wrap(page));
router.get('/runner/year-in-motion/:year/studio', ...pageGuard, wrap(page));
router.get('/api/runner/year-in-motion/:year', ...apiGuard, wrap(async (req, res) => res.json({ success: true, summary: service.publicSummary(await service.getSummary(req.session.userId, req.params.year)) })));
router.get('/api/runner/year-in-motion/:year/design', ...apiGuard, wrap(async (req, res) => {
  const summary = await service.getSummary(req.session.userId, req.params.year);
  const design = await service.Design.findOne({ runnerId: req.session.userId, year: summary.year }).lean();
  res.json({ success: true, settings: design?.settings || service.normalizeDesign(), version: design?.version || 0 });
}));
for (const operation of ['preview', 'export']) {
  router.post(`/api/runner/year-in-motion/:year/${operation}`, ...apiGuard, requireCsrfProtection, operation === 'preview' ? previewLimiter : exportLimiter, wrap(async (req, res) => {
    if (!req.yimSettings.exportEnabled) throw service.fail('Image export is currently unavailable.', 503);
    const summary = await service.getSummary(req.session.userId, req.params.year);
    if (req.body.revision !== summary.revision) throw service.fail('Your activity changed. Refresh your summary before creating an image.', 409);
    const card = req.body.card;
    if (card !== undefined && typeof card !== 'string') throw service.fail('Choose an available recap highlight.');
    if (card !== undefined && req.body.recapRevision !== summary.recap.revision) throw service.fail('Your recap changed. Refresh it before sharing a highlight.', 409);
    const settings = service.normalizeDesign(req.body.settings);
    const png = await require('../services/year-in-motion-renderer.service').renderPng(summary, settings, card);
    // Source revision is checked again after rendering so a reversal during render cannot export stale data.
    const fresh = await service.getSummary(req.session.userId, summary.year);
    if (!fresh.allowedActions.export || fresh.revision !== summary.revision || card !== undefined && fresh.recap.revision !== summary.recap.revision) throw service.fail('Your activity changed during rendering. Refresh and retry.', 409);
    if (operation === 'export') await require('../services/year-in-motion-campaign.service').track(req, 'export_succeeded');
    res.set({ 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${operation === 'export' ? 'attachment' : 'inline'}; filename="year-in-motion-${summary.year}${card ? `-${card}` : ''}.png"` }).send(png);
  }));
}
for (const method of ['put', 'delete']) {
  for (const kind of ['goal', 'design']) {
    router[method](`/api/runner/year-in-motion/:year/${kind}`, ...apiGuard, requireCsrfProtection, mutationLimiter, wrap(async (req, res) => {
      const summary = await service.getSummary(req.session.userId, req.params.year);
      const values = kind === 'goal' ? { targetMeters: method === 'delete' ? null : service.validateGoal(req.body.targetKm) }
        : { settings: method === 'delete' ? null : service.normalizeDesign(req.body.settings) };
      const record = await service.saveVersioned(kind === 'goal' ? service.Goal : service.Design, req.session.userId, summary.year, req.body.version, values);
      res.json({ success: true, version: record.version, ...values });
    }));
  }
}
module.exports = { router, wrap, enabled, pageGuard, apiGuard };
