'use strict';

/*
 * The message a runner gets about a registration they just made or have not paid for.
 *
 * No message carries an account number, a QR code, or an address. Payment messages link to
 * the runner's private payment page, which asks them to sign in.
 */

const { notify } = require('./communication.service');
const { buildMerchOffer } = require('./merch-offer.service');
const { notifyWithRetry } = require('./reliable-communication.service');
const { describeOrder, PAYABLE_STATUSES } = require('../utils/registration-order');
const { BUSINESS_TIME_ZONE, formatCriticalTime, normalizeTimeZone } = require('../utils/timezone');
const logger = require('../utils/logger');

function getAppUrl() {
  return String(process.env.APP_URL || 'https://hellorun.online').replace(/\/+$/, '');
}

function isPaymentDue(registration) {
  return PAYABLE_STATUSES.includes(registration.paymentStatus) && describeOrder(registration).amount > 0;
}

function buildBase({ registration, event, user }) {
  // A merch order is passed as the registration. It carries the id of its registration.
  const metadata = registration.registrationId
    ? { registrationId: String(registration.registrationId), upgradeId: String(registration._id), eventId: String(event._id) }
    : { registrationId: String(registration._id), eventId: String(event._id) };
  return {
    metadata,
    notification: {
      userId: registration.userId,
      metadata: { ...metadata, eventTitle: event.title || '' }
    },
    email: {
      to: registration.participant?.email || user?.email || '',
      firstName: registration.participant?.firstName || user?.firstName || 'Runner',
      eventTitle: event.title || 'your event',
      confirmationCode: registration.confirmationCode || '',
      recipientUserId: registration.userId,
      metadata
    }
  };
}

function buildPaymentMessage(kind, { registration, event, user, renderedWaiver = '' }) {
  const base = buildBase({ registration, event, user });
  const order = describeOrder(registration);
  const timeZone = user?.timezoneConfirmedAt ? normalizeTimeZone(user.timezone) : '';
  const deadlineText = registration.paymentDeadlineAt
    ? formatCriticalTime(registration.paymentDeadlineAt, timeZone || BUSINESS_TIME_ZONE)
    : '';
  const isMerch = Boolean(registration.registrationId);
  const merchPath = `/my-registrations/${registration.registrationId}/merch`;
  const paymentPath = isMerch ? `${merchPath}/${registration._id}/payment` : `/my-registrations/${registration._id}/payment`;
  const byDeadline = deadlineText ? ` by ${deadlineText}` : '';
  const text = {
    instructions: {
      eventKey: 'payment.instructions',
      type: 'payment_instructions',
      title: isMerch ? 'Pay for your merch' : 'Pay to complete your registration',
      message: `Your ${isMerch ? 'merch order' : 'spot'} for ${base.email.eventTitle} is saved. Pay ${order.amountText}${byDeadline} and upload your receipt.`
    },
    reminder: {
      eventKey: 'payment.reminder',
      type: 'payment_reminder',
      title: 'Payment reminder',
      message: `Pay ${order.amountText} for ${base.email.eventTitle}${byDeadline}, or your order will close.`
    },
    closed: {
      eventKey: 'payment.order_closed',
      type: 'payment_order_closed',
      title: isMerch ? 'Your unpaid merch order was closed' : 'Your unpaid order was closed',
      message: `We did not receive a payment receipt for ${base.email.eventTitle}. Already paid? Upload your receipt and do not pay again.`
    }
  }[kind];

  return {
    eventKey: text.eventKey,
    payload: {
      notification: {
        ...base.notification, type: text.type, title: text.title, message: text.message, href: paymentPath
      },
      email: {
        ...base.email,
        kind,
        ...order,
        deadlineText,
        paymentUrl: `${getAppUrl()}${paymentPath}`,
        isMerch,
        registerUrl: `${getAppUrl()}${isMerch ? merchPath : `/events/${event.slug}/register`}`,
        waiverVersion: Number(registration.waiver?.version || event.waiverVersion || 1),
        renderedWaiver
      }
    }
  };
}

function buildRegistrationMessage({ registration, event, user, renderedWaiver = '' }) {
  if (isPaymentDue(registration)) {
    return buildPaymentMessage('instructions', { registration, event, user, renderedWaiver });
  }
  const base = buildBase({ registration, event, user });
  return {
    eventKey: 'registration.confirmed',
    payload: {
      notification: {
        ...base.notification,
        type: 'registration_confirmed',
        title: 'Registration Confirmed',
        message: `You are registered for ${event.title || 'an event'}.`,
        href: '/my-registrations'
      },
      email: {
        ...base.email,
        participationMode: registration.participationMode,
        eventStartAt: event.eventStartAt,
        raceDistance: registration.raceDistance,
        waiverVersion: Number(registration.waiver?.version || event.waiverVersion || 1),
        renderedWaiver,
        recipientTimeZone: user?.timezone,
        recipientTimeZoneConfirmedAt: user?.timezoneConfirmedAt,
        actionUrl: `${getAppUrl()}/my-registrations`,
        offer: buildMerchOffer({ event, registration, user })
      }
    }
  };
}

/**
 * Never throws: the registration or closing is already saved. The in-app notice and the email
 * go separately, so retrying a failed email cannot be stopped by a notice already sent.
 */
async function send({ eventKey, payload }, source) {
  const { metadata, confirmationCode, deadlineText = '' } = payload.email;
  // A new code or deadline is a new message. The same one is sent once.
  const messageKey = `${eventKey}:${metadata.upgradeId || metadata.registrationId}:${confirmationCode}:${deadlineText}`.slice(0, 180);
  const logFailure = (error) => logger.error('Registration message failed:', {
    eventKey, registrationId: metadata.registrationId, error: error.message
  });
  if (payload.notification.userId) {
    await notify(eventKey, { notification: { ...payload.notification, dedupeKey: messageKey } }).catch(logFailure);
  }
  if (payload.email.to) {
    await notifyWithRetry(eventKey, { email: payload.email }, { source, idempotencyKey: messageKey }).catch(logFailure);
  }
}

const sendRegistrationMessage = (input) => send(buildRegistrationMessage(input), 'registration.created');
const sendPaymentMessage = (kind, input) => send(buildPaymentMessage(kind, input), `registration.payment_${kind}`);

module.exports = {
  isPaymentDue,
  buildRegistrationMessage,
  buildPaymentMessage,
  sendRegistrationMessage,
  sendPaymentMessage
};
