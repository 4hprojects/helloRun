const { getPostgresClient } = require('../../db/postgres');

const REVIEWABLE_STATUSES = new Set(['pending_review', 'correction_required']);
const TERMINAL_STATUSES = new Set(['paid', 'rejected', 'cancelled']);

async function listPendingPaymentReviewsByMongoEventId(mongoEventId, options = {}) {
  const sql = getPostgresClient();
  const safeMongoEventId = String(mongoEventId || '').trim();
  const limit = normalizeLimit(options.limit, 50);

  if (!safeMongoEventId) return [];

  return sql`
    select sp.id, sp.order_id, sp.payment_method, sp.payment_reference, sp.proof_image_url,
           sp.amount_paid, sp.status, sp.created_at, o.order_number, o.total_amount, o.currency
    from shop_payments sp
    join orders o on o.id = sp.order_id
    join events_core ec on ec.id = o.event_id
    where ec.mongo_event_id = ${safeMongoEventId}
      and sp.status in ('pending_review', 'correction_required')
    order by sp.created_at asc
    limit ${limit}
  `;
}

async function listPendingPlatformPaymentReviews(options = {}) {
  const limit = normalizeLimit(options.limit, 50);
  return getPostgresClient()`
    select sp.id, sp.order_id, sp.payment_method, sp.payment_reference, sp.proof_image_url,
           sp.amount_paid, sp.status, sp.created_at, o.order_number, o.total_amount, o.currency
    from shop_payments sp
    join orders o on o.id = sp.order_id
    where o.event_id is null
      and sp.status in ('pending_review', 'correction_required')
    order by sp.created_at asc
    limit ${limit}
  `;
}

async function getPlatformPaymentReviewById(paymentId) {
  const sql = getPostgresClient();
  const safePaymentId = String(paymentId || '').trim();
  if (!safePaymentId) return null;

  const rows = await sql`
    select sp.id, sp.order_id, sp.payment_method, sp.payment_reference, sp.proof_image_url,
           sp.amount_paid, sp.status, sp.reviewed_by, sp.reviewed_at, sp.rejection_reason, sp.review_note,
           o.order_number, o.payment_status as order_payment_status, o.customer_note, o.buyer_user_id
    from shop_payments sp
    join orders o on o.id = sp.order_id
    where sp.id::text = ${safePaymentId}
      and o.event_id is null
    limit 1
  `;
  return rows[0] || null;
}

async function listPaymentsForAdmin(options = {}) {
  const limit = normalizeLimit(options.limit, 50);
  return getPostgresClient()`
    select sp.id, sp.order_id, sp.payment_method, sp.payment_reference, sp.proof_image_url,
           sp.amount_paid, sp.status, sp.created_at, sp.reviewed_at,
           o.order_number, o.total_amount, o.currency, ec.slug as event_slug, ec.title as event_title
    from shop_payments sp
    join orders o on o.id = sp.order_id
    left join events_core ec on ec.id = o.event_id
    order by sp.created_at desc
    limit ${limit}
  `;
}

async function getPaymentReviewByIdForMongoEvent(paymentId, mongoEventId) {
  const sql = getPostgresClient();
  const safePaymentId = String(paymentId || '').trim();
  const safeMongoEventId = String(mongoEventId || '').trim();
  if (!safePaymentId || !safeMongoEventId) return null;

  const rows = await sql`
    select sp.id, sp.order_id, sp.payment_method, sp.payment_reference, sp.proof_image_url,
           sp.amount_paid, sp.status, sp.reviewed_by, sp.reviewed_at, sp.rejection_reason, sp.review_note,
           o.order_number, o.payment_status as order_payment_status, o.customer_note, o.order_source, o.buyer_user_id
    from shop_payments sp
    join orders o on o.id = sp.order_id
    join events_core ec on ec.id = o.event_id
    where sp.id::text = ${safePaymentId}
      and ec.mongo_event_id = ${safeMongoEventId}
    limit 1
  `;
  return rows[0] || null;
}

async function updatePaymentReviewDecision(paymentId, payload = {}) {
  const sql = getPostgresClient();
  const safePaymentId = String(paymentId || '').trim();
  if (!safePaymentId) return null;

  const nextStatus = String(payload.status || '').trim();
  const reviewedBy = String(payload.reviewedBy || '').trim() || null;
  const rejectionReason = String(payload.rejectionReason || '').trim();
  const reviewNote = String(payload.reviewNote || '').trim();

  const rows = await sql`
    update shop_payments
    set status = ${nextStatus},
        reviewed_by = ${reviewedBy},
        reviewed_at = now(),
        rejection_reason = ${rejectionReason || null},
        review_note = ${reviewNote || null}
    where id::text = ${safePaymentId}
    returning id, order_id, status, reviewed_by, reviewed_at, rejection_reason, review_note
  `;
  return rows[0] || null;
}

