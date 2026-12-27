'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { canRegisterAgain, canStartNewRegistration } = require('../src/utils/re-registration');

test('only a cancelled registration without money attached can be reused', () => {
  const free = { status: 'cancelled', paymentAmountDue: 0, addOnsSubtotal: 0, paymentProof: { url: '' } };
  assert.equal(canRegisterAgain(free), true);
  assert.equal(canRegisterAgain(null), false);
  assert.equal(canRegisterAgain({ ...free, status: 'confirmed' }), false);
  assert.equal(canRegisterAgain({ ...free, status: 'refunded' }), false);
  assert.equal(canRegisterAgain({ ...free, paymentAmountDue: 250 }), false);
  assert.equal(canRegisterAgain({ ...free, addOnsSubtotal: 380 }), false);
  assert.equal(canRegisterAgain({ ...free, paymentProof: { url: '/payment-receipts/x' } }), false);
});

test('a cancelled registration with money attached is replaced, not reused', () => {
  const paid = { status: 'cancelled', paymentStatus: 'paid', paymentAmountDue: 250, paymentProof: { url: '/payment-receipts/x' } };
  assert.equal(canStartNewRegistration(paid), true);
  assert.equal(canStartNewRegistration({ ...paid, paymentStatus: 'proof_submitted' }), true);
  assert.equal(canStartNewRegistration({ ...paid, status: 'confirmed' }), false);
  assert.equal(canStartNewRegistration({ status: 'cancelled', paymentAmountDue: 0 }), false, 'reused instead');
  assert.equal(canStartNewRegistration(null), false);
  const closedAt = new Date('2026-12-20T00:00:00Z');
  const lateReceipt = { ...paid, paymentStatus: 'proof_submitted', unpaidClosedAt: closedAt, paymentProof: { url: 'x', uploadedAt: new Date('2026-12-21T00:00:00Z') } };
  assert.equal(canStartNewRegistration(lateReceipt), false, 'approving it reopens the old registration');
});
