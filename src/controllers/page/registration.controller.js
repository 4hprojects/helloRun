'use strict';
const mongoose = require('mongoose');
const { isAccumulatedChallenge, resolveChallengeConfig } = require('../../utils/challenge-metrics');

const {
  crypto,
  Event,
  User,
  Registration,
  Submission,
  OrganiserApplication,
  Blog,
  BlogLike,
  communicationService,
  registerBlogView,
  getRunnerRegistrations,
  buildMyRegistrationsPresentation,
  listPolicyDocuments,
  uploadService,
  getCountries,
  isValidCountryCode,
  normalizeCountryCode,
  getCountryName,
  BLOG_CATEGORIES,
  renderWaiverTemplate,
  assertRunDateNotFuture,
  getDateOfBirthValidationError,
  parseRunDateOnly,
  isRunDateAlignedWithEvent,
  canRunnerSubmitPaymentProof,
  getInitialRegistrationPaymentStatus,
  createSubmission,
  editRejectedSubmissionMetadata,
  resubmitSubmission,
  getRunnerSubmissions,
  getRunnerPerformanceSnapshot,
  PERSONAL_RECORD_REGISTRATION_ID,
  AccumulatedActivitySubmission,
  createAccumulatedActivitySubmission,
  getAccumulatedActivitiesForRegistrations,
  buildAccumulatedProgress,
  acquireSubmissionIdempotencyLock,
  buildPaymentProofIdempotencyKey,
  buildProofSubmissionIdempotencyKey,
  resolveAccumulatedTargetDistanceKm,
  resolveAccumulatedTargetSteps,
  evaluateRegistrationAchievementsInBackground,
  getRunnerEarnedBadges,
  loadPublicBadgeVerification,
  getLeaderboardDiscoveryData,
  getEventLeaderboard,
  getMyStanding,
  buildPublicEventSeo,
  buildPublicEventView,
  renderEventDetailsContent,
  getCustomizedRegistrationOptions,
  getRegistrationPackageOptions,
  getRaceCategoryOptions,
  resolveRegistrationPrice,
  getEventBadgesByMongoEventId,
  listProductsByMongoEventId,
  recalculateOrderTotals,
  buildPublicEventListPage,
  listHomepagePromotedEvents,
  getEventCardDisplayState,
  getHomepageCarouselSettings,
  getPostgresClient,
  getPublicEventVisibilityQuery,
  logger,
  recordSyncFailureInBackground,
  recordCriticalAuditEventInBackground,
  countries,
  getAppBaseUrl,
  getSitemapBaseUrl,
  escapeXml,
  buildRegistrationOrderNote,
  formatDateOnly,
  getPublishedEventBySlug,
  renderEventNotFound
} = require('./_shared');
const { canRegisterAgain, reopenCancelledRegistration } = require('../../utils/re-registration');
const { attachMerchStatuses, getRunnerMerchStatus } = require('../../services/package-upgrade.service');
const { getPaymentDeadline } = require('../../utils/registration-order');
const { isPaymentDue, sendRegistrationMessage } = require('../../services/registration-email.service');
const { cancelRegistrationOrder } = require('../../services/shop/payment-review.service');
const { SHIPPING_LABELS, getChosenPackageId, getShirtSizeChart, isMerchOrdered, isShippedPackage, readShippingForm, validatePackageShipping } = require('../../utils/package-shipping');
const { getAmountDue } = require('../../services/registration-payment.service');

const { buildRegistrationPagePresentation } = require('../../services/registration-page-presentation.service');
const { getOnsiteStateForRegistrations } = require('../../services/onsite-roster.service');
const { getBibAssignmentsForRegistrations, issueVirtualBib } = require('../../services/race-bib-assignment.service');
const { reserveCategorySlot, releaseCategorySlot } = require('../../services/category-capacity.service');
const { isTrackingSizes, isOfferedSize } = require('../../services/kit-inventory.service');
const { validateAnswers } = require('../../services/custom-questions.service');
const { requestCancellation } = require('../../services/registration-cancellation.service');
const {
  getClaimEligibilityError,
  findClaimableRegistrations,
  claimRegistration
} = require('../../services/guest-registration-claim.service');
const { renderBibQrCode } = require('../../services/bib-qr-token.service');
const { getRunnerProfileCompleteness } = require('../../services/profile-completion.service');
const {
  MAX_RUNNING_GROUP_NAME_LENGTH,
  normalizeRunningGroupMemberships
} = require('../../utils/running-group-memberships');
const { canUseRunnerWorkspace } = require('../../utils/workspace');
const {
  normalizeRegistrationDetailsInput,
  applyRegistrationDetailsUpdate,
  describeLeaderboardState
} = require('../../services/registration-details.service');

const LEADERBOARD_DISPLAY_OPTIONS = Object.freeze([
  { value: 'full_name', label: 'Show my full name' },
  { value: 'abbreviated', label: 'Show my first name and last initial' },
  { value: 'hidden', label: 'Do not show me on the leaderboard' }
]);
const { invalidateLeaderboardCache } = require('../../services/leaderboard.service');
const {
  TRACKING_APP_OPTIONS,
  OTHER_OPTION_ID,
  normalizeTrackingApps,
  normalizeTrackingAppOther,
  formatTrackingAppsLabel
} = require('../../utils/tracking-apps');

exports.getEventRegistrationForm = async (req, res) => {
  try {
    const [event, user] = await Promise.all([
      getPublishedEventBySlug(req.params.slug),
      User.findById(req.session.userId).select(
        'firstName lastName email mobile country timezone dateOfBirth gender emergencyContactName emergencyContactNumber runningGroup runningGroups role organizerStatus emailVerified accountStatus'
      )
    ]);

    if (!event) {
      return renderEventNotFound(res);
    }
    if (!user) {
      return res.redirect('/login');
    }
    const eligibilityError = getUserRegistrationEligibilityError(user);
    if (eligibilityError) {
      return res.status(403).render('error', {
        title: '403 - Registration Not Allowed',
        status: 403,
        message: eligibilityError
      });
    }

    const registrationWindowError = getRegistrationWindowError(event) || getRegistrationConfigurationError(event);
    const allowedModes = getAllowedParticipationModes(event);
    const allowedRaceDistances = getAllowedRaceDistances(event);
    const raceCategoryOptions = getRaceCategoryOptions(event);
    const raceDistancePricingPreview = buildRaceDistancePricingPreview(event, allowedRaceDistances);
    const profileSnapshot = getRegistrationProfileSnapshot(user);
    const defaultParticipationMode = allowedModes[0] || '';
    const requiresEmergencyContact = shouldRequireEmergencyContactForRegistration(profileSnapshot, defaultParticipationMode);
    const collectEmergencyContact = shouldCollectEmergencyContactForRegistration(profileSnapshot, allowedModes);
    const registrationAddOns = await loadRegistrationAddOns(event._id);
    const customizedRegistrationOptions = getCustomizedRegistrationOptions(event);
    const registrationPackageOptions = buildRegistrationPackageDisplayOptions(event, getRegistrationPackageOptions(event));
    const defaultRegistrationPackage = registrationPackageOptions.find((packageOption) => packageOption.isAvailableNow) || registrationPackageOptions[0] || null;
    const previousRegistration = await Registration.findOne({ eventId: event._id, userId: user._id })
      .select('confirmationCode participationMode raceDistance status paymentStatus paymentProof.url paymentProof.uploadedAt unpaidClosedAt pricingSnapshot paymentAmountDue paymentCurrency addOns addOnsSubtotal addOnsCurrency registeredAt');
    const isRegisteringAgain = canRegisterAgain(previousRegistration);
    const existing = isRegisteringAgain ? null : previousRegistration;

    const formData = getRegistrationFormData({
      ...profileSnapshot,
      participationMode: defaultParticipationMode,
      raceDistance: allowedRaceDistances.length === 1 ? allowedRaceDistances[0] : '',
      consentToLeaderboard: false,
      customizedOptionId: customizedRegistrationOptions[0]?.id || '',
      registrationPackageId: defaultRegistrationPackage?.id || '',
      waiverAccepted: false,
      waiverSignature: '',
      shippingName: `${profileSnapshot.firstName} ${profileSnapshot.lastName}`.trim(),
      shippingMobile: profileSnapshot.mobile
    });
    const registrationPresentation = buildRegistrationPagePresentation({
      event,
      formData,
      profileSnapshot,
      allowedModes,
      allowedRaceDistances,
      raceCategoryOptions,
      raceDistancePricingPreview,
      customizedRegistrationOptions,
      registrationPackageOptions,
      registrationAddOns,
      profileCompleteness: getRunnerProfileCompleteness(user),
      existingRegistration: existing
    });

    return res.render('pages/event-register', {
      title: `Register - ${event.title}`,
      event,
      allowedModes,
      allowedRaceDistances,
      countries,
      errors: {},
      message: getPageMessage(req.query) || (isRegisteringAgain
        ? { type: 'success', text: 'Your earlier registration was cancelled. You can register again below.' }
        : null),
      formData,
      requiresEmergencyContact,
      collectEmergencyContact,
      waiverHtml: renderWaiverTemplate(event.waiverTemplate, {
        organizerName: event.organiserName,
        eventTitle: event.title
      }),
      waiverVersion: Number(event.waiverVersion || 1),
      registrationWindowError,
      trackingAppOptions: TRACKING_APP_OPTIONS,
      existingRegistration: existing || null,
      registrationAddOns,
      raceCategoryOptions,
      raceDistancePricingPreview,
      showRaceDistancePricePreview: isDistancePricingMode(event),
      customizedRegistrationOptions,
      registrationPackageOptions,
      shirtSizeChart: getShirtSizeChart(event, registrationPackageOptions),
      registrationPresentation,
      merchStatus: existing ? await getRunnerMerchStatus({ event, userId: user._id }) : null,
      justRegistered: req.query.registered === '1'
    });
  } catch (error) {
    logger.error('Error loading event registration form:', error);
    return res.status(500).render('error', {
      title: 'Server Error',
      status: 500,
      message: 'An error occurred while loading the registration form.'
    });
  }
};

