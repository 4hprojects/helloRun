'use strict';
const User = require('../models/User');
const Notification = require('../models/Notification');
const { Delivery, DailyQuota } = require('../models/YearInMotionAnnouncement');
const communication = require('./communication.service');
const { decideEmailSend } = require('./email-budget.service');
const yim = require('./year-in-motion.service');
const { canUseRunnerWorkspace } = require('../utils/workspace');
const { announcementForDate } = require('./year-in-motion-announcement-window');

const EVENT = 'year_in_motion.announcement';
const CLAIM_MS = 10 * 60 * 1000;
const RETRY_MS = 15 * 60 * 1000;
const SAFE_RETRY_MS = 23 * 60 * 60 * 1000;
function manilaDate(now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
function eligible(user) {
  return Boolean(user && canUseRunnerWorkspace(user) && !['restricted', 'suspended', 'closed'].includes(user.accountStatus)
    && !user.isSmokeTest && !user.testRunId && !user.createdByTest);
}
async function enabled() { return yim.operatorEnabled() && (await yim.getSettings()).enabled === true; }
async function ensureDailySlot(now) {
  const date = manilaDate(now);
  try { await DailyQuota.updateOne({ date }, { $setOnInsert: { date, attempts: 0 } }, { upsert: true }); }
  catch (error) { if (error.code !== 11000) throw error; }
  return DailyQuota.findOneAndUpdate({ date, attempts: { $lt: 30 } }, { $inc: { attempts: 1 } }, { new: true });
}
async function createAnnouncements(announcement) {
  const [settings, event] = await Promise.all([communication.getCommunicationSetting(), communication.getEventSetting(EVENT)]);
  const users = User.find({ role: { $in: ['runner', 'organiser'] }, accountStatus: { $nin: ['restricted', 'suspended', 'closed'] } })
    .select('_id role accountStatus emailVerified isSmokeTest testRunId createdByTest').lean().cursor();
  let checked = 0;
  for await (const user of users) {
    if (checked++ % 100 === 0 && !await enabled()) break;
    if (!eligible(user)) continue;
    const key = { runnerId: user._id, year: announcement.year, period: announcement.period };
    try {
      await Delivery.updateOne(key, { $setOnInsert: key }, { upsert: true });
      if (settings.inAppNotificationsEnabled && event.inAppEnabled) {
        const dedupeKey = `year-in-motion:${announcement.year}:${announcement.period}`;
        await Notification.updateOne({ userId: user._id, dedupeKey }, { $setOnInsert: {
          userId: user._id, dedupeKey, type: 'year_in_motion_announcement', title: announcement.title,
          message: announcement.message, href: announcement.href,
          metadata: { year: announcement.year, period: announcement.period }
        } }, { upsert: true });
      }
    } catch (error) { if (error.code !== 11000) throw error; }
  }
}
async function processEmail(now = new Date()) {
  const due = new Date(now.getTime() - RETRY_MS);
  const delivery = await Delivery.findOneAndUpdate({
    $or: [{ state: 'pending', $or: [{ lastAttemptAt: null }, { lastAttemptAt: { $lte: due } }] },
      { state: 'sending', claimUntil: { $lte: now } }]
  }, { $set: { state: 'sending', claimUntil: new Date(now.getTime() + CLAIM_MS) } }, { new: true, sort: { createdAt: 1 } });
  if (!delivery) return false;
  const finish = (values) => Delivery.updateOne({ _id: delivery._id, state: 'sending', claimUntil: delivery.claimUntil }, { $set: values });
  try {
    if (!await enabled()) { await finish({ state: 'pending', claimUntil: null }); return false; }
    const user = await User.findById(delivery.runnerId).select('role accountStatus emailVerified email firstName notificationPreferences isSmokeTest testRunId createdByTest').lean();
    if (!eligible(user) || !user.emailVerified || !user.email || user.notificationPreferences?.emailOptOut?.includes(EVENT)) {
      await finish({ state: 'suppressed', claimUntil: null }); return true;
    }
    // A message queued for an earlier window is out of date, so it must not use the daily cap.
    const current = announcementForDate(now);
    if (current?.year !== delivery.year || current?.period !== delivery.period) {
      await finish({ state: 'suppressed', claimUntil: null }); return true;
    }
    // Resend's idempotency window is finite. An unresolved send beyond that window needs review.
    if (delivery.firstAttemptAt && now - new Date(delivery.firstAttemptAt) > SAFE_RETRY_MS) {
      await finish({ state: 'review', claimUntil: null, lastError: 'Delivery outcome unresolved; review before retrying.' }); return true;
    }
    const [settings, eventSetting] = await Promise.all([communication.getCommunicationSetting(), communication.getEventSetting(EVENT)]);
    const budget = await decideEmailSend({ settings, eventSetting });
    if (!budget.allowed) {
      await finish({ state: 'pending', claimUntil: null, lastAttemptAt: now, lastError: String(budget.reason || 'Email unavailable').slice(0, 500) });
      return false;
    }
    if (!await ensureDailySlot(now)) { await finish({ state: 'pending', claimUntil: null }); return false; }
    const firstAttemptAt = delivery.firstAttemptAt || now;
    const ownership = await finish({ firstAttemptAt, lastAttemptAt: now });
    if (!ownership.matchedCount) return false;
    const appUrl = String(process.env.APP_URL || 'https://hellorun.online').replace(/\/$/, '');
    const idempotencyKey = `yim/${delivery.year}/${delivery.period}/${delivery.runnerId}`;
    const result = await communication.notify(EVENT, { email: {
      to: user.email, recipientUserId: user._id, firstName: user.firstName, year: delivery.year, period: delivery.period,
      idempotencyKey, firstAttemptAt, subject: `Your ${delivery.year} ${delivery.period === 'preview' ? 'year-to-date preview' : 'full-year recap'}`,
      actionUrl: `${appUrl}/runner/year-in-motion?year=${delivery.year}`,
      metadata: { year: delivery.year, period: delivery.period }
    } });
    if (result.email?.status === 'sent') await finish({ state: 'sent', sentAt: now, claimUntil: null, lastError: '' });
    else if (result.email?.reason === 'user_opt_out') await finish({ state: 'suppressed', claimUntil: null });
    else {
      // A skipped budget or disabled provider is not a provider attempt and can retry later.
      const skipped = result.email?.status !== 'failed';
      await finish({ state: 'pending', claimUntil: null, firstAttemptAt: skipped && !delivery.firstAttemptAt ? null : firstAttemptAt,
        lastError: String(result.email?.reason || result.email?.error?.message || 'Email unavailable').slice(0, 500) });
      return false;
    }
    return true;
  } catch (error) {
    await finish({ state: 'pending', claimUntil: null, lastAttemptAt: now, lastError: String(error.message).slice(0, 500) });
    throw error;
  }
}
async function runCycle(now = new Date()) {
  if (!await enabled()) return;
  const announcement = announcementForDate(now);
  if (announcement) await createAnnouncements(announcement);
  for (let count = 0; count < 30; count += 1) {
    if (!await processEmail(new Date())) break;
    // Keep a single worker below the provider's request rate limit.
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
}
module.exports = { EVENT, eligible, manilaDate, ensureDailySlot, createAnnouncements, processEmail, runCycle };
