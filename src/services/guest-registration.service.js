// src/services/guest-registration.service.js
// Registering someone who has no HelloRun account.
//
// Kept apart from the account flow rather than folded into it. That flow starts from a
// signed-in user and reads their profile, workspace and prior registrations; a guest has
// none of those, and threading "maybe there is no user" through it would put a null check
// in front of every one of those reads. The two share what actually is shared — pricing,
// capacity, the waiver — and diverge where they genuinely differ.

const mongoose = require('mongoose');
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const User = require('../models/User');
const { resolveRegistrationPrice } = require('./registration-price.service');
const { reserveCategorySlot, releaseCategorySlot } = require('./category-capacity.service');
const { isTrackingSizes, isOfferedSize, normaliseSize } = require('./kit-inventory.service');
const { validateAnswers } = require('./custom-questions.service');
const { issueToken } = require('./guest-registration-token.service');
const { renderWaiverTemplate } = require('../utils/waiver');
const { canRunnerSubmitPaymentProof, getInitialRegistrationPaymentStatus } = require('../utils/payment-workflow');
const { describeOrder } = require('../utils/registration-order');
const communicationService = require('./communication.service');
const logger = require('../utils/logger');
const { issueVirtualBib } = require('./race-bib-assignment.service');

const MAX_FIELD = 200;

function clean(value, max = MAX_FIELD) {
  return String(value || '').trim().slice(0, max);
}

function normaliseEmail(value) {
  return clean(value).toLowerCase();
}

/**
 * Does this event actually run the kind of participation being asked for?
 *
 * `eventTypesAllowed` is the explicit list where one exists. Falling back to `eventType`
 * keeps events created before that field was populated working: `hybrid` offers both.
 */
function eventOffersMode(event, mode) {
  const allowed = (Array.isArray(event?.eventTypesAllowed) ? event.eventTypesAllowed : []).filter(Boolean);
  if (allowed.length) return allowed.includes(mode) || allowed.includes('hybrid');
  const type = String(event?.eventType || '').trim();
  if (!type || type === 'hybrid') return true;
  return type === mode;
}

/**
 * Validate what a guest must supply.
 *
 * An account registration can fall back to the profile for anything missing. A guest has
 * no profile, so everything needed to identify them on race day has to come from the form.
 */
/**
 * @param {Object} body
 * @param {Object} [event] - needed to check the kit size and the organiser's own questions.
 *   Optional so every existing caller keeps working unchanged.
 * @param {Object} [options]
 * @param {boolean} [options.requireCustomAnswers=true] - false for a bulk import.
 */