exports.postEventRegistration = async (req, res) => {
  // Held outside the try so the catch can give a reserved slot back. A slot taken by a
  // registration that then failed would otherwise be lost until someone recounted.
  let reservedCategoryId = '';
  let reservedEventId = null;

  try {
    const [event, user] = await Promise.all([
      getPublishedEventBySlug(req.params.slug),
      User.findById(req.session.userId).select(
        'firstName lastName email mobile country timezone dateOfBirth gender emergencyContactName emergencyContactNumber runningGroup runningGroups role organizerStatus emailVerified accountStatus timezoneConfirmedAt notificationPreferences'
      )
    ]);

    if (!event) {
      return renderEventNotFound(res);
    }
    if (!user) {
      return res.redirect('/login');
    }
    const eligibilityError = getUserRegistrationEligibilityError(user);
    if (eligibilityError) {
      return res.status(403).render('error', {
        title: '403 - Registration Not Allowed',
        status: 403,
        message: eligibilityError
      });
    }

    const allowedModes = getAllowedParticipationModes(event);
    const allowedRaceDistances = getAllowedRaceDistances(event);
    const raceCategoryOptions = getRaceCategoryOptions(event);
    const raceDistancePricingPreview = buildRaceDistancePricingPreview(event, allowedRaceDistances);
    const profileSnapshot = getRegistrationProfileSnapshot(user);
    const selectedParticipationMode = String(req.body.participationMode || '').trim();
    const requiresEmergencyContact = shouldRequireEmergencyContactForRegistration(profileSnapshot, selectedParticipationMode);
    const collectEmergencyContact = shouldCollectEmergencyContactForRegistration(profileSnapshot, allowedModes);
    const emergencyContactName = profileSnapshot.emergencyContactName || String(req.body.emergencyContactName || '').trim();
    const emergencyContactNumber = profileSnapshot.emergencyContactNumber || String(req.body.emergencyContactNumber || '').trim();
    const registrationAddOns = await loadRegistrationAddOns(event._id);
    const customizedRegistrationOptions = getCustomizedRegistrationOptions(event);
    const registrationPackageOptions = buildRegistrationPackageDisplayOptions(event, getRegistrationPackageOptions(event));
    const defaultRegistrationPackage = registrationPackageOptions.find((packageOption) => packageOption.isAvailableNow) || registrationPackageOptions[0] || null;
    const formData = getRegistrationFormData({
      ...profileSnapshot,
      emergencyContactName,
      emergencyContactNumber,
      department: req.body.department,
      position: req.body.position,
      preferredTrackingApps: req.body.preferredTrackingApps,
      preferredTrackingAppOther: req.body.preferredTrackingAppOther,
      leaderboardDisplayPreference: req.body.leaderboardDisplayPreference,
      consentToLeaderboard: req.body.consentToLeaderboard,
      participationMode: req.body.participationMode,
      raceDistance: req.body.raceDistance || (allowedRaceDistances.length === 1 ? allowedRaceDistances[0] : ''),
      customizedOptionId: req.body.customizedOptionId,
      registrationPackageId: getChosenPackageId(req.body, defaultRegistrationPackage?.id),
      orderMerch: req.body.orderMerch,
      addOnProductIds: req.body.addOnProductIds,
      waiverAccepted: req.body.waiverAccepted,
      waiverSignature: req.body.waiverSignature,
      kitSize: req.body.kitSize,
      packageShirtSize: req.body.packageShirtSize,
      shippingName: req.body.shippingName,
      shippingMobile: req.body.shippingMobile,
      shippingStreet: req.body.shippingStreet,
      shippingBarangay: req.body.shippingBarangay,
      shippingCity: req.body.shippingCity,
      shippingProvince: req.body.shippingProvince,
      shippingPostalCode: req.body.shippingPostalCode
    });

    const existingRegistration = await Registration.findOne({ eventId: event._id, userId: user._id });
    const cancelledRegistration = canRegisterAgain(existingRegistration) ? existingRegistration : null;
    if (existingRegistration && !cancelledRegistration) {
      const query = new URLSearchParams({
        type: 'error',
        msg: existingRegistration.status === 'cancelled'
          ? 'Your registration was cancelled. Contact the organizer to register again.'
          : 'You are already registered for this event.'
      });
      return res.redirect(`/events/${event.slug}/register?${query.toString()}`);
    }

    const registrationWindowError = getRegistrationWindowError(event) || getRegistrationConfigurationError(event);
    const validationErrors = validateRegistrationForm(
      formData,
      allowedModes,
      allowedRaceDistances,
      registrationWindowError,
      {
        requiresEmergencyContact,
        expectedSignatureName: `${profileSnapshot.firstName} ${profileSnapshot.lastName}`,
        requiredRegistrationFields: event.requiredRegistrationFields
      }
    );

    const selectedAddOnsResult = resolveSelectedRegistrationAddOns(formData.addOnProductIds, registrationAddOns);
    if (selectedAddOnsResult.invalidIds.length > 0) {
      validationErrors.addOnProductIds = 'One or more selected add-ons are no longer available.';
    }
    const resolvedPrice = resolveRegistrationPrice(event, formData);
    if (!resolvedPrice.ok) {
      if (
        resolvedPrice.errorField === 'registrationPackageId'
        && !registrationPackageOptions.some((packageOption) => packageOption.isAvailableNow)
      ) {
        validationErrors.registrationPackageId = 'No registration package is currently open for pricing dates. Please try again later.';
      } else if (resolvedPrice.errorField === 'registrationPackageId' && formData.orderMerch) {
        validationErrors.registrationPackageId = registrationPackageOptions.some((packageOption) => packageOption.isShipped)
          ? 'Choose a merch item.'
          : 'Merch is no longer on sale. Choose a package to register without it.';
      } else {
        validationErrors[resolvedPrice.errorField || 'pricing'] = resolvedPrice.error || 'Select a valid registration price option.';
      }
    } else {
      const priceChange = getPriceChangeSinceFormOpened(event, formData, resolvedPrice, req.body.priceShownAt);
      if (priceChange) validationErrors.base = priceChange;
    }

    const selectedPackage = resolvedPrice.ok && resolvedPrice.source === 'registration_package'
      ? registrationPackageOptions.find((option) => option.id === resolvedPrice.packageId)
      : null;
    const packageShipping = validatePackageShipping(selectedPackage, formData.packageShippingForm);
    Object.assign(validationErrors, packageShipping.errors);

    // Kit size, only when the event stocks sizes. Checked before capacity so a bad size
    // does not take a slot and immediately give it back.
    if (isTrackingSizes(event)) {
      if (!formData.kitSize && event.kitSizeRequired) {
        validationErrors.kitSize = 'Choose a kit size.';
      } else if (formData.kitSize && !isOfferedSize(event, formData.kitSize)) {
        validationErrors.kitSize = 'Choose one of the sizes this event offers.';
      }
    } else {
      formData.kitSize = '';
    }

    // The organiser's own questions, checked before capacity for the same reason as the
    // kit size: a bad answer must not take a slot and immediately give it back.
    const customAnswers = validateAnswers(event, req.body);
    Object.assign(validationErrors, customAnswers.errors);

    // Capacity: take the slot atomically rather than counting and hoping.
    //
    // This must be the last thing before the registration is written, because from here
    // on a slot is held and every failure path has to give it back.
    if (Object.keys(validationErrors).length === 0 && resolvedPrice.raceCategoryId) {
      const reservation = await reserveCategorySlot(event._id, resolvedPrice.raceCategoryId);
      if (reservation.limited && !reservation.reserved) {
        const category = reservation.category || {};
        validationErrors.raceDistance = `The ${category.distanceLabel || category.name || 'selected'} category is now full (${reservation.slots} slots). Please choose a different distance.`;
      } else if (reservation.reserved) {
        reservedCategoryId = String(resolvedPrice.raceCategoryId);
        reservedEventId = event._id;
      }
    }

    if (Object.keys(validationErrors).length > 0) {
      const registrationPresentation = buildRegistrationPagePresentation({
        event,
        formData,
        profileSnapshot: formData,
        allowedModes,
        allowedRaceDistances,
        raceCategoryOptions,
        raceDistancePricingPreview,
        customizedRegistrationOptions,
        registrationPackageOptions,
        registrationAddOns,
        profileCompleteness: getRunnerProfileCompleteness(user),
        existingRegistration: null
      });
      return res.status(400).render('pages/event-register', {
        title: `Register - ${event.title}`,
        event,
        allowedModes,
        allowedRaceDistances,
        countries,
        errors: validationErrors,
        message: null,
        formData,
        requiresEmergencyContact,
        collectEmergencyContact,
        waiverHtml: renderWaiverTemplate(event.waiverTemplate, {
          organizerName: event.organiserName,
          eventTitle: event.title
        }),
        waiverVersion: Number(event.waiverVersion || 1),
        registrationWindowError,
        trackingAppOptions: TRACKING_APP_OPTIONS,
        existingRegistration: null,
        registrationAddOns,
        raceCategoryOptions,
        raceDistancePricingPreview,
        showRaceDistancePricePreview: isDistancePricingMode(event),
        customizedRegistrationOptions,
        registrationPackageOptions,
        shirtSizeChart: getShirtSizeChart(event, registrationPackageOptions),
        registrationPresentation,
        justRegistered: false
      });
    }

    const confirmationCode = await generateConfirmationCode();
    const renderedWaiver = renderWaiverTemplate(event.waiverTemplate, {
      organizerName: event.organiserName,
      eventTitle: event.title
    });

    const registrationValues = {
      eventId: event._id,
      userId: user._id,
      participant: {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        mobile: formData.mobile,
        country: formData.country,
        dateOfBirth: formData.dateOfBirth ? new Date(`${formData.dateOfBirth}T00:00:00.000Z`) : null,
        gender: formData.gender,
        emergencyContactName: formData.emergencyContactName,
        emergencyContactNumber: formData.emergencyContactNumber,
        runningGroup: formData.runningGroup,
        department: formData.department,
        position: formData.position,
        preferredFitnessApp: formData.preferredFitnessApp,
        preferredTrackingApps: formData.preferredTrackingApps,
        preferredTrackingAppOther: formData.preferredTrackingAppOther
      },
      leaderboardDisplayPreference: formData.leaderboardDisplayPreference,
      consentToLeaderboard: formData.consentToLeaderboard,
      waiver: {
        accepted: true,
        version: Number(event.waiverVersion || 1),
        signature: formData.waiverSignature,
        acceptedAt: new Date(),
        templateSnapshot: String(event.waiverTemplate || ''),
        renderedSnapshot: renderedWaiver
      },
      participationMode: formData.participationMode,
      raceDistance: formData.raceDistance,
      kitSize: formData.kitSize || '',
      customAnswers: customAnswers.answers,
      status: 'confirmed',
      paymentStatus: getInitialRegistrationPaymentStatus(event, resolvedPrice, selectedAddOnsResult.subtotal),
      pricingSnapshot: {
        pricingMode: resolvedPrice.pricingMode,
        source: resolvedPrice.source,
        selectedOptionId: resolvedPrice.selectedOptionId || '',
        optionDescription: resolvedPrice.source === 'customized_option' ? resolvedPrice.label : '',
        raceCategoryId: resolvedPrice.raceCategoryId || '',
        raceCategoryName: resolvedPrice.raceCategoryName || '',
        raceCategoryType: resolvedPrice.raceCategoryType || '',
        raceDistance: resolvedPrice.raceDistance || formData.raceDistance,
        packageId: resolvedPrice.packageId || '',
        packageName: resolvedPrice.packageName || '',
        packagePeriodCode: resolvedPrice.source === 'registration_package' ? resolvedPrice.pricingPeriodCode || '' : '',
        packagePeriodLabel: resolvedPrice.source === 'registration_package' ? resolvedPrice.pricingPeriodLabel || '' : '',
        packageIncludedItems: resolvedPrice.packageIncludedItems || [],
        pricingPeriodCode: resolvedPrice.pricingPeriodCode || '',
        pricingPeriodLabel: resolvedPrice.pricingPeriodLabel || '',
        amount: resolvedPrice.amount,
        currency: resolvedPrice.currency
      },
      paymentAmountDue: resolvedPrice.amount,
      paymentCurrency: resolvedPrice.currency,
      packageShipping: packageShipping.details || undefined,
      confirmationCode,
      registeredAt: new Date()
    };
    const previousCancellation = cancelledRegistration
      ? { code: cancelledRegistration.confirmationCode, reason: cancelledRegistration.cancellationReason }
      : null;
    const registration = cancelledRegistration
      ? reopenCancelledRegistration(cancelledRegistration, registrationValues)
      : new Registration(registrationValues);

    registration.addOns = selectedAddOnsResult.selected;
    registration.addOnsSubtotal = selectedAddOnsResult.subtotal;
    registration.addOnsCurrency = selectedAddOnsResult.currency;
    registration.paymentDeadlineAt = isPaymentDue(registration) ? getPaymentDeadline(event) : null;

    await registration.save();
    // The registration now occupies the slot, so a later error must not give it away.
    reservedCategoryId = '';
    if (previousCancellation) {
      // The earlier order has the earlier price, so it must not be reused.
      await cancelRegistrationOrder(registration._id).catch((error) => {
        logger.error('Earlier registration order was not closed:', { registrationId: String(registration._id), error: error.message });
      });
      recordCriticalAuditEventInBackground({
        actorMongoUserId: user._id,
        action: 'registration.registered_again',
        targetType: 'registration',
        targetId: String(registration._id),
        statusFrom: 'cancelled',
        statusTo: registration.status,
        notes: `Earlier code: ${previousCancellation.code}. Cancellation reason: ${previousCancellation.reason || 'none given'}.`,
        occurredAt: registration.registeredAt
      });
    }
    if (event.bibSettings?.releaseStatus === 'released' && registration.participationMode === 'virtual') {
      issueVirtualBib(registration._id).catch((error) => logger.error('Race bib issuance retry scheduled:', error));
    }
    await createRegistrationCheckoutOrderIfNeeded({
      registration,
      event,
      user,
      selectedAddOns: selectedAddOnsResult.selected,
      addOnsSubtotal: selectedAddOnsResult.subtotal,
      currency: selectedAddOnsResult.currency
    });
    evaluateRegistrationAchievementsInBackground(registration, {
      performedBy: user._id
    });

    await sendRegistrationMessage({ registration, event, user, renderedWaiver });

    if (registration.paymentStatus === 'unpaid' && getAmountDue(registration) > 0) {
      return res.redirect(`/my-registrations/${registration._id}/payment?registered=1`);
    }

    // The confirmation code belongs in the authenticated page, not in browser
    // history, referrer headers, analytics, or copied URLs.
    const query = new URLSearchParams({ registered: '1' });
    return res.redirect(`/events/${event.slug}/register?${query.toString()}`);
  } catch (error) {
    // The registration did not complete, so any slot it was holding goes back.
    if (reservedCategoryId && reservedEventId) {
      await releaseCategorySlot(reservedEventId, reservedCategoryId);
    }

    // Handle duplicate key race safely
    if (error && (error.code === 11000 || error.name === 'DocumentNotFoundError')) {
      const event = await getPublishedEventBySlug(req.params.slug);
      if (event) {
        const query = new URLSearchParams({
          type: 'error',
          msg: 'You are already registered for this event.'
        });
        return res.redirect(`/events/${event.slug}/register?${query.toString()}`);
      }
    }

    logger.error('Error submitting event registration:', error);
    return res.status(500).render('error', {
      title: 'Server Error',
      status: 500,
      message: 'An error occurred while submitting your registration.'
    });
  }
};