async function submitPaymentProofForOrder(orderId, { paymentMethod, paymentReference, proofUrl, amountPaid } = {}) {
  const sql = getPostgresClient();
  const safeOrderId = String(orderId || '').trim();
  if (!safeOrderId) return null;

  const safeMethod = String(paymentMethod || '').trim() || 'manual_receipt';
  const safeReference = String(paymentReference || '').trim();
  const safeProofUrl = String(proofUrl || '').trim();
  const safeAmountPaid = Number(amountPaid || 0);

  const existingRows = await sql`
    select id from shop_payments where order_id = ${safeOrderId} order by created_at desc limit 1
  `;

  let payment;
  if (existingRows[0]?.id) {
    const rows = await sql`
      update shop_payments
      set payment_method = ${safeMethod},
          payment_reference = ${safeReference || null},
          proof_image_url = ${safeProofUrl || null},
          amount_paid = ${safeAmountPaid},
          status = 'pending_review',
          reviewed_by = null,
          reviewed_at = null,
          rejection_reason = null,
          review_note = null
      where id = ${existingRows[0].id}
      returning id, order_id, status, proof_image_url
    `;
    payment = rows[0] || null;
  } else {
    const rows = await sql`
      insert into shop_payments (order_id, payment_method, payment_reference, proof_image_url, amount_paid, status)
      values (${safeOrderId}, ${safeMethod}, ${safeReference || null}, ${safeProofUrl || null}, ${safeAmountPaid}, 'pending_review')
      returning id, order_id, status, proof_image_url
    `;
    payment = rows[0] || null;
  }

  await sql`
    update orders set payment_status = 'proof_submitted', updated_at = now() where id = ${safeOrderId}
  `;

  return payment;
}

async function updateOrderPaymentStatus(orderId, nextStatus) {
  const sql = getPostgresClient();
  const safeOrderId = String(orderId || '').trim();
  const safeStatus = String(nextStatus || '').trim();
  if (!safeOrderId || !safeStatus) return null;

  const rows = await sql`
    update orders
    set payment_status = ${safeStatus}
    where id::text = ${safeOrderId}
    returning id, payment_status
  `;
  return rows[0] || null;
}

const ORDER_PAYMENT_STATUS_BY_REGISTRATION = Object.freeze({
  paid: 'paid',
  proof_rejected: 'rejected',
  proof_submitted: 'pending_review'
});

/** Keeps the shop order created at registration in step with the registration's payment. */
async function updateRegistrationOrderPayment({ registrationId, paymentStatus, reviewerId = null, reviewNote = '', rejectionReason = '' }) {
  if (!process.env.DATABASE_URL) return null;
  const shopStatus = ORDER_PAYMENT_STATUS_BY_REGISTRATION[paymentStatus];
  if (!shopStatus) throw new Error('Unsupported registration payment status.');
  const isDecision = shopStatus !== 'pending_review';
  const orderNote = `registration:${String(registrationId)}`;

  return getPostgresClient().begin(async (sql) => {
    const orders = await sql`
      update orders
      set payment_status = ${paymentStatus},
          -- A payment confirmed after the order was closed reopens it.
          order_status = case
            when ${shopStatus} = 'paid' and order_status = 'cancelled' then 'pending'
            else order_status
          end
      where id = (
        select id from orders
        where order_source = 'registration_checkout' and customer_note = ${orderNote}
        order by created_at desc
        limit 1
      )
      returning id
    `;
    if (!orders.length) return null;
    await sql`
      update shop_payments
      set status = ${shopStatus},
          reviewed_by = (select id from app_users where mongo_user_id = ${reviewerId ? String(reviewerId) : ''} limit 1),
          reviewed_at = ${isDecision ? new Date() : null},
          rejection_reason = ${rejectionReason || null},
          review_note = ${reviewNote || null}
      where id = (
        select id from shop_payments where order_id = ${orders[0].id} order by created_at desc limit 1
      )
    `;
    return orders[0];
  });
}

/** Closes the unpaid order made at registration, so registering again creates a new one. */
async function cancelRegistrationOrder(registrationId) {
  if (!process.env.DATABASE_URL) return;
  await getPostgresClient()`
    update orders
    set order_status = 'cancelled'
    where order_source = 'registration_checkout'
      and customer_note = ${`registration:${String(registrationId)}`}
      and payment_status <> 'paid'
      and order_status <> 'cancelled'
  `;
}

function canTransitionPaymentStatus(currentStatus, nextStatus) {
  const current = String(currentStatus || '').trim();
  const next = String(nextStatus || '').trim();
  if (!current || !next || current === next) return false;
  if (TERMINAL_STATUSES.has(current)) return false;
  if (REVIEWABLE_STATUSES.has(current) && TERMINAL_STATUSES.has(next)) return true;
  if (REVIEWABLE_STATUSES.has(current) && next === 'correction_required') return true;
  return false;
}

function normalizeLimit(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, 200);
}

module.exports = {
  listPendingPaymentReviewsByMongoEventId,
  listPendingPlatformPaymentReviews,
  getPlatformPaymentReviewById,
  listPaymentsForAdmin,
  getPaymentReviewByIdForMongoEvent,
  submitPaymentProofForOrder,
  updatePaymentReviewDecision,
  updateOrderPaymentStatus,
  updateRegistrationOrderPayment,
  cancelRegistrationOrder,
  canTransitionPaymentStatus,
  REVIEWABLE_STATUSES,
  TERMINAL_STATUSES
};