function validateGuestForm(body = {}, event = null, { requireCustomAnswers = true } = {}) {
  const errors = {};
  const form = {
    firstName: clean(body.firstName, 80),
    lastName: clean(body.lastName, 80),
    email: normaliseEmail(body.email),
    mobile: clean(body.mobile, 40),
    participationMode: clean(body.participationMode, 20),
    raceDistance: clean(body.raceDistance, 30),
    emergencyContactName: clean(body.emergencyContactName, 120),
    emergencyContactNumber: clean(body.emergencyContactNumber, 40),
    waiverAccepted: body.waiverAccepted === 'on' || body.waiverAccepted === true,
    waiverSignature: clean(body.waiverSignature, 120),
    kitSize: normaliseSize(body.kitSize),
    // Used only by events priced this way. The price itself is always resolved here.
    registrationPackageId: clean(body.registrationPackageId, 80),
    customizedOptionId: clean(body.customizedOptionId, 80)
  };

  if (!form.firstName) errors.firstName = 'Enter your first name.';
  if (!form.lastName) errors.lastName = 'Enter your last name.';
  if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = 'Enter a valid email address. Your confirmation goes here.';
  }
  if (!form.mobile) errors.mobile = 'Enter a contact number.';

  // `participationMode` and `raceDistance` are both `required` on Registration, so a form
  // that omits them passes validation here and then throws at save() — which is exactly
  // how walk-in registration shipped broken: its form had neither field, this validator
  // raised nothing, and every attempt returned a 500. The contract of this function is
  // that everything the model requires comes from the form, because a guest has no
  // profile to fall back on.
  if (!['virtual', 'onsite'].includes(form.participationMode)) {
    errors.participationMode = 'Choose how this person is taking part.';
  } else if (event && !eventOffersMode(event, form.participationMode)) {
    // Checked against the event, not just the enum. A guest could register `virtual` for
    // an onsite-only race, which the onsite roster filters on — so they vanished from the
    // race-day list entirely while holding a confirmed entry.
    errors.participationMode = 'This event does not offer that kind of participation.';
  }
  if (!form.raceDistance) {
    errors.raceDistance = 'Choose a category.';
  }
  if (!form.waiverAccepted) errors.waiverAccepted = 'You must accept the waiver to register.';
  if (!form.waiverSignature) errors.waiverSignature = 'Type your name to sign the waiver.';

  // Kit size, only when the event actually stocks sizes. An event with no shirt must not
  // start demanding one.
  if (event && isTrackingSizes(event)) {
    if (!form.kitSize && event.kitSizeRequired) {
      errors.kitSize = 'Choose a kit size.';
    } else if (form.kitSize && !isOfferedSize(event, form.kitSize)) {
      errors.kitSize = 'Choose one of the sizes this event offers.';
    }
  } else {
    // Nothing to stock it against, so do not carry an arbitrary string onto the record.
    form.kitSize = '';
  }

  // The organiser's own questions. Validated here rather than at each call site so the
  // guest form, the walk-in desk, the waitlist claim and the importer cannot drift apart.
  if (event) {
    const custom = validateAnswers(event, body, { requireAnswers: requireCustomAnswers });
    Object.assign(errors, custom.errors);
    form.customAnswers = custom.answers;
  } else {
    form.customAnswers = [];
  }

  // Onsite means someone has to be reachable if this person gets hurt.
  if (form.participationMode === 'onsite') {
    if (!form.emergencyContactName) errors.emergencyContactName = 'Enter an emergency contact name.';
    if (!form.emergencyContactNumber) errors.emergencyContactNumber = 'Enter an emergency contact number.';
  }

  return { form, errors };
}

/**
 * Reasons an event will not take a guest registration right now.
 */
function getGuestRegistrationBlock(event) {
  if (event && !event.allowGuestRegistration) {
    return 'This event requires a HelloRun account to register.';
  }
  return getRegistrationClosedBlock(event);
}

/**
 * Reasons an event takes no new entries at all, whoever is asking.
 *
 * Separate from the guest setting because a waitlist offer is not self-registration: like a
 * walk-in, the organiser's event has already decided to give this person a slot.
 */
function getRegistrationClosedBlock(event) {
  if (!event) return 'Event not found.';
  if (event.status !== 'published') return 'This event is not open for registration.';
  const now = Date.now();
  if (event.registrationOpenAt && new Date(event.registrationOpenAt).getTime() > now) {
    return 'Registration has not opened yet.';
  }
  if (event.registrationCloseAt && new Date(event.registrationCloseAt).getTime() < now) {
    return 'Registration for this event has closed.';
  }
  return null;
}

/**
 * Refuse a second guest entry for the same person on the same event.
 *
 * Accounts get this from a unique index; guests cannot, because the partial index is
 * keyed on a user that is absent. Email is the only stable handle a guest has, so it is
 * checked explicitly — a check, not a guarantee, since two requests could still race.
 * Duplicate guest entries are recoverable by an organiser; blocking the common case is
 * what matters.
 */
async function findExistingGuestRegistration(eventId, email) {
  if (!email) return null;
  return Registration.findOne({
    eventId,
    participantType: 'guest',
    'participant.email': email
  })
    .select('_id confirmationCode')
    .lean();
}

/**
 * Does this email already belong to an account?
 *
 * Not a refusal — plenty of people forget they have an account — but it changes what we
 * tell them afterwards, so they are pointed at signing in rather than left with a guest
 * entry they will have to claim later.
 */
async function emailBelongsToAccount(email) {
  if (!email) return false;
  const user = await User.findOne({ email }).select('_id').lean();
  return Boolean(user);
}

function generateConfirmationCode() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `HR-${code}`;
}