exports.postQuickProfileUpdate = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId).select(
      'firstName lastName email mobile country dateOfBirth gender emergencyContactName emergencyContactNumber runningGroup runningGroups'
    );
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    const payload = getQuickProfileUpdatePayload(req.body);
    const errors = validateQuickProfileUpdatePayload(payload);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        errors
      });
    }

    user.mobile = payload.mobile;
    if (payload.hasCountryInput) {
      user.country = payload.country;
    }
    if (payload.dateOfBirth) {
      user.dateOfBirth = new Date(`${payload.dateOfBirth}T00:00:00.000Z`);
    }
    if (payload.gender) {
      user.gender = payload.gender;
    }
    if (payload.hasEmergencyContactInput) {
      user.emergencyContactName = payload.emergencyContactName;
      user.emergencyContactNumber = payload.emergencyContactNumber;
    }
    if (payload.hasRunningGroupsInput) {
      user.runningGroups = payload.runningGroups;
      user.runningGroup = payload.runningGroups[0] || '';
    }
    await user.save();

    return res.json({
      success: true,
      profile: {
        firstName: String(user.firstName || '').trim(),
        lastName: String(user.lastName || '').trim(),
        email: String(user.email || '').trim().toLowerCase(),
        mobile: payload.mobile,
        country: String(user.country || '').trim(),
        countryName: getCountryName(user.country) || user.country,
        dateOfBirth: formatDateForInput(user.dateOfBirth),
        gender: String(user.gender || '').trim(),
        emergencyContactName: String(user.emergencyContactName || '').trim(),
        emergencyContactNumber: String(user.emergencyContactNumber || '').trim(),
        runningGroups: normalizeRunnerGroups(user.runningGroups || user.runningGroup)
      }
    });
  } catch (error) {
    logger.error('Quick profile update error:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to update profile right now.'
    });
  }
};

