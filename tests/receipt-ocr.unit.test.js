'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const mongoose = require('mongoose');
const PaymentRecord = require('../src/models/PaymentRecord');
const { parseStatedPayment, getReceiptFlags } = require('../src/utils/payment-record');

const readSource = (file) => fs.readFileSync(path.join(__dirname, '../src/public/js', file), 'utf8');

function loadParser() {
  const context = { window: {} };
  vm.runInNewContext(readSource('ocr/receipt-parser.js'), context);
  return (text) => ({ ...context.window.HelloRunReceiptParser.parseReceiptText(text) });
}
const parse = loadParser();

// The layout and OCR noise of a real MariBank receipt, with made-up names and numbers.
const MARIBANK = `< Transaction Details <5
pup 1.00
From & JUAN DD.
@® MariBank: 11122233344
To <« JUANA DELA CRUZ
Maya Philippines, Inc./Maya Wallet
Acct. No.: 639170000000
Transfer Amount PHP 1.00
Reference Number 123456 [J
Transfer Method instaFay’
Transaction Date & Time 28 Dec 2026, 00:13
Get #3 up to #588 when you sign up
with my referral code! J
JD123456
(@ Need Help?`;

test('a MariBank to Maya receipt is read in full', () => {
  const expected = { amount: '1.00', paidOn: '2026-12-28', paidTime: '00:13', reference: '123456', method: 'maya' };
  assert.deepEqual(parse(MARIBANK), expected);
  // The same receipt with each value under its label.
  assert.deepEqual(parse(MARIBANK
    .replace('Amount PHP', 'Amount\nPHP').replace('Number 1', 'Number\n1').replace('Time 28', 'Time\n28')), expected);
});

test('a GCash receipt keeps the reference apart from the date beside it', () => {
  assert.deepEqual(parse(`9:41
JU***A D.
+63 917 000 0000
Sent via GCash
Amount 1,099.00
Total Amount Sent P1,099.00
Ref No. 5012 345 678901 Dec 28, 2026 1:13 PM`), {
    amount: '1099.00', paidOn: '2026-12-28', paidTime: '13:13', reference: '5012 345 678901', method: 'gcash'
  });
});

test('a BPI receipt uses the amount before the fee', () => {
  assert.deepEqual(parse(`Transfer to
JUANA DELA CRUZ
BPI Savings
Amount PHP 599.00
Service fee PHP 10.00
Total PHP 609.00
Confirmation No. 20261228ABC1
Dec 28, 2026 12:05 AM`), {
    amount: '599.00', paidOn: '2026-12-28', paidTime: '00:05', reference: '20261228ABC1', method: 'bpi'
  });
});

test('dates and times are read only when they are clear', () => {
  const when = (text) => { const { paidOn, paidTime } = parse(text); return `${paidOn} ${paidTime}`; };
  assert.equal(when('2026-12-28 23:59:58'), '2026-12-28 23:59');
  assert.equal(when('2026-12-28T08:05:00'), '2026-12-28 08:05');
  assert.equal(when('28/12/2026 12:30 PM'), '2026-12-28 12:30');
  assert.equal(when('December 28, 2026 at 07:05 p.m.'), '2026-12-28 19:05');
  assert.equal(when('03/04/2026 10:00'), ' ');
  assert.equal(when('31 Feb 2026, 10:00'), ' ');
  assert.equal(when('10:41\nDec 28, 2026'), '2026-12-28 ', 'the phone clock is not the payment time');
  assert.equal(when('Dec 28, 2026 1:13'), '2026-12-28 ', 'AM or PM is unknown');
  assert.equal(when('Dec 28, 2026 25:13'), '2026-12-28 ');
  assert.equal(when('Dec 1, 2026\nDec 28, 2026'), ' ');
});

test('unclear text leaves every detail empty', () => {
  const nothing = { amount: '', paidOn: '', paidTime: '', reference: '', method: '' };
  for (const text of ['', null, 'Morning Run\n5.02 km\nreferral code', '599.00\n649.00', 'Available balance PHP 900.00', 'Fee\n10.00']) {
    assert.deepEqual(parse(text), nothing, String(text));
  }
  assert.equal(parse('Reference Number\nAcct. No.: 639170000000').reference, '');
});

const NOW = new Date('2026-12-28T04:00:00Z'); // Noon in Manila
const typed = { paidMethod: 'maya', paidAmount: '599', paidOn: '2026-12-28', paidTime: '11:30', paidReference: '1234 567' };

test('a payment date needs a time or a tick that there is none', () => {
  assert.equal(parseStatedPayment(typed, NOW).stated.paidTime, '11:30');
  assert.match(parseStatedPayment({ ...typed, paidTime: '' }, NOW).error, /tick/);
  const missing = parseStatedPayment({ ...typed, paidTime: '', paidTimeMissing: '1' }, NOW).stated;
  assert.equal(missing.timeMissing, true);
  assert.equal(parseStatedPayment({ ...typed, paidTimeMissing: '1' }, NOW).stated.timeMissing, false);
  assert.equal(parseStatedPayment({ ...typed, paidTime: '12:05' }, NOW).error, undefined);
  assert.match(parseStatedPayment({ ...typed, paidTime: '12:30' }, NOW).error, /future/);
  assert.match(parseStatedPayment({ ...typed, paidTime: '24:00' }, NOW).error, /time/);
});