/**
 * Create a guest registration and mint its management link.
 *
 * @returns {Promise<{registration: Object, manageToken: string, hasAccount: boolean}>}
 */
async function createGuestRegistration({
  event,
  form,
  requestMeta = {},
  skipConfirmationEmail = false,
  // Set only when the caller already holds the slot for this person. A waitlist offer
  // reserves capacity at the moment it is made — that is what stops somebody registering
  // past a promoted person while they decide — so reserving again here would count one
  // slot twice and shut the category early.
  skipCapacityReservation = false,
  // The public form sends an account holder back to their account; a desk or an offer does not.
  accountMustSignIn = false,
  // The caller is taking the payment itself, so the email must not ask for it.
  skipPaymentPrompt = false
}) {
  // Required lazily: walk-in-registration requires this module, so a top-level import
  // would close a cycle and hand back a half-built module at load time.
  const { findAnyExistingRegistration, describeExistingRegistration } = require('./walk-in-registration.service');

  // Across both kinds of registration, not just guests. The partial unique index is keyed
  // on `userId` being an ObjectId so it never applies to a guest row, and checking only
  // other guests let somebody who already has an account register a second time and turn
  // up as two people for one bib. The walk-in desk has always used this; the public route
  // did not.
  const existing = await findAnyExistingRegistration(event._id, form.email, { accountMustSignIn });
  if (existing) {
    const error = new Error(describeExistingRegistration(existing));
    error.code = 'DUPLICATE_GUEST';
    error.confirmationCode = existing.confirmationCode;
    throw error;
  }

  const resolvedPrice = resolveRegistrationPrice(event, {
    raceDistance: form.raceDistance,
    participationMode: form.participationMode,
    registrationPackageId: form.registrationPackageId,
    customizedOptionId: form.customizedOptionId
  });
  if (resolvedPrice?.error) {
    const error = new Error(resolvedPrice.error);
    error.code = 'PRICING';
    throw error;
  }

  // Take the slot before writing, and give it back if anything after this fails.
  //
  // `reservedCategoryId` stays empty when the caller already holds the slot, which is what
  // keeps the failure paths correct too: this function must only ever release capacity it
  // took itself, or a failed waitlist claim would hand back a slot that still belongs to
  // the offer.
  let reservedCategoryId = '';
  if (resolvedPrice?.raceCategoryId && !skipCapacityReservation) {
    const reservation = await reserveCategorySlot(event._id, resolvedPrice.raceCategoryId);
    if (reservation.limited && !reservation.reserved) {
      const error = new Error('That category is now full. Please choose another.');
      error.code = 'CAPACITY';
      throw error;
    }
    if (reservation.reserved) reservedCategoryId = String(resolvedPrice.raceCategoryId);
  }

  let registration;
  try {
    const renderedWaiver = renderWaiverTemplate(event.waiverTemplate, {
      organizerName: event.organiserName,
      eventTitle: event.title
    });

    registration = new Registration({
      eventId: event._id,
      userId: null,
      participantType: 'guest',
      participant: {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        mobile: form.mobile,
        emergencyContactName: form.emergencyContactName,
        emergencyContactNumber: form.emergencyContactNumber
      },
      participationMode: form.participationMode,
      raceDistance: form.raceDistance || resolvedPrice?.raceDistance || '',
      kitSize: form.kitSize || '',
      customAnswers: form.customAnswers || [],
      status: 'confirmed',
      paymentStatus: getInitialRegistrationPaymentStatus(event, resolvedPrice),
      paymentAmountDue: resolvedPrice?.amount ?? 0,
      paymentCurrency: resolvedPrice?.currency || 'PHP',
      pricingSnapshot: {
        pricingMode: resolvedPrice?.pricingMode || '',
        source: resolvedPrice?.source || '',
        selectedOptionId: resolvedPrice?.selectedOptionId || '',
        optionDescription: resolvedPrice?.source === 'customized_option' ? resolvedPrice.label : '',
        raceCategoryId: resolvedPrice?.raceCategoryId || '',
        raceCategoryName: resolvedPrice?.raceCategoryName || '',
        raceCategoryType: resolvedPrice?.raceCategoryType || '',
        raceDistance: resolvedPrice?.raceDistance || form.raceDistance || '',
        packageId: resolvedPrice?.packageId || '',
        packageName: resolvedPrice?.packageName || '',
        packagePeriodCode: resolvedPrice?.packageId ? resolvedPrice.pricingPeriodCode : '',
        packagePeriodLabel: resolvedPrice?.packageId ? resolvedPrice.pricingPeriodLabel : '',
        packageIncludedItems: resolvedPrice?.packageIncludedItems || [],
        pricingPeriodCode: resolvedPrice?.pricingPeriodCode || '',
        pricingPeriodLabel: resolvedPrice?.pricingPeriodLabel || '',
        amount: resolvedPrice?.amount ?? 0,
        currency: resolvedPrice?.currency || 'PHP'
      },
      waiver: {
        accepted: true,
        version: Number(event.waiverVersion || 1),
        signature: form.waiverSignature,
        acceptedAt: new Date(),
        templateSnapshot: String(event.waiverTemplate || ''),
        renderedSnapshot: renderedWaiver
      },
      confirmationCode: generateConfirmationCode(),
      registeredAt: new Date()
    });

    await registration.save();
  } catch (error) {
    if (reservedCategoryId) {
      await releaseCategorySlot(event._id, reservedCategoryId);
    }
    throw error;
  }

  // From here the registration exists and occupies its slot. Nothing below may release the
  // slot or report a failure: the person is registered, with or without a working link.
  if (event.bibSettings?.releaseStatus === 'released' && registration.participationMode === 'virtual') {
    issueVirtualBib(registration._id).catch((error) => logger.error(`[GuestRegistration] Bib issuance failed: ${error.message}`));
  }

  let manageToken = '';
  try {
    ({ token: manageToken } = await issueToken(registration._id, event._id, 'manage'));
  } catch (error) {
    logger.error(`[GuestRegistration] Private link was not created for ${registration._id}: ${error.message}`);
  }
  const hasAccount = await emailBelongsToAccount(form.email).catch(() => false);
  const amountDueText = getAmountDueText(registration);

  // A bulk import would otherwise mail hundreds of people at once, against a daily
  // budget shared with password resets and payment notices.
  if (!skipConfirmationEmail && manageToken) {
    notifyGuestInBackground({
      registration, event, manageToken, requestMeta, amountDueText: skipPaymentPrompt ? '' : amountDueText
    });
  }

  return { registration, manageToken, hasAccount, amountDueText };
}