exports.getMyRegistrations = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId).select('firstName');
    if (!user) {
      return res.redirect('/login');
    }

    const [registrations, submissions] = await Promise.all([
      getRunnerRegistrations(user._id),
      getRunnerSubmissions(user._id, { limit: 300 })
    ]);
    await attachMerchStatuses(registrations);
    const accumulatedRegistrationIds = registrations
      .filter((registration) => isAccumulatedChallenge(registration.eventId))
      .map((registration) => registration._id);
    const accumulatedActivities = await getAccumulatedActivitiesForRegistrations(accumulatedRegistrationIds);
    const accumulatedActivitiesByRegistrationId = new Map();
    for (const activity of accumulatedActivities) {
      const key = String(activity.registrationId);
      const current = accumulatedActivitiesByRegistrationId.get(key) || [];
      current.push(activity);
      accumulatedActivitiesByRegistrationId.set(key, current);
    }
    const submissionsByRegistrationId = new Map(
      submissions.map((item) => [String(item.registrationId?._id || item.registrationId), item])
    );
    const enrichedRegistrations = registrations.map((registration) => {
      const isAccumulated = isAccumulatedChallenge(registration.eventId);
      const challengeConfig = resolveChallengeConfig(registration.eventId);
      const activities = accumulatedActivitiesByRegistrationId.get(String(registration._id)) || [];
      return {
        ...registration,
        isAccumulatedChallenge: isAccumulated,
        accumulatedActivities: activities,
        accumulatedProgress: isAccumulated
          ? buildAccumulatedProgress({
            activities,
            targetDistanceKm: resolveAccumulatedTargetDistanceKm(registration, registration.eventId),
            targetSteps: resolveAccumulatedTargetSteps(registration, registration.eventId),
            primaryMetric: challengeConfig.primaryMetric
          })
          : null,
        submission: submissionsByRegistrationId.get(String(registration._id)) || null
      };
    });
    // Bib and check-in state for onsite entries, so a runner can see their own race pass.
    const onsiteRegistrationIds = enrichedRegistrations
      .filter((registration) => registration.participationMode === 'onsite')
      .map((registration) => String(registration._id));
    const onsiteStateByRegistrationId = await getOnsiteStateForRegistrations(onsiteRegistrationIds);
    for (const registration of enrichedRegistrations) {
      registration.onsite = onsiteStateByRegistrationId.get(String(registration._id)) || null;
    }
    const bibEnabled = enrichedRegistrations.filter((registration) => registration.eventId?.bibSettings?.enabled);
    await Promise.all(bibEnabled
      .filter((registration) => registration.participationMode === 'virtual')
      .map((registration) => issueVirtualBib(registration._id).catch(() => null)));
    const bibAssignments = await getBibAssignmentsForRegistrations(bibEnabled.map((registration) => registration._id))
      .catch(() => new Map());
    for (const registration of enrichedRegistrations) {
      registration.raceBib = bibAssignments.get(String(registration._id)) || null;
    }

    const registrationPresentation = buildMyRegistrationsPresentation(enrichedRegistrations, {
      standardSubmissions: submissions,
      accumulatedActivities
    }, {
      timezone: user.timezone,
      timezoneConfirmedAt: user.timezoneConfirmedAt
    });

    return res.render('pages/my-registrations', {
      title: 'My Registrations - HelloRun',
      registrations: enrichedRegistrations,
      registrationGroups: registrationPresentation.groups,
      registrationCounts: registrationPresentation.counts,
      message: getPageMessage(req.query),
      trackingAppOptions: TRACKING_APP_OPTIONS,
      leaderboardStateLabel: describeLeaderboardState,
      leaderboardDisplayOptions: LEADERBOARD_DISPLAY_OPTIONS,
      countryName: getCountryName,
      genderLabel: formatGenderLabel,
      ageLabel: formatAgeFromDob
    });
  } catch (error) {
    logger.error('Error loading my registrations:', error);
    return res.status(500).render('error', {
      title: 'Server Error',
      status: 500,
      message: 'An error occurred while loading your registrations.'
    });
  }
};

/**
 * Guest registrations this account can take ownership of.
 */
exports.getClaimRegistrations = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId)
      .select('email emailVerified accountStatus firstName')
      .lean();
    if (!user) return res.redirect('/login');

    return res.render('pages/claim-registrations', {
      title: 'Claim a registration - HelloRun',
      user,
      eligibilityError: getClaimEligibilityError(user),
      claimable: await findClaimableRegistrations(user),
      message: getPageMessage(req.query)
    });
  } catch (error) {
    logger.error('Error loading claimable registrations:', error);
    return res.status(500).render('error', {
      title: 'Server Error',
      status: 500,
      message: 'An error occurred while loading your registrations.'
    });
  }
};

exports.postClaimRegistration = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId)
      .select('email emailVerified accountStatus')
      .lean();
    if (!user) return res.redirect('/login');

    await claimRegistration({ registrationId: req.params.registrationId, user });
    return res.redirect(
      `/my-registrations?msg=${encodeURIComponent('That registration is now yours.')}`
    );
  } catch (error) {
    return res.redirect(
      `/my-registrations/claim?type=error&msg=${encodeURIComponent(error.message || 'Could not claim that registration.')}`
    );
  }
};

/**
 * A runner asking to cancel. Records the ask and tells the organiser; it does not
 * cancel, because cancelling a paid registration decides what happens to the money.
 */
