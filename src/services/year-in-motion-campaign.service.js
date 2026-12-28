'use strict';
const { randomUUID } = require('node:crypto');
const { Telemetry } = require('../models/YearInMotion');
const { hash } = require('../utils/year-in-motion-identity');
const { getSettings, operatorEnabled } = require('./year-in-motion.service');
const EVENTS = new Set(['campaign_landing_view', 'CTA_click', 'signup_completed', 'dashboard_opened', 'recap_started', 'recap_completed', 'studio_opened', 'export_succeeded', 'share_requested']);
function campaignCode(value, now = new Date()) {
  const match = /^yim-(20\d{2})$/.exec(String(value || ''));
  return match && Number(match[1]) >= 2026 && Number(match[1]) <= Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Manila', year: 'numeric' }).format(now)) ? match[0] : null;
}
async function track(req, event, options = {}) {
  if (!EVENTS.has(event) || !req.cookiePreferences?.analytics || /bot|crawler|spider|headless/i.test(req.get?.('user-agent') || '')) return { tracked: false };
  try {
    const settings = options.settings || await getSettings();
    if (!operatorEnabled() || !settings.enabled || !settings.analyticsEnabled) return { tracked: false };
    const now = new Date();
    let touch = req.session?.yimCampaign;
    if (touch && now.getTime() - touch.at > 7 * 86400000) { delete req.session.yimCampaign; touch = null; }
    if (!touch && options.campaign && req.session) {
      const code = campaignCode(options.campaign, now);
      if (code) touch = req.session.yimCampaign = { code, at: now.getTime(), id: randomUUID() };
    }
    if (!touch) return { tracked: false };
    const bucket = now.toISOString().slice(0, 10);
    const key = hash([touch.id, event, bucket]);
    await Telemetry.updateOne({ key }, { $setOnInsert: { key, event, campaign: touch.code, year: Number(touch.code.slice(4)), bucket, expiresAt: new Date(now.getTime() + 30 * 86400000) } }, { upsert: true });
    return { tracked: true };
  } catch (_) { return { tracked: false }; }
}
async function aggregates() {
  const rows = await Telemetry.aggregate([{ $match: { expiresAt: { $gt: new Date() } } }, { $group: { _id: { campaign: '$campaign', event: '$event', bucket: '$bucket' }, count: { $sum: 1 } } }, { $sort: { '_id.bucket': -1 } }, { $limit: 500 }]).option({ maxTimeMS: 3000 });
  return rows.map((row) => ({ campaign: row._id.campaign, event: row._id.event, day: row._id.bucket, count: row.count < 5 ? null : row.count }));
}
module.exports = { track, campaignCode, aggregates, EVENTS };