/** What a guest still has to pay, in words, or '' when no receipt is expected from them. */
function getAmountDueText(registration) {
  const order = describeOrder(registration);
  return order.amount > 0 && canRunnerSubmitPaymentProof(registration) ? order.amountText : '';
}

function notifyGuestInBackground({ registration, event, manageToken, amountDueText }) {
  (async () => {
    try {
      const baseUrl = String(process.env.APP_URL || '').replace(/\/$/, '');
      await communicationService.notify('registration.guest_confirmed', {
        email: {
          to: registration.participant.email,
          firstName: registration.participant.firstName,
          eventTitle: event.title || 'your event',
          confirmationCode: registration.confirmationCode,
          // The only time this link is ever sent. It is not recoverable from the
          // database, so if the email is lost the guest needs a fresh one.
          manageUrl: `${baseUrl}/guest/registrations/${manageToken}`,
          amountDueText,
          paymentUrl: amountDueText ? `${baseUrl}/guest/registrations/${manageToken}/payment` : '',
          metadata: {
            registrationId: String(registration._id),
            eventId: String(event._id)
          }
        }
      });
    } catch (error) {
      // The registration is already saved; a failed email must not undo it.
      logger.error(`[GuestRegistration] Confirmation email failed: ${error.message}`);
    }
  })();
}

module.exports = {
  validateGuestForm,
  eventOffersMode,
  getGuestRegistrationBlock,
  getRegistrationClosedBlock,
  getAmountDueText,
  createGuestRegistration,
  findExistingGuestRegistration,
  emailBelongsToAccount,
  generateConfirmationCode
};
