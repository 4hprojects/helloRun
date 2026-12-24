'use strict';

process.env.NODE_ENV = 'test';
process.env.TEST_UPLOAD_STORAGE = 'memory';

const test = require('node:test');
const assert = require('node:assert/strict');
const uploadService = require('../src/services/upload.service');
const { canViewPaymentReceipt } = require('../src/services/payment-receipt-access.service');
const { createPaymentReceiptHandler } = require('../src/routes/payment-receipt.routes');
const { planMoves } = require('../src/scripts/move-payment-receipts-private');
const { parsePrivateReceiptKey, extractPrivateReceiptKey } = require('../src/utils/payment-receipt-key');

const OWNER = '64b000000000000000000001';
const OTHER = '64b000000000000000000002';
const EVENT = '64b0000000000000000000e1';
const KEY = `private/payments/proofs/${OWNER}/abc-receipt.webp`;
const pdf = { buffer: Buffer.from('%PDF-1.4 synthetic receipt'), originalname: 'Juan 09171234567.pdf', mimetype: 'application/pdf' };

test('a new receipt gets an in-app address without the original file name', async () => {
  const saved = await uploadService.uploadPaymentProofToR2({ userId: OWNER, paymentProofFile: pdf });
  assert.ok(saved.url.startsWith('/payment-receipts/'));
  assert.doesNotMatch(saved.url, /juan|0917|https?:/i);
  assert.equal(parsePrivateReceiptKey(saved.key).ownerId, OWNER);
  assert.equal(uploadService.extractObjectKeyFromPublicUrl(saved.url), saved.key);
  assert.deepEqual(await uploadService.readPaymentReceipt(saved.key), pdf.buffer);
  await assert.rejects(uploadService.readPaymentReceipt(`payments/proofs/${OWNER}/a.pdf`));
});

test('keys outside the receipt folder are refused', () => {
  for (const key of ['', 'private/ids/x/a.pdf', `private/payments/proofs/${OWNER}/../../a.pdf`, `${KEY}/x`, `x/${KEY}`]) {
    assert.equal(parsePrivateReceiptKey(key), null, key);
  }
  assert.equal(extractPrivateReceiptKey(`https://evil.example/payment-receipts/${KEY}`), '');
});

function access(viewer, overrides = {}) {
  return canViewPaymentReceipt({ viewerId: viewer?._id, key: KEY }, {
    findViewer: async () => viewer,
    findRegistration: async () => ({ eventId: EVENT }),
    findDecision: async () => null,
    findShopReceiptEvents: async () => [],
    hasOrganizerWorkspaceAccess: async (user) => user.role === 'organiser',
    resolveEventAccess: async () => ({ level: 'owner' }),
    ...overrides
  });
}
const organiser = { _id: OTHER, role: 'organiser', organizerStatus: 'approved' };

test('only the uploader, an administrator, or this event\'s reviewer can open a receipt', async () => {
  assert.equal(await access({ _id: OWNER, role: 'runner' }), true);
  assert.equal(await access({ _id: OTHER, role: 'admin' }), true);
  assert.equal(await access(organiser), true);

  assert.equal(await access(null), false);
  assert.equal(await access({ _id: OTHER, role: 'runner' }), false);
  assert.equal(await access({ _id: OWNER, role: 'runner', accountStatus: 'suspended' }), false);
  assert.equal(await access({ ...organiser, organizerStatus: 'pending' }), false);
  assert.equal(await access(organiser, { resolveEventAccess: async () => null }), false);
  assert.equal(await access(organiser, { findRegistration: async () => null }), false);
});

test('a kept decision or an event shop order also grants its reviewer access', async () => {
  const none = { findRegistration: async () => null };
  assert.equal(await access(organiser, { ...none, findDecision: async () => ({ eventId: EVENT }) }), true);
  assert.equal(await access(organiser, { ...none, findShopReceiptEvents: async () => [EVENT] }), true);
  // A platform order has no event, so only an administrator may open it.
  assert.equal(await access(organiser, { ...none, findShopReceiptEvents: async () => [''] }), false);
});

function respond() {
  const res = { headers: {}, statusCode: 200 };
  res.set = (name, value) => { res.headers[name] = value; return res; };
  res.status = (code) => { res.statusCode = code; return res; };
  res.render = (view) => { res.view = view; return res; };
  res.send = (body) => { res.body = body; return res; };
  return res;
}

test('the route serves an allowed receipt uncached and hides everything else as 404', async () => {
  const req = { params: { 0: KEY }, session: { userId: OWNER } };
  const fail = (error) => { throw error; };
  const readReceipt = async () => Buffer.from('image');

  const allowed = respond();
  await createPaymentReceiptHandler({ canView: async () => true, readReceipt })(req, allowed, fail);
  assert.equal(allowed.headers['Content-Type'], 'image/webp');
  assert.equal(allowed.headers['Cache-Control'], 'private, no-store');
  assert.equal(allowed.body.toString(), 'image');

  const denied = respond();
  await createPaymentReceiptHandler({ canView: async () => false, readReceipt })(req, denied, fail);
  assert.equal(denied.statusCode, 404);
  assert.equal(denied.body, undefined);

  const missing = respond();
  const gone = Object.assign(new Error('gone'), { name: 'NoSuchKey' });
  await createPaymentReceiptHandler({ canView: async () => true, readReceipt: async () => { throw gone; } })(req, missing, fail);
  assert.equal(missing.statusCode, 404);
});

test('the move plan groups shared files and skips private or unknown addresses', () => {
  const key = `payments/proofs/${OWNER}/1-a.webp`;
  const url = `https://test-uploads.invalid/${key}`;
  const { moves, unrecognised } = planMoves({
    registrations: [
      { _id: 'r1', paymentProof: { key, url } },
      { _id: 'r2', paymentProof: { key: KEY, url: `/payment-receipts/${KEY}` } },
      { _id: 'r3', paymentProof: { key: 'events/banner.webp', url: 'https://x.example/events/banner.webp' } }
    ],
    decisions: [{ _id: 'd1', evidence: { paymentProof: { key, url } } }],
    shopPayments: [{ id: 'p1', proof_image_url: url }]
  });
  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0].records.map((record) => record.id), ['r1', 'd1', 'p1']);
  assert.deepEqual(unrecognised, [{ kind: 'registration', id: 'r3' }]);
});