test('an unusable reading is dropped and never stops the receipt', () => {
  assert.equal(parseStatedPayment(typed, NOW).stated.read, null);
  assert.equal(parseStatedPayment({ ...typed, readAmount: 'x', readPaidOn: '2026-02-31', readPaidTime: '99:99' }, NOW).stated.read, null);
  const { stated } = parseStatedPayment({ ...typed, readAmount: '599.00', readPaidTime: '11:30' }, NOW);
  assert.deepEqual(stated.read, { amount: 599, paidOn: '', paidTime: '11:30', reference: '' });
  const record = new PaymentRecord({
    eventId: new mongoose.Types.ObjectId(), registrationId: new mongoose.Types.ObjectId(),
    receiptUrl: 'https://example.test/r.png', submittedAt: NOW, stated
  });
  assert.equal(record.validateSync(), undefined);
  assert.equal(record.stated.read.paidTime, '11:30');
});

test('reviewers see where the runner and the receipt differ', () => {
  const flags = (change) => getReceiptFlags({
    registrationId: 'a', amountDue: 599, stated: parseStatedPayment({ ...typed, ...change }, NOW).stated
  });
  assert.deepEqual(flags({ readAmount: '599.00', readPaidOn: '2026-12-28', readPaidTime: '11:30', readReference: '1234567' }), []);
  assert.deepEqual(flags({ readAmount: '1.00', readPaidOn: '2026-12-27', readPaidTime: '00:13', readReference: '758' }), [
    'The receipt image reads 1.00, but the runner entered 599.00.',
    'The receipt image reads 2026-12-27, but the runner entered 2026-12-28.',
    'The receipt image reads 00:13, but the runner entered 11:30.',
    'The receipt image reads reference 758, but the runner entered 1234 567.'
  ]);
  assert.match(flags({ paidTime: '', paidTimeMissing: '1' })[0], /shows no payment time/);
  assert.match(flags({ paidTime: '', paidTimeMissing: '1', readPaidTime: '00:13' })[0], /reads 00:13.*no time/);
  // A record saved before times were asked for.
  assert.deepEqual(getReceiptFlags({ amountDue: 599, stated: { method: 'maya', amount: 599, paidOn: '2026-12-01', referenceKey: '1234' } }), []);
});

function setupForm(read) {
  const make = () => {
    const listeners = {};
    return {
      value: '', textContent: '', checked: false,
      addEventListener: (type, run) => { listeners[type] = run; },
      fire: (type) => listeners[type]?.()
    };
  };
  const names = ['paymentProofFile', 'paidMethod', 'paidAmount', 'paidOn', 'paidTime', 'paidTimeMissing', 'paidReference',
    'readAmount', 'readPaidOn', 'readPaidTime', 'readReference'];
  const fields = Object.fromEntries(names.map((name) => [name, make()]));
  const status = make();
  const form = {
    querySelector: (selector) => (selector === '[data-receipt-status]' ? status : fields[/name="(\w+)"/.exec(selector)[1]])
  };
  const window = {};
  vm.runInNewContext(readSource('receipt-ocr.js'), {
    window, document: { currentScript: null, querySelectorAll: () => [] }, setTimeout, clearTimeout
  });
  window.HelloRunReceiptOcr.attach(form, read);
  const choose = (name, type = 'image/png') => {
    fields.paymentProofFile.files = [{ name, type }];
    return fields.paymentProofFile.fire('change');
  };
  return { fields, status, choose };
}
const READING = { amount: '1.00', paidOn: '2026-12-28', paidTime: '00:13', reference: '123456', method: 'maya' };

test('a picture fills the empty details and keeps what the runner typed', async () => {
  const { fields, status, choose } = setupForm(async () => READING);
  assert.equal(fields.paidTime.required, true);
  fields.paidAmount.value = '599';
  fields.paidAmount.fire('input');
  await choose('a.png');
  assert.equal(fields.paidAmount.value, '599');
  assert.equal(fields.readAmount.value, '1.00');
  assert.equal(fields.paidTime.value, '00:13');
  assert.equal(fields.paidMethod.value, 'maya');
  assert.match(status.textContent, /Check each detail/);
});

test('a new file replaces the old reading, and a PDF is not read', async () => {
  let reads = 0;
  const { fields, status, choose } = setupForm(async () => { reads += 1; return READING; });
  await choose('a.png');
  fields.paidReference.value = 'MINE1';
  fields.paidReference.fire('input');
  await choose('b.pdf', 'application/pdf');
  assert.equal(reads, 1);
  assert.equal(fields.paidOn.value, '');
  assert.equal(fields.readPaidOn.value, '');
  assert.equal(fields.paidReference.value, 'MINE1');
  assert.match(status.textContent, /only read pictures/);
});

test('a slow reading of an earlier file is ignored, and a failure asks for the details', async () => {
  const pending = [];
  const { fields, status, choose } = setupForm(() => new Promise((resolve, reject) => pending.push({ resolve, reject })));
  const first = choose('a.png');
  const second = choose('b.png');
  pending[0].resolve(READING);
  await first;
  assert.equal(fields.paidAmount.value, '');
  assert.match(status.textContent, /Reading/);
  pending[1].reject(new Error('no'));
  await second;
  assert.match(status.textContent, /could not read/);
});

test('ticking "no time" clears and skips the time', async () => {
  const { fields, choose } = setupForm(async () => READING);
  fields.paidTimeMissing.checked = true;
  fields.paidTimeMissing.fire('change');
  await choose('a.png');
  assert.equal(fields.paidTime.required, false);
  assert.equal(fields.paidTime.value, '');
  assert.equal(fields.readPaidTime.value, '00:13');
});
