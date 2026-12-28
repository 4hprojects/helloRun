'use strict';

/*
 * Sends admin promotions in daily batches. All admin campaigns share one daily limit, and
 * each active campaign takes one turn at a time so the limit is split evenly. Slots and
 * recipients are claimed atomically because more than one server may use the same database.
 * A recipient is never claimed twice: a missed promotion is better than two.
 */

const Event = require('../models/Event');
const EventPromotion = require('../models/EventPromotion');
const PromotionDailyUsage = require('../models/PromotionDailyUsage');
const communicationService = require('./communication.service');
const { decideEmailSend } = require('./email-budget.service');
const {
  EVENT_PROMOTION_KEY,
  SEND_INTERVAL_MS,
  buildPromotionDuplicateKey,
  getCampaignStatus,
  resolveDeliveryOutcome,
  sendEventPromotionEmail
} = require('./event-promotion.service');
const logger = require('../utils/logger');

const DEFAULT_DAILY_LIMIT = 20;
const START_HOUR = 9;
const STALE_SENDING_MS = 15 * 60 * 1000;
const CANCELLED_LOOKBACK_MS = 30 * 24 * 60 * 60 * 1000;
const PROMOTABLE_EVENT_FIELDS = '_id title slug status isDeleted organizerId organizerDisplayName posterImageUrl bannerImageUrl registrationCloseAt eventEndAt';
const COUNTER_BY_STATUS = {
  sent: 'sentCount',
  suppressed: 'suppressedCount',
  skipped: 'skippedCount',
  failed: 'failedCount',
  queued: 'queuedCount'
};

function getDailyPromotionLimit() {
  const value = Number.parseInt(process.env.ADMIN_PROMOTION_DAILY_LIMIT, 10);
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_DAILY_LIMIT;
}

