'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { canRegisterAgain } = require('../src/utils/re-registration');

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