exports.postRequestCancellation = async (req, res) => {
  try {
    await requestCancellation({
      registrationId: req.params.registrationId,
      userId: req.session.userId,
      reason: req.body?.reason
    });
    return res.redirect(
      `/my-registrations?msg=${encodeURIComponent('We let the organizer know. They will be in touch about anything owed back.')}`
    );
  } catch (error) {
    return res.redirect(
      `/my-registrations?type=error&msg=${encodeURIComponent(error.message || 'Could not send that request.')}`
    );
  }
};

/**
 * A runner changing their own registration: their leaderboard choice and the contact
 * details captured at signup. Until now these were write-once, so a runner who left the
 * consent box unticked had no way to appear on the leaderboard without asking an
 * organiser to do it for them.
 *
 * The `userId` filter is the entire authorization: a runner can only ever load their own
 * registration. No audit entry or notification here — unlike the organiser route, nobody
 * is acting on someone else's record.
 */
exports.postRegistrationDetails = async (req, res) => {
  const fail = (message) => res.redirect(
    `/my-registrations?type=error&msg=${encodeURIComponent(message)}`
  );
  try {
    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(String(registrationId || ''))) {
      return fail('Registration not found.');
    }

    const registration = await Registration.findOne({
      _id: registrationId,
      userId: req.session.userId
    }).populate('eventId', 'slug');
    if (!registration) {
      return fail('Registration not found.');
    }
    if (registration.status === 'cancelled') {
      return fail('This registration was cancelled and can no longer be edited.');
    }

    // Runners correct their name on their profile, not per registration.
    const { values, errors } = normalizeRegistrationDetailsInput(req.body, { allowName: false });
    const firstError = Object.values(errors)[0];
    if (firstError) {
      return fail(firstError);
    }

    const outcome = applyRegistrationDetailsUpdate({ registration, values });
    if (!outcome.changedFields.length) {
      return res.redirect(`/my-registrations?msg=${encodeURIComponent('No changes to save.')}`);
    }

    // save(), not an atomic update: the post-save hook mirrors participant fields into
    // the Postgres shadow.
    await registration.save();

    const eventSlug = registration.eventId?.slug;
    if (outcome.leaderboardChanged && eventSlug) {
      invalidateLeaderboardCache(eventSlug);
    }

    return res.redirect(
      `/my-registrations?msg=${encodeURIComponent('Your registration was updated.')}`
    );
  } catch (error) {
    logger.error('Error updating runner registration details:', error);
    return fail('Could not update that registration.');
  }
};

/**
 * A runner's own race pass: bib number and the QR staff scan at check-in.
 *
 * The QR carries an opaque encrypted token, so a photo of it reveals nothing about the
 * event or the runner and cannot be edited into a different bib.
 */
exports.getRacePass = async (req, res) => {
  try {
    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(String(registrationId || ''))) {
      return res.status(404).render('error', {
        title: '404 - Not Found',
        status: 404,
        message: 'Registration not found.'
      });
    }

    // Scoped to the signed-in runner, so one race pass cannot be read from another.
    const registration = await Registration.findOne({
      _id: registrationId,
      userId: req.session.userId
    })
      .select('eventId participationMode raceDistance confirmationCode participant paymentStatus')
      .populate('eventId', 'title slug startDate venueName eventType eventTypesAllowed bibSettings')
      .lean();

    if (!registration) {
      return res.status(404).render('error', {
        title: '404 - Not Found',
        status: 404,
        message: 'Registration not found.'
      });
    }

    const onsiteState =
      (await getOnsiteStateForRegistrations([String(registration._id)])).get(String(registration._id)) || null;

    let qrDataUrl = '';
    if (onsiteState?.bibNumber) {
      try {
        const qr = await renderBibQrCode(
          String(registration.eventId?._id || registration.eventId),
          onsiteState.bibNumber,
          registration._id
        );
        qrDataUrl = qr.data_url;
      } catch (error) {
        // The pass is still useful with the bib number alone.
        logger.error('Race pass QR generation failed:', error);
      }
    }

    return res.render('pages/race-pass', {
      title: `Race pass - ${registration.eventId?.title || 'Event'}`,
      registration,
      event: registration.eventId || null,
      onsite: onsiteState,
      qrDataUrl
    });
  } catch (error) {
    logger.error('Error loading race pass:', error);
    return res.status(500).render('error', {
      title: 'Server Error',
      status: 500,
      message: 'An error occurred while loading your race pass.'
    });
  }
};

exports.__testCreateRegistrationAddOnOrderIfNeeded = createRegistrationCheckoutOrderIfNeeded;

exports.__testCreateRegistrationCheckoutOrderIfNeeded = createRegistrationCheckoutOrderIfNeeded;
exports.__testNormalizeRunnerGroups = normalizeRunnerGroups;
exports.__testGetPriceChangeSinceFormOpened = getPriceChangeSinceFormOpened;
exports.__testValidateQuickProfileUpdatePayload = validateQuickProfileUpdatePayload;

function getPageMessage(query) {
  const msg = typeof query.msg === 'string' ? query.msg.trim() : '';
  if (!msg) return null;
  const type = query.type === 'error' ? 'error' : 'success';
  return { type, text: msg.slice(0, 220) };
}

function getRegistrationFormData(body = {}) {
  const runningGroups = normalizeRunnerGroups(body.runningGroups || body.runningGroup);
  const preferredTrackingApps = normalizeTrackingApps(body.preferredTrackingApps);
  const preferredTrackingAppOther = preferredTrackingApps.includes(OTHER_OPTION_ID)
    ? normalizeTrackingAppOther(body.preferredTrackingAppOther)
    : '';
  return {
    firstName: String(body.firstName || '').trim(),
    lastName: String(body.lastName || '').trim(),
    email: String(body.email || '').trim().toLowerCase(),
    mobile: String(body.mobile || '').trim(),
    country: normalizeCountryCode(body.country),
    dateOfBirth: formatDateForInput(body.dateOfBirth),
    gender: String(body.gender || '').trim(),
    emergencyContactName: String(body.emergencyContactName || '').trim(),
    emergencyContactNumber: String(body.emergencyContactNumber || '').trim(),
    runningGroups,
    runningGroup: runningGroups[0] || '',
    department: String(body.department || '').trim(),
    position: String(body.position || '').trim(),
    preferredTrackingApps,
    preferredTrackingAppOther,
    // Readable summary stored alongside the ids for CSV exports and organiser review.
    preferredFitnessApp: formatTrackingAppsLabel(preferredTrackingApps, preferredTrackingAppOther),
    leaderboardDisplayPreference: ['full_name', 'abbreviated', 'hidden'].includes(body.leaderboardDisplayPreference)
      ? body.leaderboardDisplayPreference
      : 'full_name',
    consentToLeaderboard: body.consentToLeaderboard === '1' || body.consentToLeaderboard === 'true' || body.consentToLeaderboard === true || body.consentToLeaderboard === 'on',
    participationMode: String(body.participationMode || '').trim(),
    raceDistance: String(body.raceDistance || '').trim().toUpperCase(),
    customizedOptionId: String(body.customizedOptionId || '').trim(),
    registrationPackageId: String(body.registrationPackageId || '').trim(),
    orderMerch: isMerchOrdered(body),
    addOnProductIds: normalizeRegistrationAddOnIds(body.addOnProductIds),
    waiverAccepted: body.waiverAccepted === '1' || body.waiverAccepted === 'true' || body.waiverAccepted === true || body.waiverAccepted === 'on',
    waiverSignature: String(body.waiverSignature || '').trim(),
    kitSize: String(body.kitSize || '').trim().toUpperCase().slice(0, 12),
    packageShippingForm: readShippingForm(body)
  };
}

