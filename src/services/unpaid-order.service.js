'use strict';

/*
 * Reminds runners about unpaid orders and closes the ones left unpaid. Only registrations
 * with a payment deadline are touched, and a deadline is set only for events that turned
 * this on. An order with a receipt waiting, or any confirmed payment, is never closed.
 */

const Registration = require('../models/Registration');
const PaymentRecord = require('../models/PaymentRecord');
const Event = require('../models/Event');
const User = require('../models/User');
const logger = require('../utils/logger');
const { cancelRegistration } = require('./registration-cancellation.service');
const { cancelRegistrationOrder } = require('./shop/payment-review.service');
const { sendPaymentMessage } = require('./registration-email.service');
const { PAYABLE_STATUSES, REMINDER_BEFORE_DEADLINE_MS, MIN_NOTICE_MS } = require('../utils/registration-order');

const CLOSING_REASON = 'Payment was not received in time.';

/** Merch orders use the same payment fields, so they pass their own model. */
const createDefaults = (Order) => ({
  findDue: (now, limit) => Order.find({
    status: 'confirmed',
    paymentStatus: { $in: PAYABLE_STATUSES },
    $or: [
      { paymentReminderAt: null, paymentDeadlineAt: { $ne: null, $lte: new Date(now.getTime() + REMINDER_BEFORE_DEADLINE_MS) } },
      { paymentDeadlineAt: { $ne: null, $lte: now } }
    ]
  }).sort({ paymentDeadlineAt: 1 }).limit(limit).lean(),
  update: (filter, values) => Order.findOneAndUpdate(filter, { $set: values }, { new: true }).lean(),
  hasConfirmedPayment: (registrationId) => PaymentRecord.exists({ registrationId, upgradeId: null, state: 'confirmed' }),
  findEvent: (id) => Event.findById(id).select('title slug waiverVersion').lean(),
  findUser: (id) => User.findById(id).select('email firstName timezone timezoneConfirmedAt').lean(),
  cancel: cancelRegistration,
  cancelOrder: cancelRegistrationOrder,
  send: sendPaymentMessage
});

/** Matches only while nothing about the payment has changed since it was read. */
function unchanged(registration) {
  return {
    _id: registration._id,
    status: 'confirmed',
    paymentStatus: registration.paymentStatus,
    paymentDeadlineAt: registration.paymentDeadlineAt
  };
}

async function notifyRunner(deps, kind, registration) {
  const [event, user] = await Promise.all([
    deps.findEvent(registration.eventId),
    deps.findUser(registration.userId)
  ]);
  if (event) await deps.send(kind, { registration, event, user });
}

async function processOne(registration, now, deps) {
  if (await deps.hasConfirmedPayment(registration._id)) {
    await deps.update(unchanged(registration), { paymentDeadlineAt: null });
    return 'kept';
  }

  if (!registration.paymentReminderAt) {
    const earliestClosing = new Date(now.getTime() + MIN_NOTICE_MS);
    const deadline = new Date(registration.paymentDeadlineAt);
    // Claimed before sending, so a restart cannot send the reminder twice.
    const claimed = await deps.update(
      { ...unchanged(registration), paymentReminderAt: null },
      { paymentReminderAt: now, paymentDeadlineAt: deadline < earliestClosing ? earliestClosing : deadline }
    );
    if (!claimed) return 'skipped';
    await notifyRunner(deps, 'reminder', claimed);
    return 'reminded';
  }

  if (new Date(registration.paymentDeadlineAt) > now) return 'waiting';
  const { _id, ...guard } = unchanged(registration);
  try {
    await deps.cancel({
      registrationId: _id,
      eventId: registration.eventId,
      actorUserId: null,
      reason: CLOSING_REASON,
      guard,
      values: { unpaidClosedAt: now, paymentDeadlineAt: null },
      notifyRunner: false
    });
  } catch (error) {
    // The runner uploaded a receipt, or someone cancelled, a moment ago.
    if (error?.name === 'DocumentNotFoundError' || /already cancelled/.test(error?.message || '')) return 'skipped';
    throw error;
  }
  await deps.cancelOrder(_id).catch((error) => {
    logger.error('Linked order was not closed:', { registrationId: String(_id), error: error.message });
  });
  await notifyRunner(deps, 'closed', { ...registration, paymentDeadlineAt: null });
  return 'closed';
}

async function processUnpaidOrders({ now = new Date(), limit = 50 } = {}, overrides = {}) {
  const deps = { ...createDefaults(overrides.Order || Registration), ...overrides };
  const counts = { reminded: 0, closed: 0, kept: 0, skipped: 0, waiting: 0, failed: 0 };
  for (const registration of await deps.findDue(now, limit)) {
    try {
      counts[await processOne(registration, now, deps)] += 1;
    } catch (error) {
      counts.failed += 1;
      logger.error('Unpaid order could not be processed:', { registrationId: String(registration._id), error: error.message });
    }
  }
  return counts;
}

module.exports = { processUnpaidOrders, CLOSING_REASON };
