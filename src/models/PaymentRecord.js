const mongoose = require('mongoose');

/*
 * One row per receipt a runner sends for a registration: what they say they paid, what a
 * reviewer noted, and what the event owner saw arrive in the account.
 *
 * `Registration.paymentStatus` stays the only field the rest of the app reads. This record
 * is the evidence behind it. Receipts sent before this model existed get a row when they are
 * next reviewed, and nothing about them is guessed.
 */
const PAYMENT_RECORD_STATES = ['submitted', 'confirmed', 'rejected', 'superseded'];

// What the runner's browser read from the receipt picture. A hint for the reviewer, not proof.
const readingSchema = new mongoose.Schema({
  amount: { type: Number, default: null },
  paidOn: { type: String, default: '', match: /^(\d{4}-\d{2}-\d{2})?$/ },
  paidTime: { type: String, default: '', match: /^(\d{2}:\d{2})?$/ },
  reference: { type: String, trim: true, default: '', maxlength: 80 }
}, { _id: false });

const statedSchema = new mongoose.Schema({
  method: { type: String, trim: true, default: '', maxlength: 30 },
  amount: { type: Number, default: null },
  reference: { type: String, trim: true, default: '', maxlength: 80 },
  referenceKey: { type: String, default: '', maxlength: 80 },
  // Calendar date in Manila, as the runner read it from the receipt.
  paidOn: { type: String, default: '', match: /^(\d{4}-\d{2}-\d{2})?$/ },
  // 24-hour Manila time. Empty on receipts sent before times were asked for.
  paidTime: { type: String, default: '', match: /^(\d{2}:\d{2})?$/ },
  timeMissing: { type: Boolean, default: false },
  read: { type: readingSchema, default: null }
}, { _id: false });

const preparedSchema = new mongoose.Schema({
  result: { type: String, enum: ['ready', 'problem'], required: true },
  note: { type: String, trim: true, default: '', maxlength: 500 },
  // Empty when HelloRun flagged the receipt itself, such as one for a closed order.
  by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  at: { type: Date, required: true }
}, { _id: false });

const confirmedSchema = new mongoose.Schema({
  method: { type: String, trim: true, required: true, maxlength: 30 },
  amount: { type: Number, required: true, min: 0.01 },
  reference: { type: String, trim: true, default: '', maxlength: 80 },
  // "<organizer>:<method>:<reference>". Absent when the payment app shows no reference.
  uniqueKey: { type: String },
  referenceKey: { type: String, default: '', maxlength: 80 },
  noReferenceReason: { type: String, trim: true, default: '', maxlength: 300 },
  overpaidAmount: { type: Number, default: 0 },
  by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  at: { type: Date, required: true }
}, { _id: false });

const paymentRecordSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  registrationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true },
  // Empty for a guest, who has no account.
  runnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  // Set when the receipt pays for merch added after registering.
  upgradeId: { type: mongoose.Schema.Types.ObjectId, ref: 'PackageUpgrade', default: null },
  purpose: { type: String, enum: ['registration', 'upgrade'], default: 'registration' },
  state: { type: String, enum: PAYMENT_RECORD_STATES, default: 'submitted' },
  amountDue: { type: Number, default: 0 },
  currency: { type: String, trim: true, default: 'PHP', maxlength: 10 },
  receiptUrl: { type: String, required: true, maxlength: 1000 },
  receiptKey: { type: String, default: '', maxlength: 500 },
  receiptHash: { type: String, default: '', maxlength: 64 },
  submittedAt: { type: Date, required: true },
  stated: { type: statedSchema, default: () => ({}) },
  prepared: { type: preparedSchema, default: null },
  confirmed: { type: confirmedSchema, default: null }
}, { timestamps: true });

paymentRecordSchema.index({ registrationId: 1, receiptUrl: 1 }, { unique: true });
// One transfer can confirm one receipt only.
paymentRecordSchema.index(
  { 'confirmed.uniqueKey': 1 },
  { unique: true, partialFilterExpression: { 'confirmed.uniqueKey': { $type: 'string' } } }
);
paymentRecordSchema.index({ eventId: 1, state: 1 });
paymentRecordSchema.index({ upgradeId: 1 }, { partialFilterExpression: { upgradeId: { $type: 'objectId' } } });
paymentRecordSchema.index({ receiptHash: 1 });
paymentRecordSchema.index({ 'stated.referenceKey': 1 });
paymentRecordSchema.index({ 'confirmed.referenceKey': 1 });

module.exports = mongoose.models.PaymentRecord || mongoose.model('PaymentRecord', paymentRecordSchema);
module.exports.PAYMENT_RECORD_STATES = PAYMENT_RECORD_STATES;