function normalizeRegistrationAddOnIds(value) {
  const values = Array.isArray(value) ? value : [value];
  return Array.from(
    new Set(
      values
        .map((item) => String(item || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 25);
}

function getQuickProfileUpdatePayload(body = {}) {
  const hasCountryInput = Object.prototype.hasOwnProperty.call(body, 'country');
  const hasEmergencyContactInput = Object.prototype.hasOwnProperty.call(body, 'emergencyContactName')
    || Object.prototype.hasOwnProperty.call(body, 'emergencyContactNumber');
  const hasRunningGroupsInput = Object.prototype.hasOwnProperty.call(body, 'runningGroups')
    || Object.prototype.hasOwnProperty.call(body, 'runningGroupsText')
    || Object.prototype.hasOwnProperty.call(body, 'runningGroup');
  return {
    mobile: String(body.mobile || '').trim(),
    country: normalizeCountryCode(body.country),
    dateOfBirth: formatDateForInput(body.dateOfBirth),
    gender: String(body.gender || '').trim(),
    emergencyContactName: String(body.emergencyContactName || '').trim(),
    emergencyContactNumber: String(body.emergencyContactNumber || '').trim(),
    requiresEmergencyContact: body.requiresEmergencyContact === '1'
      || body.requiresEmergencyContact === 'true'
      || body.requiresEmergencyContact === true
      || body.requiresEmergencyContact === 'on',
    runningGroups: normalizeRunnerGroups(body.runningGroups || body.runningGroupsText || body.runningGroup),
    hasCountryInput,
    hasEmergencyContactInput,
    hasRunningGroupsInput
  };
}

function validateQuickProfileUpdatePayload(payload) {
  const errors = {};
  const allowedGenderValues = new Set(['male', 'female', 'non_binary', 'prefer_not_to_say']);

  if (!payload.mobile) {
    errors.mobile = 'Mobile is required.';
  } else if (!/^[\d\s\-()+]{7,25}$/.test(payload.mobile)) {
    errors.mobile = 'Enter a valid mobile number.';
  }

  if (payload.hasCountryInput) {
    if (!payload.country) {
      errors.country = 'Country is required.';
    } else if (!isValidCountryCode(payload.country)) {
      errors.country = 'Select a valid country.';
    }
  }

  if (payload.dateOfBirth) {
    const dateOfBirthError = getDateOfBirthValidationError(payload.dateOfBirth);
    if (dateOfBirthError) errors.dateOfBirth = dateOfBirthError;
  }

  if (payload.gender && !allowedGenderValues.has(payload.gender)) {
    errors.gender = 'Select a valid gender option.';
  }

  if (payload.requiresEmergencyContact && !payload.emergencyContactName) {
    errors.emergencyContactName = 'Emergency contact name is required.';
  } else if (payload.emergencyContactName.length > 120) {
    errors.emergencyContactName = 'Emergency contact name must be 120 characters or less.';
  }

  if (payload.requiresEmergencyContact && !payload.emergencyContactNumber) {
    errors.emergencyContactNumber = 'Emergency contact number is required.';
  } else if (payload.emergencyContactNumber && !/^[\d\s\-()+]{7,25}$/.test(payload.emergencyContactNumber)) {
    errors.emergencyContactNumber = 'Enter a valid emergency contact number.';
  }

  if (payload.runningGroups.some((item) => item.length > MAX_RUNNING_GROUP_NAME_LENGTH)) {
    errors.runningGroups = `Each running group must be ${MAX_RUNNING_GROUP_NAME_LENGTH} characters or less.`;
  }

  return errors;
}

function getAllowedParticipationModes(event) {
  const allowed = Array.isArray(event.eventTypesAllowed) ? event.eventTypesAllowed : [];
  const normalized = new Set();

  if (allowed.includes('virtual')) normalized.add('virtual');
  if (allowed.includes('onsite')) normalized.add('onsite');

  // Backward safety for events that only have eventType
  if (!normalized.size) {
    if (event.eventType === 'virtual') normalized.add('virtual');
    if (event.eventType === 'onsite') normalized.add('onsite');
    if (event.eventType === 'hybrid') {
      normalized.add('virtual');
      normalized.add('onsite');
    }
  }

  return Array.from(normalized);
}

function getAllowedRaceDistances(event) {
  const categories = getRaceCategoryOptions(event);
  if (categories.length) {
    return Array.from(new Set(
      categories
        .map((category) => String(category.distanceLabel || category.name || '').trim().toUpperCase())
        .filter(Boolean)
    ));
  }
  const values = Array.isArray(event.raceDistances) ? event.raceDistances : [];
  return values
    .map((item) => String(item || '').trim().toUpperCase())
    .filter(Boolean);
}

async function loadRegistrationAddOns(eventId) {
  try {
    const products = await listProductsByMongoEventId(String(eventId || ''), { limit: 150 });
    return products
      .filter((item) => item
        && item.status === 'active'
        && item.is_visible !== false
        && item.show_during_registration === true)
      .map((item) => ({
        id: String(item.id || ''),
        name: String(item.name || '').trim(),
        slug: String(item.slug || '').trim(),
        productType: String(item.product_type || '').trim() || 'event_shop_item',
        currency: String(item.currency || 'PHP').trim().toUpperCase(),
        basePrice: Math.max(0, Number(item.base_price || 0))
      }))
      .filter((item) => item.name.length > 0)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  } catch (error) {
    logger.warn('Registration add-ons unavailable:', error.message || error);
    return [];
  }
}

function resolveSelectedRegistrationAddOns(selectedIds = [], availableAddOns = []) {
  const byId = new Map(availableAddOns.map((item) => [String(item.id || ''), item]));
  const selected = [];
  const invalidIds = [];

  for (const id of selectedIds) {
    const key = String(id || '').trim();
    if (!key) continue;
    const match = byId.get(key);
    if (!match) {
      invalidIds.push(key);
      continue;
    }

    const unitPrice = Math.max(0, Number(match.basePrice || 0));
    selected.push({
      productId: key,
      name: match.name,
      productType: match.productType || 'event_shop_item',
      currency: match.currency || 'PHP',
      unitPrice,
      quantity: 1,
      lineTotal: unitPrice
    });
  }

  const subtotal = selected.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0);
  const currency = selected[0]?.currency || 'PHP';

  return {
    selected,
    invalidIds,
    subtotal,
    currency
  };
}

async function createRegistrationCheckoutOrderIfNeeded({
  registration,
  event,
  user,
  selectedAddOns = [],
  addOnsSubtotal = 0,
  currency = 'PHP'
} = {}) {
  if (!process.env.DATABASE_URL) return;
  if (!registration || !event || !user) return;

  const registrationFeeAmount = Math.max(0, Number(registration.paymentAmountDue || registration.pricingSnapshot?.amount || 0));
  const addOnsAmount = Math.max(0, Number(addOnsSubtotal || 0));
  const checkoutSubtotal = registrationFeeAmount + addOnsAmount;
  if (!Number.isFinite(checkoutSubtotal) || checkoutSubtotal <= 0) return;

  const orderCurrency = String(registration.paymentCurrency || registration.pricingSnapshot?.currency || currency || 'PHP')
    .trim()
    .toUpperCase() || 'PHP';

  const sql = getPostgresClient();
  const totals = recalculateOrderTotals({
    subtotal: checkoutSubtotal,
    deliveryFee: 0,
    platformFee: 0
  });
  const orderNote = buildRegistrationOrderNote(registration._id);

  try {
    const existingOrderRows = await sql`
      select id
      from orders
      where order_source = 'registration_checkout'
        and customer_note = ${orderNote}
        and order_status <> 'cancelled'
      limit 1
    `;
    if (existingOrderRows.length > 0) return;

    const appUserRows = await sql`
      insert into app_users (mongo_user_id, email, role_snapshot, display_name)
      values (
        ${String(user._id)},
        ${String(user.email || '').trim().toLowerCase()},
        'runner',
        ${`${String(user.firstName || '').trim()} ${String(user.lastName || '').trim()}`.trim()}
      )
      on conflict (mongo_user_id)
      do update set
        email = excluded.email,
        role_snapshot = excluded.role_snapshot,
        display_name = excluded.display_name
      returning id
    `;
    const appUserId = appUserRows[0]?.id;
    if (!appUserId) return;

    const eventCoreRows = await sql`
      insert into events_core (
        mongo_event_id,
        mongo_organizer_user_id,
        slug,
        title,
        organiser_name,
        status,
        event_type
      )
      values (
        ${String(event._id)},
        ${String(event.organizerId || '')},
        ${String(event.slug || '')},
        ${String(event.title || '')},
        ${String(event.organiserName || '')},
        ${String(event.status || 'published')},
        ${String(event.eventType || 'virtual')}
      )
      on conflict (mongo_event_id)
      do update set
        slug = excluded.slug,
        title = excluded.title,
        organiser_name = excluded.organiser_name,
        status = excluded.status,
        event_type = excluded.event_type,
        mongo_organizer_user_id = excluded.mongo_organizer_user_id
      returning id, organiser_id
    `;
    const eventCore = eventCoreRows[0];
    if (!eventCore?.id) return;

    const orderNumber = buildRegistrationOrderNumber();
    const createdOrders = await sql`
      insert into orders (
        order_number,
        buyer_user_id,
        event_id,
        organiser_id,
        subtotal,
        total_amount,
        payment_status,
        order_status,
        order_source,
        fulfilment_status,
        delivery_fee,
        platform_fee,
        currency,
        customer_note
      )
      values (
        ${orderNumber},
        ${appUserId},
        ${eventCore.id},
        ${eventCore.organiser_id || null},
        ${totals.subtotal},
        ${totals.totalAmount},
        'unpaid',
        'pending',
        'registration_checkout',
        'not_started',
        ${totals.deliveryFee},
        ${totals.platformFee},
        ${orderCurrency},
        ${orderNote}
      )
      returning id
    `;
    const orderId = createdOrders[0]?.id;
    if (!orderId) return;

    if (registrationFeeAmount > 0) {
      const pricingSnapshot = registration.pricingSnapshot || {};
      const feeLabel = String(pricingSnapshot.packageName || pricingSnapshot.optionDescription || pricingSnapshot.raceDistance || registration.raceDistance || 'Registration fee').trim();
      await sql`
        insert into order_items (
          order_id,
          product_id,
          variant_id,
          name_snapshot,
          variant_snapshot,
          quantity,
          unit_price,
          line_total
        )
        values (
          ${orderId},
          null,
          null,
          ${feeLabel},
          ${sql.json({
            source: 'registration_fee',
            pricingMode: pricingSnapshot.pricingMode || '',
            pricingSource: pricingSnapshot.source || '',
            selectedOptionId: pricingSnapshot.selectedOptionId || '',
            packageId: pricingSnapshot.packageId || '',
            packageName: pricingSnapshot.packageName || '',
            pricingPeriodCode: pricingSnapshot.pricingPeriodCode || '',
            pricingPeriodLabel: pricingSnapshot.pricingPeriodLabel || '',
            currency: orderCurrency
          })},
          1,
          ${registrationFeeAmount},
          ${registrationFeeAmount}
        )
      `;
    }

    for (const item of Array.isArray(selectedAddOns) ? selectedAddOns : []) {
      const lineTotal = Number(item.lineTotal || 0);
      const unitPrice = Number(item.unitPrice || 0);
      await sql`
        insert into order_items (
          order_id,
          product_id,
          variant_id,
          name_snapshot,
          variant_snapshot,
          quantity,
          unit_price,
          line_total
        )
        values (
          ${orderId},
          ${String(item.productId || '') || null},
          null,
          ${String(item.name || '').trim() || 'Registration add-on'},
          ${sql.json({
            productType: item.productType || 'event_shop_item',
            currency: item.currency || orderCurrency,
            source: 'registration_addon'
          })},
          ${Number(item.quantity || 1)},
          ${unitPrice},
          ${lineTotal}
        )
      `;
    }
  } catch (error) {
    logger.error('Registration add-on order bridge failed:', {
      registrationId: String(registration._id || ''),
      eventId: String(event._id || ''),
      userId: String(user._id || ''),
      error: error?.message || String(error)
    });
  }
}

function buildRegistrationOrderNumber() {
  const dateToken = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomToken = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `HR-REG-${dateToken}-${randomToken}`;
}

function getRegistrationWindowError(event) {
  const now = new Date();
  if (event.registrationOpenAt && now < new Date(event.registrationOpenAt)) {
    return 'Registration is not open yet for this event.';
  }
  if (event.registrationCloseAt && now > new Date(event.registrationCloseAt)) {
    return 'Registration for this event is already closed.';
  }
  return null;
}

function formatRegistrationCurrency(amount, currency = 'PHP') {
  const parsed = Number(amount);
  if (!Number.isFinite(parsed) || parsed < 0) return '';
  const safeCurrency = String(currency || 'PHP').trim().toUpperCase() || 'PHP';
  return `${safeCurrency} ${parsed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * A form left open across a price cutoff shows the old price. The current price always
 * applies, but the runner sees it before being registered at a higher amount.
 */
function getPriceChangeSinceFormOpened(event, formData, currentPrice, priceShownAt) {
  const shownAt = new Date(Number(priceShownAt));
  if (!Number(priceShownAt) || Number.isNaN(shownAt.getTime())) return '';
  const shownPrice = resolveRegistrationPrice(event, formData, { now: shownAt });
  if (!shownPrice.ok || currentPrice.amount <= shownPrice.amount) return '';
  return `The price changed while this form was open. It is now ${formatRegistrationCurrency(currentPrice.amount, currentPrice.currency)}. Review the price, then submit again.`;
}

function isDistancePricingMode(event = {}) {
  if (String(event.feeMode || '').trim() !== 'paid') return false;
  const mode = String(event.pricingMode || '').trim();
  return ['distance_based', 'distance_based_period', 'per_distance', 'per_distance_period'].includes(mode);
}

function buildRaceDistancePricingPreview(event, distances = [], now = new Date()) {
  if (!isDistancePricingMode(event)) return {};
  const preview = {};
  (Array.isArray(distances) ? distances : []).forEach((distance) => {
    const normalizedDistance = String(distance || '').trim().toUpperCase();
    if (!normalizedDistance) return;
    const resolved = resolveRegistrationPrice(event, { raceDistance: normalizedDistance }, { now });
    if (!resolved.ok) {
      preview[normalizedDistance] = {
        ok: false,
        amountLabel: '',
        pricingPeriodLabel: '',
        helper: resolved.error || 'Pricing unavailable for this distance right now.'
      };
      return;
    }
    preview[normalizedDistance] = {
      ok: true,
      amountLabel: formatRegistrationCurrency(resolved.amount, resolved.currency || event.feeCurrency || 'PHP'),
      pricingPeriodLabel: String(resolved.pricingPeriodLabel || '').trim(),
      helper: resolved.pricingPeriodLabel
        ? 'Current active period'
        : 'Current registration amount'
    };
  });
  return preview;
}

function buildRegistrationPackageDisplayOptions(event, packageOptions = [], now = new Date()) {
  return (Array.isArray(packageOptions) ? packageOptions : []).map((option) => {
    const packageOption = {
      ...option,
      isShipped: isShippedPackage(option),
      shippingLabel: SHIPPING_LABELS[option.shippingRule] || ''
    };
    const resolved = resolveRegistrationPrice(event, { registrationPackageId: packageOption.id }, { now });
    if (!resolved.ok) {
      return {
        ...packageOption,
        isAvailableNow: false,
        currentAmount: null,
        currentAmountLabel: '',
        currentPricingPeriodLabel: '',
        availabilityMessage: resolved.error || 'Pricing is not available for this package right now.'
      };
    }
    return {
      ...packageOption,
      isAvailableNow: true,
      currentAmount: resolved.amount,
      currentAmountLabel: resolved.amount === 0 ? 'Free' : formatRegistrationCurrency(resolved.amount, resolved.currency || event.feeCurrency || 'PHP'),
      currentPricingPeriodLabel: String(resolved.pricingPeriodLabel || '').trim(),
      availabilityMessage: ''
    };
  });
}

function getRegistrationConfigurationError(event) {
  const allowedRaceDistances = getAllowedRaceDistances(event);
  if (!allowedRaceDistances.length) {
    return 'Registration is temporarily unavailable because this event has no configured race distances.';
  }
  if (String(event.feeMode || '').trim() === 'paid' && String(event.pricingMode || '').trim() === 'package_period') {
    const registrationPackageOptions = buildRegistrationPackageDisplayOptions(event, getRegistrationPackageOptions(event));
    if (!registrationPackageOptions.length) {
      return 'Registration is temporarily unavailable because no registration packages are configured.';
    }
    if (!registrationPackageOptions.some((packageOption) => packageOption.isAvailableNow)) {
      return 'Registration is temporarily unavailable because no package pricing window is active right now.';
    }
  }
  return null;
}

function validateRegistrationForm(
  formData,
  allowedModes,
  allowedRaceDistances,
  registrationWindowError,
  options = {}
) {
  const errors = {};
  const requiresEmergencyContact = !!options.requiresEmergencyContact;
  const requiredRegistrationFields = new Set(Array.isArray(options.requiredRegistrationFields) ? options.requiredRegistrationFields : []);
  const expectedSignatureName = String(options.expectedSignatureName || '').trim();
  const allowedGenderValues = new Set(['', 'male', 'female', 'non_binary', 'prefer_not_to_say']);
  const allowedLeaderboardDisplayValues = new Set(['full_name', 'abbreviated', 'hidden']);

  if (registrationWindowError) {
    errors.base = registrationWindowError;
    return errors;
  }

  const missingProfileFields = [];
  if (!formData.firstName || formData.firstName.length < 2 || formData.firstName.length > 60) {
    missingProfileFields.push('first name');
  }
  if (!formData.lastName || formData.lastName.length < 2 || formData.lastName.length > 60) {
    missingProfileFields.push('last name');
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!formData.email || !emailRegex.test(formData.email)) {
    missingProfileFields.push('email');
  }
  if (missingProfileFields.length > 0) {
    errors.base = `Your profile is missing valid ${missingProfileFields.join(', ')}. Update your dashboard profile, then try again.`;
  }

  if (formData.mobile && !/^[\d\s\-()+]{7,25}$/.test(formData.mobile)) {
    errors.mobile = 'Enter a valid mobile number.';
  }
  if (requiredRegistrationFields.has('mobile') && !formData.mobile) errors.mobile = 'Contact number is required.';

  if (formData.country && formData.country.length > 100) {
    errors.country = 'Country must be 100 characters or less.';
  } else if (formData.country && !isValidCountryCode(formData.country)) {
    errors.country = 'Select a valid country.';
  }
  if (formData.dateOfBirth) {
    const dateOfBirthError = getDateOfBirthValidationError(formData.dateOfBirth);
    if (dateOfBirthError) errors.dateOfBirth = dateOfBirthError;
  }
  if (!allowedGenderValues.has(formData.gender)) {
    errors.gender = 'Select a valid gender option.';
  }
  if (formData.runningGroup.length > 120) {
    errors.runningGroup = 'Running group must be 120 characters or less.';
  }
  if (formData.department.length > 120) {
    errors.department = 'Department or office must be 120 characters or less.';
  }
  if (requiredRegistrationFields.has('department') && !formData.department) errors.department = 'Department or office is required.';
  if (formData.position.length > 120) {
    errors.position = 'Position or designation must be 120 characters or less.';
  }
  if (requiredRegistrationFields.has('position') && !formData.position) errors.position = 'Position or designation is required.';
  // The tracking field is optional by default. Only the free-text half of "Other" and
  // events that still opt into preferred_fitness_app impose anything.
  if (formData.preferredTrackingApps.includes(OTHER_OPTION_ID) && !formData.preferredTrackingAppOther) {
    errors.preferredTrackingApps = 'Tell us which app or device you use, or clear the "Other" option.';
  }
  if (requiredRegistrationFields.has('preferred_fitness_app') && !formData.preferredTrackingApps.length) {
    errors.preferredTrackingApps = 'Choose at least one tracking app or device.';
  }
  if (!allowedLeaderboardDisplayValues.has(formData.leaderboardDisplayPreference)) {
    errors.leaderboardDisplayPreference = 'Select a valid leaderboard display preference.';
  }
  if (requiredRegistrationFields.has('leaderboard_consent')
    && formData.leaderboardDisplayPreference !== 'hidden'
    && !formData.consentToLeaderboard) {
    errors.consentToLeaderboard = 'Consent is required to display your name on the public leaderboard. Choose “Do not show me” to opt out.';
  }
  if (formData.emergencyContactName && formData.emergencyContactName.length > 120) {
    errors.emergencyContactName = 'Emergency contact name must be 120 characters or less.';
  }
  if (requiresEmergencyContact && !formData.emergencyContactName) {
    errors.emergencyContactName = 'Emergency contact name is required. Update it on your dashboard or add it here.';
  }
  if (formData.emergencyContactNumber && !/^[\d\s\-()+]{7,25}$/.test(formData.emergencyContactNumber)) {
    errors.emergencyContactNumber = 'Enter a valid emergency contact number.';
  }
  if (requiresEmergencyContact && !formData.emergencyContactNumber) {
    errors.emergencyContactNumber = 'Emergency contact number is required. Update it on your dashboard or add it here.';
  }
  if (!formData.waiverAccepted) {
    errors.waiverAccepted = 'You must agree to the waiver before registering.';
  }
  if (!formData.waiverSignature) {
    errors.waiverSignature = 'Digital signature is required.';
  } else if (
    expectedSignatureName &&
    normalizePersonName(formData.waiverSignature) !== normalizePersonName(expectedSignatureName)
  ) {
    errors.waiverSignature = 'Signature must exactly match your account full name.';
  }

  if (!allowedModes.includes(formData.participationMode)) {
    errors.participationMode = 'Select a valid participation mode for this event.';
  }
  if (!allowedRaceDistances.includes(formData.raceDistance)) {
    errors.raceDistance = 'Select a valid race distance for this event.';
  }

  return errors;
}

function formatDateForInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const utcYear = date.getUTCFullYear();
  const utcMonth = String(date.getUTCMonth() + 1).padStart(2, '0');
  const utcDay = String(date.getUTCDate()).padStart(2, '0');
  return `${utcYear}-${utcMonth}-${utcDay}`;
}

function getRegistrationProfileSnapshot(user) {
  const runningGroups = normalizeRunnerGroups(user.runningGroups || user.runningGroup);
  return {
    firstName: String(user.firstName || '').trim(),
    lastName: String(user.lastName || '').trim(),
    email: String(user.email || '').trim().toLowerCase(),
    mobile: String(user.mobile || '').trim(),
    country: normalizeCountryCode(user.country),
    timezone: String(user.timezone || '').trim(),
    timezoneConfirmedAt: user.timezoneConfirmedAt || null,
    dateOfBirth: formatDateForInput(user.dateOfBirth),
    gender: String(user.gender || '').trim(),
    emergencyContactName: String(user.emergencyContactName || '').trim(),
    emergencyContactNumber: String(user.emergencyContactNumber || '').trim(),
    runningGroups,
    runningGroup: runningGroups[0] || ''
  };
}

function isMissingEmergencyContact(profileSnapshot) {
  return !profileSnapshot.emergencyContactName || !profileSnapshot.emergencyContactNumber;
}

function shouldRequireEmergencyContactForRegistration(profileSnapshot, participationMode) {
  return String(participationMode || '').trim().toLowerCase() !== 'virtual'
    && isMissingEmergencyContact(profileSnapshot);
}

function shouldCollectEmergencyContactForRegistration(profileSnapshot, allowedModes = []) {
  return isMissingEmergencyContact(profileSnapshot)
    && allowedModes.some((mode) => String(mode || '').trim().toLowerCase() !== 'virtual');
}

function normalizeRunnerGroups(value) {
  return normalizeRunningGroupMemberships(value);
}

function normalizePersonName(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function formatGenderLabel(value) {
  const normalized = String(value || '').trim();
  if (!normalized) return 'N/A';
  if (normalized === 'prefer_not_to_say') return 'Prefer not to say';
  if (normalized === 'non_binary') return 'Non-binary';
  if (normalized === 'male') return 'Male';
  if (normalized === 'female') return 'Female';
  return normalized;
}

function formatAgeFromDob(value) {
  if (!value) return 'N/A';
  const dob = new Date(value);
  if (Number.isNaN(dob.getTime())) return 'N/A';

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  const dayDiff = today.getDate() - dob.getDate();

  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    age -= 1;
  }

  if (!Number.isInteger(age) || age < 0 || age > 120) {
    return 'N/A';
  }

  return `${age} years old`;
}

function getUserRegistrationEligibilityError(user) {
  if (!user || typeof user.canParticipateInEvents !== 'function') {
    return 'Only registered HelloRun accounts can register for events.';
  }
  if (!canUseRunnerWorkspace(user)) {
    return 'Runner participation is not available for this account.';
  }
  if (user.accountStatus === 'restricted') {
    return 'Your account is currently restricted. Please contact support.';
  }
  if (!user.canParticipateInEvents()) {
    return 'Your account is not eligible to register for events. Please verify your email first.';
  }
  return null;
}

async function generateConfirmationCode() {
  const prefix = 'HR';

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const token = Math.random().toString(36).slice(2, 8).toUpperCase();
    const candidate = `${prefix}-${token}`;
    const exists = await Registration.exists({ confirmationCode: candidate });
    if (!exists) return candidate;
  }
}
