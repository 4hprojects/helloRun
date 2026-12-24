const mongoose = require('mongoose');
const Registration = require('./Registration');

/*
 * Merch bought by a runner who is already registered. It is its own order, so an unpaid one
 * can close without touching the registration.
 *
 * The payment fields have the same names and rules as on Registration. The payment page,
 * receipt review, reminders, and closing therefore run the same code for both. `status` is
 * "confirmed" while the order is open or paid, and "cancelled" once it is closed.
 *
 * `paymentAmountDue` is what this order costs after the entry fee already paid.
 * `pricingSnapshot.amount` is the full package price.
 */
const packageUpgradeSchema = Registration.schema.pick([
  'eventId', 'userId', 'confirmationCode', 'pricingSnapshot', 'packageShipping', 'paymentAmountDue', 'paymentCurrency',
  'status', 'paymentStatus', 'paymentProof', 'paymentSubmissionCount', 'paymentDeadlineAt', 'paymentReminderAt',
  'unpaidClosedAt', 'paymentReviewedAt', 'paymentReviewedBy', 'paymentReviewNotes', 'paymentRejectionReason',
  'paymentRejectionCode', 'cancelledAt', 'cancelledBy', 'cancellationReason'
]);

packageUpgradeSchema.add({
  registrationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true },
  // The registration's own code, so a runner sees one code everywhere.
  confirmationCode: { type: String, required: true, trim: true, uppercase: true },
  participant: {
    firstName: { type: String, trim: true, default: '' },
    lastName: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, default: '' },
    mobile: { type: String, trim: true, default: '' }
  },
  // What the registration held before the order was paid, so a reversal can restore it.
  previous: {
    pricingSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    paymentAmountDue: { type: Number, default: 0 }
  }
});
packageUpgradeSchema.set('timestamps', true);

// One open or paid order for each registration.
packageUpgradeSchema.index(
  { registrationId: 1 },
  { unique: true, partialFilterExpression: { status: 'confirmed' }, name: 'idx_package_upgrade_active' }
);
packageUpgradeSchema.index({ eventId: 1, paymentStatus: 1 });

module.exports = mongoose.models.PackageUpgrade || mongoose.model('PackageUpgrade', packageUpgradeSchema);
