'use strict';

process.env.NODE_ENV = 'test';
process.env.TEST_UPLOAD_STORAGE = 'memory';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const uploadService = require('../src/services/upload.service');
const { getAmountDue, getRegistrationPaymentPage, getPaymentQrKey } = require('../src/services/registration-payment.service');
const { createPaymentHandlers } = require('../src/routes/registration-payment.routes');
const { describeMethods, resolvePrivateFolder, readMethods } = require('../src/scripts/set-event-payment-methods');

const ID = '64b0000000000000000000a1';
const OWNER = '64b000000000000000000001';
const OTHER = '64b000000000000000000002';
const NUMBER = '00001234567';
const registration = { _id: ID, eventId: 'e1', status: 'confirmed', paymentStatus: 'unpaid', paymentAmountDue: 1099, addOnsSubtotal: 0 };
const event = {
  title: 'Sample', slug: 'sample', paymentInstructions: 'Use your code.',
  paymentMethods: [
    { code: 'second', label: 'Second', payeeName: 'Payee', accountNumber: NUMBER, sortOrder: 2 },
    { code: 'first', label: 'First', payeeName: 'Payee', accountNumber: NUMBER, qrImageKey: 'private/payment-methods/e/first.png', sortOrder: 1 },
    { code: 'hidden', label: 'Hidden', accountNumber: NUMBER, isEnabled: false }
  ]
};
const deps = (change = {}, eventChange = {}) => ({
  findRegistration: async (id, userId) => (userId === OWNER ? { ...registration, ...change } : null),
  findEvent: async () => ({ ...event, ...eventChange }),
  findReceivedTotal: async () => 500
});
const page = (change, eventChange, userId = OWNER) => getRegistrationPaymentPage({ registrationId: ID, userId }, deps(change, eventChange));

test('the owner sees the exact total and only enabled methods, in order', async () => {
  const payment = await page({ paymentAmountDue: 0.1, addOnsSubtotal: 0.2 });
  assert.equal(payment.amount, 0.3);
  assert.deepEqual(payment.methods.map((method) => method.code), ['first', 'second']);
  assert.equal(payment.methods[0].qrUrl, `/my-registrations/${ID}/payment-qr/first`);
  assert.equal(payment.methods[1].qrUrl, '');
  assert.equal(getAmountDue({ paymentAmountDue: 1099 }), 1099);
});

test('after a short payment only the difference is due', async () => {
  assert.equal((await page({ paymentStatus: 'unpaid' })).amount, 1099);
  const payment = await page({ paymentStatus: 'proof_rejected' });
  assert.equal(payment.amount, 599);
  assert.equal(payment.received, 500);
});

test('account details are returned only to the owner while a payment is due', async () => {
  assert.equal(await page({}, {}, OTHER), null);
  assert.equal(await getRegistrationPaymentPage({ registrationId: 'x', userId: OWNER }, deps()), null);
  for (const change of [{ paymentStatus: 'paid' }, { paymentStatus: 'proof_submitted' }, { status: 'cancelled' }, { paymentAmountDue: 0 }]) {
    const payment = await page(change);
    assert.equal(payment.isDue, false);
    assert.equal(payment.methods, undefined);
    assert.equal(await getPaymentQrKey({ registrationId: ID, userId: OWNER, code: 'first' }, deps(change)), '');
  }
  assert.ok(await getPaymentQrKey({ registrationId: ID, userId: OWNER, code: 'first' }, deps()));
  assert.equal(await getPaymentQrKey({ registrationId: ID, userId: OWNER, code: 'hidden' }, deps()), '');
  assert.equal(await getPaymentQrKey({ registrationId: ID, userId: OTHER, code: 'first' }, deps()), '');
});

test('an event with a single QR code shows it on the same page', async () => {
  const payment = await page({}, { paymentMethods: undefined, paymentQrImageUrl: 'https://cdn.example/qr.png', paymentAccountName: 'Club' });
  assert.deepEqual(payment.methods, [
    { code: 'event', label: 'QR code', payeeName: 'Club', accountNumber: '', qrUrl: 'https://cdn.example/qr.png', downloadUrl: '' }
  ]);
});

function respond() {
  const res = { headers: {}, statusCode: 200 };
  res.set = (name, value) => { res.headers[name] = value; return res; };
  res.status = (code) => { res.statusCode = code; return res; };
  res.render = (view, data) => { res.view = view; res.data = data; return res; };
  res.redirect = (url) => { res.location = url; return res; };
  res.send = (sent) => { res.body = sent; return res; };
  return res;
}
const fail = (error) => { throw error; };

test('the QR route serves the private image uncached and hides everything else as 404', async () => {
  const buffer = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).png().toBuffer();
  const key = await uploadService.uploadPaymentMethodQr({ eventId: ID, code: 'first', buffer });
  assert.match(key, /private\/payment-methods\//);
  await assert.rejects(uploadService.readPaymentMethodQr(`private/payments/proofs/${OWNER}/a.webp`));

  const request = { params: { registrationId: ID, code: 'first' }, query: { download: '1' }, session: { userId: OWNER } };
  const allowed = respond();
  await createPaymentHandlers({ getQrKey: async () => key }).qr(request, allowed, fail);
  assert.deepEqual(allowed.body, buffer);
  assert.equal(allowed.headers['Cache-Control'], 'private, no-store');
  assert.match(allowed.headers['Content-Disposition'], /^attachment; filename="hellorun-first-qr\.png"$/);

  const denied = respond();
  await createPaymentHandlers({ getQrKey: async () => '', readQr: fail }).qr(request, denied, fail);
  assert.equal(denied.statusCode, 404);
});

test('the payment page is 404 for others and leaves once nothing is due', async () => {
  const request = { params: { registrationId: ID }, query: {}, session: { userId: OWNER } };
  const missing = respond();
  await createPaymentHandlers({ getPage: async () => null }).page(request, missing, fail);
  assert.equal(missing.statusCode, 404);
  const settled = respond();
  await createPaymentHandlers({ getPage: async () => ({ registration, isDue: false }) }).page(request, settled, fail);
  assert.equal(settled.location, `/my-registrations#registration-${ID}`);
});

test('the loader refuses repository folders and never describes a full account number', async (t) => {
  assert.throws(() => resolvePrivateFolder(path.join(__dirname, '../docs')), /outside the repository/);
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'payment-methods-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const write = (entries) => fs.writeFileSync(path.join(folder, 'methods.json'), JSON.stringify(entries));
  const entry = { code: 'bank', label: 'Bank', payeeName: 'Payee', accountNumber: '0000 1234567', qrFile: 'bank.png' };
  const image = (size) => sharp({ create: { width: size, height: size, channels: 3, background: '#fff' } }).png().toFile(path.join(folder, 'bank.png'));

  await image(800);
  write([entry]);
  const methods = await readMethods(resolvePrivateFolder(folder));
  assert.equal(methods[0].accountNumber, NUMBER);
  assert.doesNotMatch(JSON.stringify(describeMethods(methods)), new RegExp(NUMBER));
  assert.equal(describeMethods(methods)[0].account, 'ends in 4567');

  write([entry, entry]);
  await assert.rejects(readMethods(folder), /its own code/);
  write([entry]);
  await image(200);
  await assert.rejects(readMethods(folder), /at least 600px/);
});