function getPromotionDay(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.PLATFORM_TIMEZONE || 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date).map((part) => [part.type, part.value]));
  return { dateKey: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

function addDays(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatPromotionDate(dateKey) {
  return new Date(`${dateKey}T00:00:00Z`)
    .toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
}

function getPromotionBlockReason(event, now = new Date()) {
  if (!event || event.isDeleted) return 'The event is no longer available.';
  if (event.status !== 'published') return 'The event is not published.';
  if (event.registrationCloseAt && new Date(event.registrationCloseAt) <= now) return 'Registration for the event has closed.';
  if (event.eventEndAt && new Date(event.eventEndAt) <= now) return 'The event has ended.';
  return '';
}

/** Simulates the even split. Counts are waiting recipients, oldest campaign first. */
function estimatePromotionSchedule({ pendingCounts = [], usedToday = 0, dailyLimit = getDailyPromotionLimit(), now = new Date() } = {}) {
  const { dateKey } = getPromotionDay(now);
  const left = pendingCounts.map((count) => Math.max(0, Number(count) || 0));
  const result = left.map(() => ({ todayCount: 0, finishDateKey: null }));
  for (let day = 0; left.some((count) => count > 0); day += 1) {
    let slots = day === 0 ? Math.max(0, dailyLimit - usedToday) : dailyLimit;
    while (slots > 0 && left.some((count) => count > 0)) {
      for (let index = 0; index < left.length && slots > 0; index += 1) {
        if (left[index] > 0) {
          left[index] -= 1;
          slots -= 1;
          if (day === 0) result[index].todayCount += 1;
          if (left[index] === 0) result[index].finishDateKey = addDays(dateKey, day);
        }
      }
    }
  }
  return result;
}

const defaults = {
  listActiveIds: async () => (await EventPromotion.find({ status: 'scheduled' })
    .select('_id').sort({ createdAt: 1, _id: 1 }).lean()).map((campaign) => String(campaign._id)),
  loadCampaign: (id) => EventPromotion.findById(id).lean(),
  loadEvent: (id) => Event.findById(id).select(PROMOTABLE_EVENT_FIELDS).lean(),
  async checkBudget() {
    if (!process.env.RESEND_API_KEY) return { allowed: false, reason: 'Email sending is not configured.' };
    const [settings, eventSetting] = await Promise.all([
      communicationService.getCommunicationSetting(),
      communicationService.getEventSetting(EVENT_PROMOTION_KEY)
    ]);
    return decideEmailSend({ settings, eventSetting });
  },
  async reserveSlot(dateKey, limit) {
    try {
      await PromotionDailyUsage.updateOne({ _id: dateKey }, { $setOnInsert: { count: 0 } }, { upsert: true });
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
    const result = await PromotionDailyUsage.updateOne({ _id: dateKey, count: { $lt: limit } }, { $inc: { count: 1 } });
    return result.modifiedCount === 1;
  },
  releaseSlot: (dateKey) => PromotionDailyUsage.updateOne({ _id: dateKey, count: { $gt: 0 } }, { $inc: { count: -1 } }),
  async claimRecipient(campaignId, index, now) {
    const path = `deliveries.${index}`;
    const result = await EventPromotion.updateOne(
      { _id: campaignId, status: 'scheduled', [`${path}.status`]: 'pending' },
      { $set: { [`${path}.status`]: 'sending', [`${path}.updatedAt`]: now, lastProgressAt: now } }
    );
    return result.modifiedCount === 1;
  },
  // Counters change only with the status, so two servers cannot count one recipient twice.
  finishRecipient(campaignId, index, outcome, now) {
    const path = `deliveries.${index}`;
    const update = {
      $set: {
        [`${path}.status`]: outcome.status,
        [`${path}.reason`]: outcome.reason || '',
        [`${path}.updatedAt`]: now,
        lastProgressAt: now
      }
    };
    if (outcome.status !== 'pending') update.$inc = { [COUNTER_BY_STATUS[outcome.status]]: 1, processedCount: 1 };
    return EventPromotion.updateOne({ _id: campaignId, [`${path}.status`]: 'sending' }, update);
  },
  async closeCampaign(campaignId, values) {
    const result = await EventPromotion.updateOne({ _id: campaignId, status: 'scheduled' }, { $set: values });
    return result.modifiedCount === 1;
  },
  send: sendEventPromotionEmail,
  wait: (ms) => new Promise((resolve) => { setTimeout(resolve, ms); }),
  now: () => new Date()
};

function closeAsCancelled(deps, campaignId, stopReason, now) {
  // The duplicate key is cleared so the same audience can be queued again that day.
  return deps.closeCampaign(campaignId, {
    status: 'cancelled', stopReason, cancelledAt: now, completedAt: now, duplicateKey: null
  });
}

async function failInterruptedSends(campaign, deps, now) {
  for (let index = 0; index < campaign.deliveries.length; index += 1) {
    const delivery = campaign.deliveries[index];
    if (delivery.status === 'sending' && now - new Date(delivery.updatedAt || 0) > STALE_SENDING_MS) {
      const outcome = { status: 'failed', reason: 'Sending was interrupted. The email may have been sent.' };
      // eslint-disable-next-line no-await-in-loop
      await deps.finishRecipient(campaign._id, index, outcome, now);
    }
  }
}

/** Gives one campaign one turn. Returns 'sent', 'idle' (nothing to send) or 'stop' (end this run). */
async function takeTurn(campaignId, { deps, limit, counts }) {
  const now = deps.now();
  let campaign = await deps.loadCampaign(campaignId);
  if (campaign?.status !== 'scheduled') return 'idle';

  if (campaign.deliveries.some((delivery) => delivery.status === 'sending')) {
    await failInterruptedSends(campaign, deps, now);
    campaign = await deps.loadCampaign(campaignId);
    if (campaign?.status !== 'scheduled') return 'idle';
  }

  const index = campaign.deliveries.findIndex((delivery) => delivery.status === 'pending');
  if (index === -1) {
    if (!campaign.deliveries.some((delivery) => delivery.status === 'sending')) {
      await deps.closeCampaign(campaignId, { status: getCampaignStatus(campaign), completedAt: now });
    }
    return 'idle';
  }

  const event = await deps.loadEvent(campaign.eventId);
  const eventProblem = getPromotionBlockReason(event, now);
  if (eventProblem) {
    await closeAsCancelled(deps, campaignId, eventProblem, now);
    return 'idle';
  }

  const budget = await deps.checkBudget();
  if (!budget.allowed) {
    counts.stoppedBy = budget.reason;
    return 'stop';
  }

  const { dateKey } = getPromotionDay(now);
  if (!await deps.reserveSlot(dateKey, limit)) {
    counts.stoppedBy = 'Daily promotion limit reached.';
    return 'stop';
  }
  let claimed = false;
  try {
    claimed = await deps.claimRecipient(campaignId, index, now);
  } finally {
    if (!claimed) await deps.releaseSlot(dateKey);
  }
  // Another server took this recipient or the campaign was cancelled. The next turn reloads it.
  if (!claimed) return 'contended';

  const recipient = campaign.deliveries[index];
  let value = null;
  let sendError = null;
  try {
    value = await deps.send({
      campaignId,
      recipient: { _id: recipient.userId, email: recipient.email, firstName: recipient.firstName },
      event,
      organiserName: event.organizerDisplayName || 'an organiser',
      source: 'event.promotion.admin',
      adminTriggered: true
    });
  } catch (error) {
    sendError = error || new Error('Send failed');
  }

  let outcome = resolveDeliveryOutcome(value, sendError);
  const optedOut = outcome.reason === 'user_opt_out';
  const blocked = !optedOut && ['skipped', 'suppressed'].includes(outcome.status);
  if (blocked) outcome = { status: 'pending', reason: outcome.reason };
  await deps.finishRecipient(campaignId, index, outcome, deps.now());
  if (blocked || optedOut) await deps.releaseSlot(dateKey);
  if (blocked) {
    counts.stoppedBy = outcome.reason || 'Email sending is unavailable.';
    return 'stop';
  }
  if (outcome.status === 'sent') counts.sent += 1;
  return 'sent';
}

async function processPromotionQueue({ sendIntervalMs = SEND_INTERVAL_MS, limit = getDailyPromotionLimit() } = {}, overrides = {}) {
  const deps = { ...defaults, ...overrides };
  const counts = { sent: 0, stoppedBy: '' };
  let progressed = true;
  while (progressed) {
    progressed = false;
    // Listed again every round, so a campaign queued during a run joins the split.
    // eslint-disable-next-line no-await-in-loop
    for (const campaignId of await deps.listActiveIds()) {
      // eslint-disable-next-line no-await-in-loop
      const turn = await takeTurn(campaignId, { deps, limit, counts });
      if (turn === 'stop') return counts;
      if (turn !== 'idle') progressed = true;
      // eslint-disable-next-line no-await-in-loop
      if (turn === 'sent') await deps.wait(sendIntervalMs);
    }
  }
  return counts;
}

let activeRun = null;
let isRerunRequested = false;

/** Runs the queue once per process. A request during a run is served by one more pass. */
function runPromotionQueue() {
  if (activeRun) {
    isRerunRequested = true;
    return activeRun;
  }
  activeRun = (async () => {
    let sent = 0;
    let counts;
    do {
      isRerunRequested = false;
      // eslint-disable-next-line no-await-in-loop
      counts = await processPromotionQueue();
      sent += counts.sent;
    } while (isRerunRequested);
    return { ...counts, sent };
  })().finally(() => { activeRun = null; });
  return activeRun;
}

function runPromotionQueueInBackground() {
  runPromotionQueue().catch((error) => {
    logger.error('[promotion-queue] Run failed:', error?.message || String(error));
  });
}

/** Leaves out runners already waiting for this event, or reached by a campaign that was then cancelled. */
function filterQueuedRecipients(recipients, campaigns = []) {
  const taken = new Set();
  campaigns.forEach((campaign) => (campaign.deliveries || []).forEach((delivery) => {
    const isWaiting = ['pending', 'sending'].includes(delivery.status);
    if (campaign.status === 'cancelled' ? ['sent', 'queued', 'sending'].includes(delivery.status) : isWaiting) {
      taken.add(delivery.email);
    }
  }));
  const seen = new Set();
  return recipients.filter((recipient) => {
    const email = String(recipient?.email || '').trim().toLowerCase();
    if (!email || seen.has(email) || taken.has(email)) return false;
    seen.add(email);
    return true;
  });
}

async function excludeQueuedRecipients({ eventId, recipients, now = new Date() }) {
  const campaigns = await EventPromotion.find({
    eventId,
    $or: [
      { status: 'scheduled' },
      { status: 'cancelled', cancelledAt: { $gte: new Date(now.getTime() - CANCELLED_LOOKBACK_MS) } }
    ]
  }).select('status deliveries.email deliveries.status').lean();
  return filterQueuedRecipients(recipients, campaigns);
}

async function enqueueAdminPromotion({ event, audience, recipients, now = new Date() }) {
  const { dateKey } = getPromotionDay(now);
  return EventPromotion.create({
    organizerId: event.organizerId,
    eventId: event._id,
    audience,
    recipientCount: recipients.length,
    selectedCount: recipients.length,
    deliveries: recipients.map((recipient) => ({
      userId: recipient._id || null,
      email: String(recipient.email).trim().toLowerCase(),
      firstName: recipient.firstName || 'Runner',
      status: 'pending'
    })),
    dateKey,
    status: 'scheduled',
    adminTriggered: true,
    duplicateKey: buildPromotionDuplicateKey({ eventId: event._id, audience, recipients, dateKey }),
    sentAt: now
  });
}

function cancelPromotionCampaign(campaignId, overrides = {}) {
  const deps = { ...defaults, ...overrides };
  return closeAsCancelled(deps, campaignId, 'Cancelled by an administrator.', deps.now());
}

const countWaiting = (campaign) => (campaign?.deliveries || []).filter((delivery) => delivery.status === 'pending').length;

/** Shared daily usage and the finish estimate for each active campaign, plus one not yet queued. */
async function getPromotionQueueOverview({ newCount = 0, now = new Date() } = {}) {
  const dailyLimit = getDailyPromotionLimit();
  const day = getPromotionDay(now);
  const [usage, campaigns, budget] = await Promise.all([
    PromotionDailyUsage.findById(day.dateKey).lean(),
    EventPromotion.find({ status: 'scheduled' }).select('deliveries.status').sort({ createdAt: 1, _id: 1 }).lean(),
    defaults.checkBudget()
  ]);
  const usedToday = Number(usage?.count || 0);
  const waitingCounts = campaigns.map(countWaiting);
  const schedule = estimatePromotionSchedule({ pendingCounts: [...waitingCounts, newCount], usedToday, dailyLimit, now });
  const isLimitUsed = usedToday >= dailyLimit;
  return {
    dailyLimit,
    usedToday,
    remainingToday: Math.max(0, dailyLimit - usedToday),
    waitingCount: waitingCounts.reduce((total, count) => total + count, 0),
    pausedReason: budget.allowed ? '' : budget.reason,
    nextBatchText: `${formatPromotionDate(isLimitUsed ? addDays(day.dateKey, 1) : day.dateKey)}, from ${START_HOUR}:00 AM`,
    isLimitUsed,
    estimates: Object.fromEntries(campaigns.map((campaign, index) => [String(campaign._id), schedule[index]])),
    newEstimate: schedule[schedule.length - 1]
  };
}

module.exports = {
  START_HOUR,
  PROMOTABLE_EVENT_FIELDS,
  getDailyPromotionLimit,
  getPromotionDay,
  formatPromotionDate,
  getPromotionBlockReason,
  estimatePromotionSchedule,
  processPromotionQueue,
  runPromotionQueue,
  runPromotionQueueInBackground,
  filterQueuedRecipients,
  excludeQueuedRecipients,
  enqueueAdminPromotion,
  cancelPromotionCampaign,
  countWaiting,
  getPromotionQueueOverview
};
