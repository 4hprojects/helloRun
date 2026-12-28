'use strict';

/*
 * Who may open a private payment receipt. The receipt key names the runner who uploaded it,
 * but the key alone proves nothing: the receipt must still belong to a registration, a kept
 * payment decision, or a shop order that this viewer may see. A guest has no account, so a
 * guest's receipt key names the registration instead.
 */

const mongoose = require('mongoose');
const PackageUpgrade = require('../models/PackageUpgrade');
const Registration = require('../models/Registration');
const ReviewDecision = require('../models/ReviewDecision');
const User = require('../models/User');
const { getPostgresClient } = require('../db/postgres');
const { resolveEventAccess, hasOrganizerWorkspaceAccess } = require('./event-access.service');
const { canReviewRegistrantData } = require('../middleware/organizer-event-access.middleware');
const { buildPrivateReceiptUrl, parsePrivateReceiptKey } = require('../utils/payment-receipt-key');

const BLOCKED_ACCOUNT_STATUSES = new Set(['suspended', 'closed']);

async function findShopReceiptEvents(ownerId, key) {
  if (!process.env.DATABASE_URL) return [];
  const rows = await getPostgresClient()`
    select ec.mongo_event_id
    from shop_payments sp
    join orders o on o.id = sp.order_id
    join app_users au on au.id = o.buyer_user_id
    left join events_core ec on ec.id = o.event_id
    where au.mongo_user_id = ${ownerId}
      and sp.proof_image_url = ${buildPrivateReceiptUrl(key)}
  `;
  return rows.map((row) => String(row.mongo_event_id || ''));
}

async function findReceiptOwner(filter) {
  return await Registration.findOne(filter).select('eventId userId').lean()
    || PackageUpgrade.findOne(filter).select('eventId').lean();
}

const defaults = {
  findViewer: (id) => User.findById(id).select('role adminTier organizerStatus accountStatus').lean(),
  findRegistration: (ownerId, key) => (mongoose.Types.ObjectId.isValid(ownerId)
    ? findReceiptOwner({ $or: [{ userId: ownerId }, { _id: ownerId }], 'paymentProof.key': key })
    : null),
  findDecision: (key) => ReviewDecision.findOne({ 'evidence.paymentProof.key': key }).select('eventId').lean(),
  findShopReceiptEvents,
  resolveEventAccess,
  hasOrganizerWorkspaceAccess
};

async function canViewPaymentReceipt({ viewerId, key }, overrides = {}) {
  const deps = { ...defaults, ...overrides };
  const receipt = parsePrivateReceiptKey(key);
  if (!viewerId || !receipt) return false;

  const viewer = await deps.findViewer(viewerId);
  if (!viewer || BLOCKED_ACCOUNT_STATUSES.has(String(viewer.accountStatus || ''))) return false;
  if (viewer.role === 'admin' || String(viewer._id) === receipt.ownerId) return true;
  const registration = await deps.findRegistration(receipt.ownerId, key);
  // A guest who has since claimed the registration owns the receipt sent before the claim.
  if (registration?.userId && String(registration.userId) === String(viewer._id)) return true;
  if (!await deps.hasOrganizerWorkspaceAccess(viewer)) return false;

  const canOpenEvent = async (eventId) => Boolean(eventId && await deps.resolveEventAccess({
    eventId: String(eventId),
    userId: viewer._id,
    userRole: viewer.role
  }));

  if (canReviewRegistrantData(viewer)) {
    const record = registration || await deps.findDecision(key);
    if (record && await canOpenEvent(record.eventId)) return true;
  }
  for (const eventId of await deps.findShopReceiptEvents(receipt.ownerId, key)) {
    // eslint-disable-next-line no-await-in-loop
    if (await canOpenEvent(eventId)) return true;
  }
  return false;
}

module.exports = { canViewPaymentReceipt };
