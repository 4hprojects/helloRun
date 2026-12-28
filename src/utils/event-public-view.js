const { markdownToHtml } = require('./markdown');
const { CAMPAIGN, isJanuaryActiveQuestEdition } = require('../content/events/january-active-quest-2027');
const { isCapabilityAllowed } = require('../services/provider-policy.service');
const { sanitizeHtml, htmlToPlainText } = require('./sanitize');
const { getCountryName } = require('./country');
const { formatPlatformDate } = require('./platform-date');
const { getActivePricingPeriod } = require('./pricing-period');
const { SHIPPING_LABELS, isShippedPackage, getSellablePackages } = require('./package-shipping');
const {
  isAccumulatedChallenge: isAccumulatedChallengeEvent,
  resolveChallengeConfig
} = require('./challenge-metrics');

const EVENT_DETAILS_SANITIZE_OPTIONS = Object.freeze({
  allowedTags: [
    'p',
    'br',
    'strong',
    'em',
    'u',
    's',
    'ul',
    'ol',
    'li',
    'h1',
    'h2',
    'h3',
    'h4',
    'blockquote',
    'a',
    'hr',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'code',
    'span'
  ],
  allowedAttributes: {
    a: ['href', 'rel', 'target'],
    ol: ['class'],
    ul: ['class'],
    span: ['class']
  },
  transformTags: {
    h1: 'h2'
  }
});

function renderEventDetailsContent(value) {
  const content = String(value || '').trim();
  if (!content) return '';

  if (looksLikeHtml(content)) {
    return sanitizeHtml(content, EVENT_DETAILS_SANITIZE_OPTIONS);
  }

  return sanitizeHtml(markdownToHtml(content), EVENT_DETAILS_SANITIZE_OPTIONS);
}

function buildPublicEventView(event, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  const registrationCount = Number(options.registrationCount || 0);
  const registrationState = buildRegistrationState(event, now);
  const eventTypeLabel = formatEventTypeLabel(event.eventType);
  const allowedModes = normalizeList(event.eventTypesAllowed).map(formatEventTypeLabel).filter(Boolean);
  const raceCategories = buildRaceCategorySummaries(event);
  const categoryDistanceLabels = raceCategories
    .map((category) => category.distanceLabel)
    .filter(Boolean);
  const raceDistances = uniqueList(normalizeList(event.raceDistances).map((item) => item.toUpperCase()).concat(categoryDistanceLabels));
  const hasPublicBadges = Array.isArray(options.eventBadges)
    ? options.eventBadges.length > 0
    : options.hasPublicBadges;
  const rewardItems = buildRewardItems(event, { hasPublicBadges });
  const isFreeRegistration = isFreeToJoin(event, now);
  const merchandiseOffer = buildMerchandiseOffer(event, now);
  // Merch is optional while entry is free, so its prices are not shown as the cost of joining.
  const hasMerchPackages = (event.registrationPackages || []).some(isShippedPackage);
  // The merch card already lists these packages, so they are not repeated.
  const packageOptions = hasMerchPackages && merchandiseOffer ? [] : buildPackageOptions(event, now);
  const pricingOptions = hasMerchPackages && isFreeRegistration ? [] : buildPricingOptions(event, raceCategories, now);
  const pricing = buildPricingSummary(event, packageOptions, pricingOptions, isFreeRegistration);
  const timeline = buildTimeline(event);
  const effectiveProofTypes = getEffectiveProofTypes(event.proofTypesAllowed, options);
  const virtualRules = buildVirtualRules(event, effectiveProofTypes);
  const location = buildLocation(event);
  const heroImageUrl = event.bannerImageUrl || event.posterImageUrl || '/images/helloRun-icon.webp';
  const posterImageUrl = event.posterImageUrl || '';
  const galleryImageUrls = Array.isArray(event.galleryImageUrls) ? event.galleryImageUrls.filter(Boolean) : [];
  const targetDistanceLabel = Number.isFinite(Number(event.targetDistanceKm)) && Number(event.targetDistanceKm) > 0
    ? `${formatNumber(event.targetDistanceKm)} km`
    : (raceDistances[0] || 'Open distance');
  const isAccumulatedChallenge = isAccumulatedChallengeEvent(event);
  const challengeConfig = resolveChallengeConfig(event);
  const categoryGoalOptions = buildCategoryGoalOptions(raceCategories);
  const hasCategorySpecificGoals = isAccumulatedChallenge && categoryGoalOptions.length > 1;
  const distanceSummaryLabel = raceDistances.length
    ? raceDistances.join(', ')
    : targetDistanceLabel;
  const eventEndAt = parseDate(event.eventEndAt);
  const isEnded = Boolean(eventEndAt && eventEndAt < now);
  const descriptionText = htmlToPlainText(event.description || '');
  const rewardLogistics = buildRewardLogistics(event, { packageOptions, pricing });

  return {
    title: event.title || 'HelloRun Event',
    slug: event.slug || '',
    organizerName: event.organiserName || 'HelloRun',
    coOrganizerNames: Array.isArray(options.coOrganizerNames) ? options.coOrganizerNames.filter(Boolean) : [],
    description: event.description || '',
    descriptionText,
    heroSubtitle: buildHeroSubtitle(event, {
      isAccumulatedChallenge,
      hasCategorySpecificGoals,
      targetSteps: challengeConfig.targetSteps
    }),
    heroTagline: String(event.tagline || '').trim() || buildHeroTagline(descriptionText),
    eventTypeLabel,
    allowedModes,
    raceDistances,
    raceCategories,
    challengeMetrics: challengeConfig.metrics,
    primaryChallengeMetric: challengeConfig.primaryMetric,
    targetSteps: challengeConfig.targetSteps,
    rankingOnly: challengeConfig.rankingOnly,
    targetDistanceLabel,
    completionGoalLabel: hasCategorySpecificGoals ? 'Selected category goal' : targetDistanceLabel,
    distanceSummaryLabel,
    isAccumulatedChallenge,
    hasCategorySpecificGoals,
    categoryGoalOptions,
    challengeSummary: buildChallengeSummary(event, {
      isAccumulatedChallenge,
      categoryGoalOptions,
      targetDistanceLabel
    }),
    challengeDates: buildChallengeDates(event),
    keyDates: buildKeyDates(event, { location }),
    participantEssentials: isAccumulatedChallenge ? buildParticipantEssentials(event, challengeConfig, effectiveProofTypes, isFreeRegistration) : [],
    registrationState,
    pricing,
    pricingOptions,
    rewardItems,
    rewardDetails: buildRewardDetails(event),
    digitalRewardsLabel: buildDigitalRewardsLabel(rewardItems, isFreeRegistration),
    rewardLogistics,
    packageOptions,
    merchandiseOffer,
    timeline,
    virtualRules,
    location,
    showLocation: Boolean(location.summary),
    isEnded,
    recap: buildEventRecap(event, {
      distanceSummaryLabel,
      targetDistanceLabel,
      eventTypeLabel,
      isAccumulatedChallenge,
      isEnded,
      effectiveProofTypes
    }),
    heroImageUrl,
    heroPhoto: buildHeroPhoto(event),
    posterImageUrl,
    galleryImageUrls,
    logoUrl: event.logoUrl || '',
    stats: buildStats({ event, registrationCount, targetDistanceLabel, raceDistances, distanceSummaryLabel }),
    primaryCta: registrationState.canRegisterNow
      ? { label: isFreeRegistration ? 'Register for free' : 'Register Now', href: `/events/${event.slug}/register`, disabled: false }
      : { label: registrationState.label, href: '', disabled: true },
    // Organiser-authored questions replace the generated set entirely, so answers never
    // contradict each other. Generated answers remain the fallback when none are written.
    faqItems: buildAuthoredFaqItems(event) || buildEventFaqItems(event, {
      virtualRules,
      packageOptions,
      rewardItems,
      rewardLogistics,
      eventType: String(event.eventType || '').trim()
    }),
    // Which capped categories have filled up, so a full category can offer the waitlist
    // instead of a dead end. Empty unless the organiser switched the waitlist on.
    waitlistCategories: buildWaitlistCategories(event),
    secondaryCtas: [
      event.leaderboardRecognitionEnabled !== false ? { label: 'View Standings', href: `/events/${encodeURIComponent(event.slug || '')}/leaderboard` } : null
    ].filter(Boolean)
  };
}

/**
 * The full categories somebody could queue for.
 *
 * Read straight off the same `slots`/`reserved` pair the atomic reservation maintains, so
 * the page cannot disagree with what the registration path will actually do.
 */
function buildWaitlistCategories(event) {
  if (!event?.waitlistEnabled) return [];
  return (event.raceCategories || [])
    .filter((category) => {
      const slots = Number(category.slots);
      if (!Number.isFinite(slots) || slots <= 0) return false; // uncapped never fills
      return (Number(category.reserved) || 0) >= slots;
    })
    .map((category) => ({
      categoryId: String(category.categoryId || ''),
      label: category.distanceLabel || category.name || category.categoryId || ''
    }));
}

function buildChallengeSummary(event, options = {}) {
  if (!options.isAccumulatedChallenge) {
    return htmlToPlainText(event.description || '') || 'Review the event schedule, registration details, and completion requirements.';
  }

  const goals = Array.isArray(options.categoryGoalOptions) ? options.categoryGoalOptions : [];
  const distances = goals.map((goal) => Number(goal.distanceKm || 0)).filter((value) => value > 0);
  const hasStepsGoal = goals.some((goal) => Number(goal.targetSteps || 0) > 0);
  const hasDistanceGoal = distances.length > 0;
  if (hasDistanceGoal && hasStepsGoal) {
    const distanceLabel = distances.length > 1
      ? `${formatNumber(Math.min(...distances))}-${formatNumber(Math.max(...distances))} km`
      : `${formatNumber(distances[0])} km`;
    const stepsValues = goals.map((goal) => Number(goal.targetSteps || 0)).filter((value) => value > 0);
    const stepsLabel = `${formatNumber(Math.min(...stepsValues))} steps`;
    return `Choose a distance goal (${distanceLabel}), a ${stepsLabel.replace(/ steps$/, '-step')} goal, or a combined goal, and build approved progress during the event window. Combined goals require both targets; one activity can count toward both when it records distance and steps.`;
  }
  if (hasStepsGoal) {
    const stepsValues = goals.map((goal) => Number(goal.targetSteps || 0)).filter((value) => value > 0);
    const stepsLabel = `${formatNumber(Math.min(...stepsValues))} steps`;
    return `Choose a ${stepsLabel} challenge and build your steps through approved activities during the official event window.`;
  }
  const goalLabel = distances.length > 1
    ? `${formatNumber(Math.min(...distances))}-${formatNumber(Math.max(...distances))} km`
    : (goals[0]?.distanceKmLabel || options.targetDistanceLabel || 'your selected distance');
  if (goals.length <= 1) {
    return `Reach ${goalLabel} by adding up approved activities during the official event window.`;
  }
  return `Choose a ${goalLabel} challenge and build your distance through approved activities during the official event window.`;
}

function buildChallengeDates(event) {
  return [
    {
      key: 'registration',
      label: 'Register by',
      value: formatDate(event.registrationCloseAt),
      helper: 'Last day to choose a challenge'
    },
    {
      key: 'activity',
      label: 'Activity period',
      value: formatCompactDateRange(event.virtualWindow?.startAt || event.eventStartAt, event.virtualWindow?.endAt || event.eventEndAt),
      helper: 'Complete eligible activities in this window'
    },
    {
      key: 'submission',
      label: 'Submit by',
      value: formatDate(event.finalSubmissionDeadlineAt || event.eventEndAt),
      helper: 'Final proof submission deadline'
    }
  ];
}

// The three dates a participant plans around, labelled for the page's key-dates strip.
// The proof deadline is kept separate from the activity window because it usually ends later.
function buildKeyDates(event, options = {}) {
  const activityStart = event.virtualWindow?.startAt || event.eventStartAt;
  const activityEnd = event.virtualWindow?.endAt || event.eventEndAt;
  // Onsite-only events have a race day, not an activity window or a proof deadline.
  if (String(event.eventType || '').trim() === 'onsite') {
    return [
      {
        key: 'registration',
        label: 'Registration closes',
        value: formatDate(event.registrationCloseAt),
        icon: 'calendar-x'
      },
      {
        key: 'activity',
        label: 'Race day',
        value: formatCompactDateRange(event.eventStartAt, event.eventEndAt),
        icon: 'flag'
      },
      {
        key: 'location',
        label: 'Venue',
        value: options.location?.publicLabel || 'Venue not listed',
        icon: 'map-pin'
      }
    ];
  }
  return [
    {
      key: 'registration',
      label: 'Registration closes',
      value: formatDate(event.registrationCloseAt) || 'Not listed',
      icon: 'calendar-x'
    },
    {
      key: 'activity',
      label: 'Activity period',
      value: formatCompactDateRange(activityStart, activityEnd) || 'Not listed',
      icon: 'calendar-days'
    },
    {
      key: 'submission',
      label: 'Submit proof by',
      value: formatDate(event.finalSubmissionDeadlineAt || event.eventEndAt) || 'Not listed',
      icon: 'upload-cloud'
    }
  ];
}

// A short line under the title. An organiser-set short title wins; otherwise accumulated
// challenges with one shared goal get "Cover 2,027 km in 2027". Nothing is invented for
// other events, so the hero simply omits the line.
function buildHeroPhoto(event) {
  const wideUrl = String(event.heroPhoto?.wideUrl || '').trim();
  if (!wideUrl) return null;
  return { wideUrl, phoneUrl: String(event.heroPhoto.phoneUrl || '').trim() || wideUrl };
}

function buildHeroSubtitle(event, options = {}) {
  const shortTitle = String(event.shortTitle || '').trim();
  if (shortTitle && shortTitle.toLowerCase() !== String(event.title || '').trim().toLowerCase()) {
    return shortTitle;
  }
  if (!options.isAccumulatedChallenge || options.hasCategorySpecificGoals) return '';

  const targetKm = Number(event.targetDistanceKm);
  const targetSteps = Number(options.targetSteps || 0);
  let goal = '';
  if (Number.isFinite(targetKm) && targetKm > 0) goal = `Cover ${formatNumber(targetKm)} km`;
  else if (targetSteps > 0) goal = `Reach ${formatNumber(targetSteps)} steps`;
  if (!goal) return '';

  // Read the years from the same platform-formatted dates the key-dates strip shows, so a
  // Manila-midnight start (still the previous day in UTC) cannot produce the wrong year.
  const startValue = event.virtualWindow?.startAt || event.eventStartAt;
  const endValue = event.virtualWindow?.endAt || event.eventEndAt;
  const start = parseDate(startValue);
  const end = parseDate(endValue);
  const startYear = (formatDate(startValue).match(/(\d{4})$/) || [])[1];
  const endYear = (formatDate(endValue).match(/(\d{4})$/) || [])[1];
  if (start && end && startYear && startYear === endYear) {
    const spanDays = (end.getTime() - start.getTime()) / 86400000;
    if (spanDays >= 300) return `${goal} in ${startYear}`;
  }
  return goal;
}

// First sentence of the description, capped so the hero stays a single short line.
function buildHeroTagline(descriptionText) {
  const text = String(descriptionText || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const firstSentence = (text.match(/^[^.!?]+[.!?]?/) || [text])[0].trim();
  if (firstSentence.length <= 140) return firstSentence;
  const clipped = firstSentence.slice(0, 137);
  const lastSpace = clipped.lastIndexOf(' ');
  return `${(lastSpace > 80 ? clipped.slice(0, lastSpace) : clipped).replace(/[,;:\s]+$/, '')}…`;
}

function buildDigitalRewardsLabel(rewardItems = [], isFreeRegistration = false) {
  const labels = rewardItems
    .filter((item) => item.type === 'digital' && item.label !== 'Leaderboard recognition')
    .map((item) => item.label.replace(/^Digital /, '').toLowerCase());
  if (!labels.length) return '';
  const joined = labels.length > 1
    ? `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`
    : labels[0];
  return `${isFreeRegistration ? 'Free digital' : 'Digital'} ${joined} for verified finishers`;
}

// Shipping and claiming facts shown beside paid reward bundles. Only states what the
// organiser configured; it never promises free shipping when no fee was set.
function buildRewardLogistics(event, options = {}) {
  const packageOptions = Array.isArray(options.packageOptions) ? options.packageOptions : [];
  const hasPhysicalRewards = Boolean(event.physicalRewardsEnabled) || packageOptions.some((item) => item.includedItems.length);
  if (!hasPhysicalRewards) return { applies: false, notes: [] };

  const notes = [];
  const claimingMethod = String(event.claimingMethod || '').trim();
  const deliveryAmount = options.pricing?.deliveryAmount;
  if (claimingMethod === 'pickup') {
    notes.push('Claim at the organizer pickup point');
  } else {
    if (deliveryAmount !== null && deliveryAmount !== undefined) {
      notes.push(Number(deliveryAmount) > 0
        ? `Delivery fee: ${formatMoney(deliveryAmount, options.pricing?.currency || event.feeCurrency || 'PHP')}`
        : 'Free delivery');
    }
    if (event.requiresPhilippineDeliveryAddress) notes.push('Delivery within the Philippines only');
    if (claimingMethod === 'both') notes.push('Pickup is also available');
  }
  return { applies: true, notes };
}

function buildAuthoredFaqItems(event) {
  const items = (Array.isArray(event.faqItems) ? event.faqItems : [])
    .map((item) => ({
      question: String(item?.question || '').trim(),
      answer: String(item?.answer || '').trim()
    }))
    .filter((item) => item.question && item.answer)
    .slice(0, 8);
  return items.length ? items : null;
}

function buildEventFaqItems(event, options = {}) {
  const items = [];
  const virtualRules = options.virtualRules || {};
  const eventType = options.eventType || '';
  const allowedModes = normalizeList(event.eventTypesAllowed);
  const supportsVirtual = eventType === 'virtual' || (eventType === 'hybrid' && (!allowedModes.length || allowedModes.includes('virtual')));

  if (supportsVirtual) {
    const shipsInPhOnly = Boolean(options.rewardLogistics?.applies && event.requiresPhilippineDeliveryAddress);
    items.push({
      question: 'Can I join from outside the Philippines?',
      answer: event.internationalRunnersAllowed === false
        ? 'No. This event is open to participants based in the Philippines.'
        : `Yes. You can complete eligible activities from anywhere.${shipsInPhOnly ? ' Physical rewards are delivered to Philippine addresses only.' : ''}`
    });
  }

  if (supportsVirtual && virtualRules.acceptedActivitiesSummary) {
    const summary = virtualRules.acceptedActivitiesSummary;
    items.push({
      question: 'Which activities count?',
      answer: [
        `${summary.charAt(0).toUpperCase()}${summary.slice(1)}.`,
        virtualRules.minimumDistance ? `${virtualRules.minimumDistance.charAt(0).toUpperCase()}${virtualRules.minimumDistance.slice(1)}.` : '',
        virtualRules.proofInstructions || ''
      ].filter(Boolean).join(' ')
    });
  }

  const packageOptions = Array.isArray(options.packageOptions) ? options.packageOptions : [];
  const claimingMethodLabel = { pickup: 'pickup', delivery: 'delivery', both: 'delivery or pickup' }[event.claimingMethod] || '';
  if (packageOptions.length) {
    items.push({
      question: packageOptions.length > 1 ? 'How do I get a reward package?' : `How do I get the ${packageOptions[0].name}?`,
      answer: [
        'Choose your package when you register.',
        claimingMethodLabel ? `Rewards are claimed by ${claimingMethodLabel}.` : '',
        String(event.physicalRewardsClaimingNotes || '').trim()
      ].filter(Boolean).join(' ')
    });
  } else if ((options.rewardItems || []).some((item) => item.type === 'physical')) {
    items.push({
      question: 'How do I claim physical rewards?',
      answer: [
        'Physical rewards go to verified finishers.',
        claimingMethodLabel ? `They are claimed by ${claimingMethodLabel}.` : '',
        String(event.physicalRewardsClaimingNotes || '').trim()
      ].filter(Boolean).join(' ')
    });
  }

  if (supportsVirtual && event.finalSubmissionDeadlineAt) {
    items.push({
      question: 'When is the last day to submit proof?',
      answer: `Submit all proof by ${formatDate(event.finalSubmissionDeadlineAt)}. Activities must fall within the activity period to count.`
    });
  }

  return items.slice(0, 4);
}

// The opening sentence of a description is often a tagline, not an eligibility statement.
const AUDIENCE_PATTERN = /\b(open to|open for|exclusive|eligible|only for|for all|for every|everyone|anyone|members?|employees|staff|faculty|students|alumni)\b/i;

function buildProofEntryLabel(challengeConfig = {}) {
  const metrics = challengeConfig.metrics || [];
  if (!metrics.includes('steps')) return 'distance';
  return metrics.includes('distance') ? 'distance or steps' : 'steps';
}

function buildParticipantEssentials(event, challengeConfig = {}, effectiveProofTypes = [], isFreeRegistration = false) {
  const description = htmlToPlainText(event.description || '');
  const sentences = description.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  const audienceSummary = String(sentences[0] || '').trim();
  const deviceSummary = String(sentences.find((sentence) => /smartwatch|smartphone|fitness app/i.test(sentence)) || '').trim();
  const activityStartAt = parseDate(event.virtualWindow?.startAt || event.eventStartAt);
  const activityEndAt = parseDate(event.virtualWindow?.endAt || event.eventEndAt);
  const activityDays = activityStartAt && activityEndAt
    ? Math.max(1, Math.floor((activityEndAt - activityStartAt) / 86400000) + 1)
    : null;
  const targetSteps = Number(challengeConfig.targetSteps || 0);
  const requiresScreenshot = effectiveProofTypes.includes('photo');
  const items = [];

  if (AUDIENCE_PATTERN.test(audienceSummary)) items.push({ key: 'eligibility', label: 'Who can join', value: audienceSummary });
  if (isFreeRegistration) {
    items.push({ key: 'cost', label: 'Registration fee', value: 'Free' });
  }
  if (String(event.eventType || '').trim() === 'virtual' || normalizeList(event.eventTypesAllowed).includes('virtual')) {
    items.push({
      key: 'format',
      label: 'Where you participate',
      value: 'Complete eligible activities anywhere — there is no onsite race.'
    });
  }
  if (targetSteps > 0) {
    const dailySteps = activityDays ? Math.ceil(targetSteps / activityDays / 100) * 100 : null;
    items.push({
      key: 'steps-guide',
      label: 'Step guide',
      value: dailySteps
        ? `${formatNumber(targetSteps)} total · about ${formatNumber(dailySteps)} per day`
        : `${formatNumber(targetSteps)} total steps`
    });
  }
  items.push({
    key: 'proof',
    label: 'What to submit',
    value: requiresScreenshot
      ? `Upload a fitness-app screenshot, then enter the matching ${buildProofEntryLabel(challengeConfig)} in HelloRun.`
      : 'Submit only your own accurate, non-duplicate activity records.'
  });
  if (deviceSummary) items.push({ key: 'device', label: 'What you need', value: deviceSummary });

  return items;
}

function isFinishedEvent(event, now = new Date()) {
  const endAt = parseDate(event?.eventEndAt);
  return Boolean(endAt && endAt < now);
}

function buildPublicEventSeo(event, baseUrl = '', now = new Date()) {
  const campaign = isJanuaryActiveQuestEdition(event) ? CAMPAIGN : null;
  const title = String(event.seoTitle || '').trim() || campaign?.seoTitle || `${event.title || 'HelloRun Event'} - HelloRun`;
  const canonicalUrl = baseUrl && event.slug ? `${baseUrl.replace(/\/+$/, '')}/events/${event.slug}` : '';
  const description = String(event.metaDescription || '').trim() || campaign?.metaDescription || htmlToPlainText(event.description || event.eventDetailsMarkdown || '').slice(0, 160);
  const socialImage = String(event.socialImageUrl || '').trim();
  const preferredImage = socialImage || event.posterImageUrl || event.bannerImageUrl || '/images/helloRun-icon.webp';
  const ogImage = /^https?:\/\//i.test(preferredImage)
    ? preferredImage
    : (baseUrl ? `${baseUrl.replace(/\/+$/, '')}/${preferredImage.replace(/^\/+/, '')}` : preferredImage);

  return {
    title,
    description,
    canonicalUrl,
    robots: isFinishedEvent(event, now) ? 'noindex, follow' : '',
    ogTitle: title,
    twitterTitle: title,
    ogType: 'article',
    ogImage,
    // Only the dedicated social image has known dimensions; null omits the size tags.
    ogImageWidth: socialImage ? 1200 : null,
    ogImageHeight: socialImage ? 630 : null,
    ogImageType: preferredImage.toLowerCase().endsWith('.webp') ? 'image/webp' : undefined,
    structuredDataJson: buildEventStructuredDataJson(event, {
      canonicalUrl,
      description,
      imageUrl: ogImage
    })
  };
}

function buildEventStructuredDataJson(event, options = {}) {
  const eventType = String(event.eventType || '').trim();
  // Virtual events carry no Event schema unless the event opts in; it then declares online
  // attendance, never a physical place.
  const isVirtual = eventType === 'virtual' && event.virtualEventSchema === true;
  if (!isVirtual && !['onsite', 'hybrid'].includes(eventType)) return '';

  const startDate = parseDate(event.eventStartAt);
  const endDate = parseDate(event.eventEndAt);
  const locationName = String(event.venueName || '').trim();
  const streetAddress = String(event.venueAddress || '').trim();
  const addressLocality = String(event.city || '').trim();
  const addressRegion = String(event.province || '').trim();
  const addressCountry = getCountryName(event.country) || String(event.country || '').trim();
  if (!startDate || !endDate || (!isVirtual && !locationName && !streetAddress && !addressLocality)) return '';

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: String(event.title || 'HelloRun Event').trim(),
    description: options.description || undefined,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: `https://schema.org/${{ hybrid: 'Mixed', virtual: 'Online' }[eventType] || 'Offline'}EventAttendanceMode`,
    location: isVirtual ? { '@type': 'VirtualLocation', url: options.canonicalUrl || undefined } : {
      '@type': 'Place',
      name: locationName || streetAddress || addressLocality,
      address: {
        '@type': 'PostalAddress',
        streetAddress: streetAddress || undefined,
        addressLocality: addressLocality || undefined,
        addressRegion: addressRegion || undefined,
        addressCountry: addressCountry || undefined
      }
    },
    image: options.imageUrl ? [options.imageUrl] : undefined,
    organizer: {
      '@type': 'Organization',
      name: String(event.organiserName || 'HelloRun').trim(),
      url: options.canonicalUrl || undefined
    },
    url: options.canonicalUrl || undefined
  };

  const fixedAmount = firstFiniteNumber(event.feeAmount);
  const pricingMode = normalizePricingMode(event.pricingMode, event.feeMode);
  const hasVariablePriceConfiguration = (Array.isArray(event.distancePricing) && event.distancePricing.length > 0)
    || (Array.isArray(event.customizedOptions) && event.customizedOptions.length > 0)
    || (Array.isArray(event.registrationPackages) && event.registrationPackages.length > 0);
  if (options.canonicalUrl && (event.feeMode !== 'paid' || (
    fixedAmount !== null
    && pricingMode === 'distance_based'
    && !hasVariablePriceConfiguration
  ))) {
    structuredData.offers = {
      '@type': 'Offer',
      url: `${options.canonicalUrl}/register`,
      price: event.feeMode === 'paid' ? fixedAmount : 0,
      priceCurrency: String(event.feeCurrency || 'PHP').trim().toUpperCase() || 'PHP'
    };
  }

  return safeJsonForHtml(structuredData);
}

function safeJsonForHtml(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function looksLikeHtml(value) {
  return /<\/?[a-z][\s\S]*>/i.test(String(value || ''));
}

function buildRegistrationState(event, now) {
  const registrationOpenAt = parseDate(event.registrationOpenAt);
  const registrationCloseAt = parseDate(event.registrationCloseAt);
  const eventEndAt = parseDate(event.eventEndAt);
  const isPast = eventEndAt && eventEndAt < now;
  const isNotOpenYet = registrationOpenAt && registrationOpenAt > now;
  const isClosed = registrationCloseAt && registrationCloseAt < now;
  const canRegisterNow = !isPast && !isNotOpenYet && !isClosed;

  if (event.status && event.status !== 'published') {
    return {
      label: event.status === 'cancelled' ? 'Event Cancelled' : 'Registration Unavailable',
      tone: 'closed',
      canRegisterNow: false,
      helper: event.status === 'cancelled'
        ? 'This event has been cancelled by the organizer.'
        : 'This event is not currently published for registration.'
    };
  }

  if (isPast) {
    return {
      label: 'Event Ended',
      tone: 'closed',
      canRegisterNow: false,
      helper: `Event ended ${formatDate(eventEndAt)}.`
    };
  }
  if (isClosed) {
    return {
      label: 'Registration Closed',
      tone: 'closed',
      canRegisterNow: false,
      helper: `Registration closed ${formatDate(registrationCloseAt)}.`
    };
  }
  if (isNotOpenYet) {
    return {
      label: 'Registration Opens Soon',
      tone: 'upcoming',
      canRegisterNow: false,
      helper: `Registration opens ${formatDate(registrationOpenAt)}.`
    };
  }

  return {
    label: 'Registration Open',
    tone: 'open',
    canRegisterNow: true,
    helper: registrationCloseAt ? `Registration closes ${formatDate(registrationCloseAt)}.` : 'Registration is currently open.'
  };
}

function buildPricingSummary(event, packageOptions, pricingOptions = [], isFreeRegistration = false) {
  const currency = event.feeCurrency || 'PHP';
  const pricingMode = normalizePricingMode(event.pricingMode, event.feeMode);
  const registrationAmount = firstFiniteNumber(event.feeAmount);
  const finalAmount = firstFiniteNumber(event.finalEventFee, event.suggestedEventFee);
  const deliveryAmount = event.deliveryFeeEnabled ? firstFiniteNumber(event.deliveryFeeAmount) : null;
  const hasPackages = packageOptions.length > 0;
  const hasPricingOptions = pricingOptions.length > 0;

  if (event.feeMode !== 'paid' || (isFreeRegistration && !pricingOptions.length)) {
    return {
      label: 'Free registration',
      amountLabel: 'Free',
      helper: deliveryAmount !== null || hasPackages
        ? 'Optional add-ons or delivery fees may apply when configured by the organizer.'
        : 'No registration fee is listed for this event.',
      currency,
      registrationAmount: 0,
      deliveryAmount,
      hasOptionalCosts: deliveryAmount !== null || hasPackages
    };
  }

  if ((pricingMode === 'package_period' || pricingMode === 'distance_based_period') && !hasPricingOptions) {
    return {
      label: 'Registration pricing',
      amountLabel: 'Not currently available',
      helper: 'No registration price is active for the current date.',
      currency,
      registrationAmount: null,
      deliveryAmount,
      hasOptionalCosts: deliveryAmount !== null || hasPackages,
      availableNow: false
    };
  }

  if (hasPricingOptions) {
    const prices = pricingOptions
      .map((option) => firstFiniteNumber(option.amount))
      .filter((amount) => amount !== null);
    const minAmount = prices.length ? Math.min(...prices) : null;
    const maxAmount = prices.length ? Math.max(...prices) : null;
    const amountLabel = minAmount === null
      ? 'See options'
      : minAmount === maxAmount
        ? formatMoney(minAmount, currency)
        : `${formatMoney(minAmount, currency)} - ${formatMoney(maxAmount, currency)}`;
    const isCustomizedPricing = pricingMode === 'customized_options' || pricingMode === 'customized_options_period';
    return {
      label: isCustomizedPricing ? 'Signup options' : 'Registration pricing',
      amountLabel,
      helper: isCustomizedPricing
        ? 'Choose your signup option during registration.'
        : pricingMode === 'package_period'
          ? 'Price depends on the package selected during registration.'
          : 'Price depends on the distance selected during registration.',
      currency,
      registrationAmount: minAmount,
      deliveryAmount,
      hasOptionalCosts: true
    };
  }

  if (registrationAmount !== null && registrationAmount > 0) {
    return {
      label: 'Registration fee',
      amountLabel: formatMoney(registrationAmount, currency),
      helper: deliveryAmount !== null ? `Delivery or claiming fee: ${formatMoney(deliveryAmount, currency)}.` : 'Payment instructions are shown during registration when required.',
      currency,
      registrationAmount,
      deliveryAmount,
      hasOptionalCosts: deliveryAmount !== null || hasPackages
    };
  }

  if (hasPackages) {
    return {
      label: 'Free base registration',
      amountLabel: 'Free to join',
      helper: 'Optional event packages are available below.',
      currency,
      registrationAmount: 0,
      deliveryAmount,
      hasOptionalCosts: true
    };
  }

  if (deliveryAmount !== null && finalAmount !== null && finalAmount <= deliveryAmount) {
    return {
      label: 'Free base registration',
      amountLabel: 'Free to join',
      helper: `Optional delivery or add-on fee: ${formatMoney(deliveryAmount, currency)}.`,
      currency,
      registrationAmount: 0,
      deliveryAmount,
      hasOptionalCosts: true
    };
  }

  if (finalAmount !== null && finalAmount > 0) {
    return {
      label: 'Event fee',
      amountLabel: formatMoney(finalAmount, currency),
      helper: deliveryAmount !== null ? `Includes configured event and delivery fees where applicable.` : 'Payment instructions are shown during registration when required.',
      currency,
      registrationAmount: finalAmount,
      deliveryAmount,
      hasOptionalCosts: deliveryAmount !== null
    };
  }

  return {
    label: 'Pricing not listed',
    amountLabel: 'Pricing not listed',
    helper: 'The organizer has not published final pricing details yet.',
    currency,
    registrationAmount: null,
    deliveryAmount,
    hasOptionalCosts: deliveryAmount !== null
  };
}

function buildPricingOptions(event, raceCategories = [], now = new Date()) {
  if (event.feeMode !== 'paid') return [];
  const pricingMode = normalizePricingMode(event.pricingMode, event.feeMode);
  const currency = event.feeCurrency || 'PHP';

  if (pricingMode === 'customized_options' || pricingMode === 'customized_options_period') {
    return (Array.isArray(event.customizedOptions) ? event.customizedOptions : [])
      .map((option) => {
        const label = String(option?.shortDescription || '').trim();
        const amount = firstFiniteNumber(option?.amount);
        if (!label || amount === null) return null;
        return {
          type: 'customized_option',
          label,
          amount,
          amountLabel: formatMoney(amount, currency),
          helper: 'Selectable during signup'
        };
      })
      .filter(Boolean);
  }

  if (pricingMode === 'package_period') {
    return getSellablePackages(event)
      .map((packageOption) => {
        const label = String(packageOption?.name || '').trim();
        const activePeriod = getActivePricingPeriod(packageOption?.pricingPeriods, now);
        const activeAmount = activePeriod ? firstFiniteNumber(activePeriod.amount) : null;
        const amount = activeAmount;
        if (!label || amount === null) return null;
        return {
          type: 'registration_package',
          label,
          amount,
          amountLabel: formatMoney(amount, currency),
          helper: 'Current package amount',
          pricingPeriodBadge: activePeriod?.label || ''
        };
      })
      .filter(Boolean);
  }

  if (pricingMode === 'distance_based' || pricingMode === 'distance_based_period') {
    const activePeriod = pricingMode === 'distance_based_period'
      ? getActivePricingPeriod(event.pricingPeriods, now)
      : null;
    const categoriesById = new Map();
    const categoriesByDistance = new Map();
    raceCategories.forEach((category) => {
      if (category.id) categoriesById.set(category.id, category);
      if (category.distanceLabel && !categoriesByDistance.has(category.distanceLabel)) {
        categoriesByDistance.set(category.distanceLabel, category);
      }
    });

    return (Array.isArray(event.distancePricing) ? event.distancePricing : [])
      .map((item) => {
        const distanceLabel = String(item?.distance || '').trim().toUpperCase();
        const categoryId = String(item?.categoryId || '').trim();
        const category = (categoryId && categoriesById.get(categoryId)) || categoriesByDistance.get(distanceLabel);
        const label = category ? category.pricingLabel : distanceLabel;
        const activeAmount = activePeriod
          ? firstFiniteNumber(getDistancePeriodAmount(item, activePeriod.code))
          : null;
        const amount = pricingMode === 'distance_based_period'
          ? activeAmount
          : firstFiniteNumber(item?.amount, item?.regularAmount);
        if (!label || amount === null) return null;
        return {
          type: 'distance_based',
          label,
          amount,
          amountLabel: formatMoney(amount, currency),
          helper: pricingMode === 'distance_based_period'
            ? (activeAmount !== null ? 'Current active period amount' : 'Based on selected distance and registration date')
            : 'Based on selected distance',
          pricingPeriodBadge: pricingMode === 'distance_based_period' ? (activePeriod?.label || '') : ''
        };
      })
      .filter(Boolean);
  }

  return [];
}

function buildRewardItems(event, options = {}) {
  const items = [];
  if (event.digitalCertificateEnabled !== false) items.push({ label: 'Digital certificate', type: 'digital' });
  const shouldListDigitalBadge = options.hasPublicBadges === undefined
    ? event.digitalBadgeEnabled
    : Boolean(event.digitalBadgeEnabled && options.hasPublicBadges);
  if (shouldListDigitalBadge) items.push({ label: 'Digital badge', type: 'digital' });
  if (event.leaderboardRecognitionEnabled !== false) items.push({ label: 'Leaderboard recognition', type: 'digital' });

  if (event.physicalRewardsEnabled) {
    if (event.physicalRewardMedalEnabled) items.push({ label: 'Finisher medal', type: 'physical' });
    if (event.physicalRewardShirtEnabled) items.push({ label: 'Event shirt', type: 'physical' });
    if (event.physicalRewardPatchEnabled) items.push({ label: 'Patch', type: 'physical' });
    if (event.physicalRewardTowelEnabled) items.push({ label: 'Towel', type: 'physical' });
    if (event.physicalRewardFinisherKitEnabled) items.push({ label: 'Finisher kit', type: 'physical' });
    normalizeOtherItems(event.physicalRewardOtherItems).forEach((item) => {
      items.push({ label: item.name, type: 'physical' });
    });
  }

  return items;
}

function buildRewardDetails(event) {
  return {
    description: String(event.physicalRewardsDescription || '').trim(),
    claimingNotes: String(event.physicalRewardsClaimingNotes || '').trim(),
    deliveryDescription: String(event.deliveryFeeDescription || '').trim(),
    // claimingMethod defaults to delivery, so it means nothing until a physical reward exists.
    claimingMethodLabel: event.physicalRewardsEnabled === false && !(event.registrationPackages || []).length ? '' : {
      pickup: 'Pickup',
      delivery: 'Delivery',
      both: 'Delivery or pickup'
    }[event.claimingMethod] || '',
    leaderboardRecognitionEnabled: event.leaderboardRecognitionEnabled !== false,
    specialBenefits: (Array.isArray(event.specialRewardBenefits) ? event.specialRewardBenefits : [])
      .map((benefit) => {
        const title = String(benefit?.title || '').trim();
        if (!title) return null;
        return {
          title,
          description: String(benefit?.description || '').trim(),
          validUntil: benefit?.validUntil ? formatDate(benefit.validUntil) : '',
          appliesToPackageNames: normalizeList(benefit?.appliesToPackageNames)
        };
      })
      .filter(Boolean)
  };
}

function buildCategoryGoalOptions(raceCategories = []) {
  const seen = new Set();
  return raceCategories
    .map((category) => {
      const distanceKmRaw = firstFiniteNumber(category?.distanceKm);
      const distanceKm = distanceKmRaw !== null && distanceKmRaw > 0 ? distanceKmRaw : 0;
      const targetStepsRaw = firstFiniteNumber(category?.targetSteps);
      const targetSteps = targetStepsRaw !== null && targetStepsRaw > 0 ? targetStepsRaw : 0;
      if (distanceKm <= 0 && targetSteps <= 0) return null;
      const distanceLabel = distanceKm > 0
        ? String(category.distanceLabel || `${formatNumber(distanceKm)}K`).trim().toUpperCase()
        : '';
      const name = String(category.name || distanceLabel || `${formatNumber(targetSteps)} Steps`).trim();
      const key = `${name.toLowerCase()}|${distanceKm}|${targetSteps}`;
      if (seen.has(key)) return null;
      seen.add(key);
      const goalLabel = distanceKm > 0 && targetSteps > 0
        ? `${formatNumber(distanceKm)} km + ${formatNumber(targetSteps)} steps`
        : (distanceKm > 0 ? `${formatNumber(distanceKm)} km` : `${formatNumber(targetSteps)} steps`);
      return {
        id: category.id,
        name,
        compactName: compactAccumulatedGoalName(name),
        distanceLabel,
        distanceKm,
        targetSteps,
        // `distanceKmLabel` is retained for older templates and callers. New
        // presentation code should use the metric-neutral goal label.
        distanceKmLabel: goalLabel,
        targetStepsLabel: targetSteps > 0 ? `${formatNumber(targetSteps)} steps` : '',
        goalTypeLabel: distanceKm > 0 && targetSteps > 0
          ? 'Distance + steps'
          : (distanceKm > 0 ? 'Distance goal' : 'Step goal'),
        goalLabel
      };
    })
    .filter(Boolean);
}

function compactAccumulatedGoalName(name) {
  const normalizedName = String(name || '').trim();
  const withoutLeadingDistance = normalizedName
    .replace(/^\d+(?:\.\d+)?\s*(?:km|k)\b[\s:–—-]*/i, '')
    .trim();

  return withoutLeadingDistance || normalizedName;
}

function buildRaceCategorySummaries(event) {
  const structuredCategories = Array.isArray(event.raceCategories) ? event.raceCategories : [];
  const summaries = structuredCategories
    .map((category, index) => {
      const name = String(category?.name || '').trim();
      const distanceLabel = String(category?.distanceLabel || '').trim().toUpperCase();
      const displayName = name || distanceLabel;
      if (!displayName) return null;

      const typeLabel = formatRaceCategoryTypeLabel(category?.type);
      const distanceKm = firstFiniteNumber(category?.distanceKm);
      const distanceKmLabel = distanceKm !== null && distanceKm > 0 ? `${formatNumber(distanceKm)} km` : '';
      const targetStepsRaw = firstFiniteNumber(category?.targetSteps);
      const targetSteps = targetStepsRaw !== null && targetStepsRaw > 0 ? targetStepsRaw : 0;
      const targetStepsLabel = targetSteps > 0 ? `${formatNumber(targetSteps)} steps` : '';
      const slots = firstFiniteNumber(category?.slots);
      const slotsLabel = slots !== null && slots > 0 ? `${formatNumber(slots)} slots` : '';
      const reserved = Math.max(0, firstFiniteNumber(category?.reserved) || 0);
      const remainingSlots = slots !== null && slots > 0 ? Math.max(0, slots - reserved) : null;
      const isFull = remainingSlots === 0;
      const availabilityLabel = remainingSlots === null
        ? ''
        : (isFull
          ? (event.waitlistEnabled ? 'Full · Waitlist available' : 'Full')
          : `${formatNumber(remainingSlots)} of ${formatNumber(slots)} spots available`);
      const cutoffTime = String(category?.cutoffTime || '').trim();
      const ageGroup = String(category?.ageGroup || '').trim();
      const rewardsDescription = String(category?.rewardsDescription || '').trim();
      const details = [distanceLabel, distanceKmLabel, targetStepsLabel, availabilityLabel, cutoffTime, ageGroup].filter(Boolean);

      return {
        id: String(category?.categoryId || category?._id || category?.id || `category-${index + 1}`).trim(),
        name: displayName,
        type: String(category?.type || 'distance').trim() || 'distance',
        typeLabel,
        distanceLabel,
        distanceKm,
        distanceKmLabel,
        targetSteps,
        targetStepsLabel,
        goalLabel: distanceKm > 0 && targetSteps > 0
          ? `${formatNumber(distanceKm)} km + ${formatNumber(targetSteps)} steps`
          : (distanceKm > 0 ? distanceKmLabel : targetStepsLabel),
        slots,
        slotsLabel,
        reserved,
        remainingSlots,
        isFull,
        availabilityLabel,
        cutoffTime,
        ageGroup,
        rewardsDescription,
        summary: details.join(' | ') || typeLabel,
        pricingLabel: name && distanceLabel && name.toUpperCase() !== distanceLabel ? `${name} (${distanceLabel})` : displayName,
        isLegacy: false
      };
    })
    .filter(Boolean);

  if (summaries.length) return summaries;

  return normalizeList(event.raceDistances)
    .map((distance, index) => {
      const label = distance.toUpperCase();
      const distanceKm = parseLeadingDistanceKm(label);
      return {
        id: `legacy-distance-${index + 1}`,
        name: label,
        type: 'distance',
        typeLabel: 'Distance',
        distanceLabel: label,
        distanceKm,
        distanceKmLabel: distanceKm ? `${formatNumber(distanceKm)} km` : '',
        targetSteps: 0,
        targetStepsLabel: '',
        goalLabel: distanceKm ? `${formatNumber(distanceKm)} km` : label,
        slots: null,
        slotsLabel: '',
        cutoffTime: '',
        ageGroup: '',
        rewardsDescription: '',
        summary: label,
        pricingLabel: label,
        isLegacy: true
      };
    });
}

function parseLeadingDistanceKm(value) {
  const normalized = String(value || '').trim().toUpperCase().replace(/\s+/g, '');
  const match = normalized.match(/^(\d+(?:\.\d+)?)(?:(?:KM|K)(?:[^0-9.]|$)|$)/);
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isFinite(number) && number > 0 ? number : null;
}

/** Free now, including a paid event that currently offers a package for exactly zero. */
function isFreeToJoin(event, now = new Date()) {
  if (event.feeMode !== 'paid') return true;
  return normalizePricingMode(event.pricingMode, event.feeMode) === 'package_period'
    && getSellablePackages(event).some((item) => getActivePricingPeriod(item.pricingPeriods, now)?.amount === 0);
}

function buildPackageOptions(event, now = new Date()) {
  return getSellablePackages(event)
    .map((packageOption) => {
      const name = String(packageOption.name || '').trim();
      if (!name) return null;
      const periods = Array.isArray(packageOption.pricingPeriods) ? packageOption.pricingPeriods : [];
      const activePeriod = getActivePricingPeriod(periods, now);
      const activeAmount = activePeriod ? firstFiniteNumber(activePeriod.amount) : null;
      const listedPrices = periods
        .map((period) => firstFiniteNumber(period.amount))
        .filter((amount) => amount !== null);
      const lowestListedAmount = listedPrices.length ? Math.min(...listedPrices) : null;
      const usesPeriodPricing = normalizePricingMode(event.pricingMode, event.feeMode) === 'package_period';
      return {
        name,
        notes: String(packageOption.notes || '').trim(),
        amountLabel: usesPeriodPricing
          ? (activeAmount !== null ? formatMoney(activeAmount, event.feeCurrency || 'PHP') : 'Not currently available')
          : (lowestListedAmount !== null ? `From ${formatMoney(lowestListedAmount, event.feeCurrency || 'PHP')}` : 'Price shown during registration'),
        availableNow: !usesPeriodPricing || activeAmount !== null,
        includedItems: formatIncludedItems(packageOption.includedItems),
        imageUrl: /^https?:\/\//i.test(String(packageOption.imageUrl || '').trim()) ? String(packageOption.imageUrl).trim() : ''
      };
    })
    .filter(Boolean);
}

/**
 * Optional merchandise sold only after verified completion. It is presented next to the
 * finisher rewards and never touches registration pricing. While ordering is in preview,
 * the card carries the preview note and no order action; the order action itself lives in
 * the finisher's dashboard, not on the public page.
 */
function buildMerchandiseOffer(event, now = new Date()) {
  const merchandise = event?.finisherMerchandise;
  if (!merchandise || merchandise.enabled !== true) return null;
  const name = String(merchandise.name || '').trim();
  const amount = firstFiniteNumber(merchandise.priceAmount);
  if (!name || amount === null) return null;
  const orderingOpen = merchandise.orderingState === 'open';
  const currency = merchandise.currency || 'PHP';
  const previewItems = orderingOpen ? [] : (merchandise.previewItems || []).map((item) => ({
    name: item.name,
    priceLabel: formatMoney(item.priceAmount, currency, { symbol: true }),
    description: item.description || '',
    shippingNote: item.shippingNote || ''
  }));
  // Once sales start, the card shows the packages themselves, so prices match registration.
  const saleItems = getSellablePackages(event).filter(isShippedPackage).map((item) => {
    const price = getActivePricingPeriod(item.pricingPeriods, now)?.amount ?? null;
    return price === null ? null : {
      name: String(item.name || '').trim(),
      priceLabel: formatMoney(price, event.feeCurrency || currency, { symbol: true }),
      description: String(item.notes || '').trim(),
      shippingNote: `${SHIPPING_LABELS[item.shippingRule]}.`
    };
  }).filter(Boolean);
  const isOnSale = saleItems.length > 0;
  return {
    name,
    priceLabel: formatMoney(amount, currency, { symbol: true }),
    description: String(merchandise.description || '').trim(),
    shippingNote: String(merchandise.shippingNote || '').trim(),
    availabilityLabel: isOnSale ? 'Available now' : previewItems.length ? 'Coming soon' : 'Available after verified completion',
    items: isOnSale ? saleItems : previewItems,
    isOnSale,
    orderingOpen,
    note: String((orderingOpen || isOnSale ? merchandise.openNote : merchandise.previewNote) || '').trim(),
    images: (Array.isArray(merchandise.imageItems) ? merchandise.imageItems : [])
      .map((item) => ({
        url: String(item?.url || '').trim(),
        alt: String(item?.alt || '').trim()
      }))
      .filter((item) => /^https?:\/\//i.test(item.url))
      .slice(0, 4)
  };
}

function buildTimeline(event) {
  return [
    { label: 'Registration Opens', value: formatDate(event.registrationOpenAt), icon: 'calendar-plus' },
    { label: 'Registration Closes', value: formatDate(event.registrationCloseAt), icon: 'calendar-x' },
    { label: 'Event Starts', value: formatDate(event.eventStartAt), icon: 'flag' },
    { label: 'Event Ends', value: formatDate(event.eventEndAt), icon: 'badge-check' },
    event.finalSubmissionDeadlineAt
      ? { label: 'Final Submission Deadline', value: formatDate(event.finalSubmissionDeadlineAt), icon: 'upload-cloud' }
      : null
  ].filter(Boolean);
}

function buildVirtualRules(event, effectiveProofTypes = []) {
  const challengeConfig = resolveChallengeConfig(event);
  const acceptedActivities = normalizeList(event.acceptedRunTypes).map(formatActivityTypeLabel);
  const proofTypeKeys = effectiveProofTypes;
  const proofTypes = proofTypeKeys.map(formatProofTypeLabel);
  const supportsScreenshotAndEntry = proofTypeKeys.includes('photo') && proofTypeKeys.includes('manual');
  const venueMentionsTreadmill = /treadmill/i.test(String(event.venueName || ''));
  const minimumDistance = Number.isFinite(Number(event.minimumActivityDistanceKm)) && Number(event.minimumActivityDistanceKm) > 0
    ? `${formatNumber(event.minimumActivityDistanceKm)} km minimum per submission`
    : '';

  return {
    completionMode: challengeConfig.accumulated
      ? `${challengeConfig.metrics.map((metric) => metric === 'steps' ? 'steps' : 'distance').join(' and ')} accumulated challenge`
      : 'Single activity completion',
    targetDistanceKm: Number.isFinite(Number(event.targetDistanceKm)) ? Number(event.targetDistanceKm) : null,
    targetSteps: challengeConfig.targetSteps,
    trackedMetrics: challengeConfig.metrics,
    primaryMetric: challengeConfig.primaryMetric,
    rankingOnly: challengeConfig.rankingOnly,
    acceptedActivities,
    acceptedActivitiesSummary: [
      acceptedActivities.join(', '),
      venueMentionsTreadmill ? 'including treadmill walking or running' : ''
    ].filter(Boolean).join(', '),
    proofTypes,
    proofInstructions: supportsScreenshotAndEntry
      ? `Upload a fitness-app screenshot showing the activity date, then enter the matching ${buildProofEntryLabel(challengeConfig)} in HelloRun.`
      : (proofTypes.length ? `Submit ${proofTypes.join(', ').toLowerCase()} for review.` : 'Submit your result through HelloRun for review.'),
    submissionTimingInstructions: event.finalSubmissionDeadlineAt
      ? `Submit after each activity, after several days, or all at once by ${formatDate(event.finalSubmissionDeadlineAt)}.`
      : 'Submit during the event submission window.',
    minimumDistance,
    finalSubmissionDeadline: formatDate(event.finalSubmissionDeadlineAt),
    leaderboardMode: formatLeaderboardMode(event.leaderboardMode),
    recognitionMode: formatRecognitionMode(event.recognitionMode),
    virtualWindowLabel: formatDateRange(event.virtualWindow?.startAt, event.virtualWindow?.endAt)
  };
}

function buildLocation(event) {
  const cityCountry = [event.city, getCountryName(event.country)].filter(Boolean).join(', ');
  const summary = [event.venueName, cityCountry].filter(Boolean).join(' - ');
  const isVirtualOnly = String(event.eventType || '').trim() === 'virtual';
  return {
    venueName: event.venueName || '',
    address: event.venueAddress || '',
    cityCountry,
    summary,
    publicLabel: summary || (isVirtualOnly ? 'Anywhere' : 'Location details not listed')
  };
}

function buildEventRecap(event, options = {}) {
  if (!options.isEnded) return null;

  const distanceLabel = options.distanceSummaryLabel || options.targetDistanceLabel || 'the listed event distance';
  const completionLabel = options.isAccumulatedChallenge
    ? 'build verified distance across eligible activities'
    : 'complete the selected distance during the official event window';
  const proofTypes = normalizeList(options.effectiveProofTypes).map(formatProofTypeLabel);

  return {
    body: `The ${event.title || 'HelloRun event'} encouraged runners, walkers, and active community members to ${completionLabel}. Participants could join ${distanceLabel} and submit clear activity proof for organizer review.`,
    details: [
      `Event mode: ${options.eventTypeLabel || 'Event'}.`,
      proofTypes.length ? `Accepted proof included ${proofTypes.join(', ')}.` : 'Submitted activities were reviewed based on the event rules.',
      event.leaderboardRecognitionEnabled !== false ? 'Approved submissions counted toward event recognition and leaderboard records.' : 'Approved submissions counted toward event completion records.'
    ]
  };
}

function buildStats({ event, registrationCount, targetDistanceLabel, raceDistances = [], distanceSummaryLabel = '' }) {
  const isAccumulatedChallenge = isAccumulatedChallengeEvent(event);
  const hasMultipleDistances = !isAccumulatedChallenge && raceDistances.length > 1;
  const stats = [
    { label: 'Signups', value: String(registrationCount), helper: 'Registered participants' }
  ];

  if (isAccumulatedChallenge && raceDistances.length) {
    stats.push({
      label: raceDistances.length > 1 ? 'Registration Options' : 'Registration Option',
      value: distanceSummaryLabel || raceDistances.join(', '),
      helper: raceDistances.length > 1 ? 'Distance labels' : 'Distance label'
    });
  } else {
    stats.push({
      label: isAccumulatedChallenge ? 'Target' : (hasMultipleDistances ? 'Distances' : 'Distance'),
      value: isAccumulatedChallenge ? targetDistanceLabel : (distanceSummaryLabel || targetDistanceLabel),
      helper: isAccumulatedChallenge ? 'Accumulated goal' : (hasMultipleDistances ? 'Race distances' : 'Race distance')
    });
  }

  if (event.eventEndAt && event.eventStartAt) {
    const start = parseDate(event.eventStartAt);
    const end = parseDate(event.eventEndAt);
    if (start && end && end >= start) {
      const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1);
      stats.push({ label: 'Duration', value: `${days} days`, helper: 'Event window' });
    }
  }

  return stats;
}

function formatIncludedItems(includedItems = {}) {
  const items = [];
  if (includedItems.medal) items.push('Medal');
  if (includedItems.shirt) items.push('Shirt');
  if (includedItems.towel) items.push('Towel');
  if (includedItems.patch) items.push('Patch');
  if (includedItems.finisherKit) items.push('Finisher kit');
  normalizeList(includedItems.otherItemNames).forEach((item) => items.push(item));
  return items;
}

function normalizeOtherItems(value) {
  return (Array.isArray(value) ? value : [])
    .map((item) => ({
      name: String(item?.name || '').trim(),
      amount: firstFiniteNumber(item?.amount)
    }))
    .filter((item) => item.name);
}

function normalizeList(value) {
  return (Array.isArray(value) ? value : [])
    .map((item) => String(item || '').trim())
    .filter(Boolean);
}

function uniqueList(items) {
  const seen = new Set();
  const result = [];
  items.forEach((item) => {
    const value = String(item || '').trim();
    if (!value || seen.has(value)) return;
    seen.add(value);
    result.push(value);
  });
  return result;
}

function formatEventTypeLabel(value) {
  const normalized = String(value || '').trim();
  if (normalized === 'onsite') return 'Onsite';
  if (normalized === 'hybrid') return 'Hybrid';
  if (normalized === 'virtual') return 'Virtual';
  return normalized || 'Event';
}

function formatActivityTypeLabel(value) {
  const labels = {
    run: 'Running or jogging',
    walk: 'walking',
    hike: 'hiking',
    trail_run: 'trail running'
  };
  return labels[value] || value;
}

function formatRaceCategoryTypeLabel(value) {
  const labels = {
    distance: 'Distance',
    challenge: 'Challenge',
    open: 'Open',
    other: 'Other'
  };
  return labels[value] || 'Category';
}

function formatProofTypeLabel(value) {
  const labels = {
    running_app_sync: 'Strava activity import',
    gps: 'GPS activity',
    photo: 'Fitness-app screenshot',
    manual: 'Matching activity details'
  };
  return labels[value] || value;
}

// Credentials alone are not enough: Strava's terms must also permit event proof.
function isRunningAppSyncAvailable(env = process.env) {
  return isCapabilityAllowed('strava', 'eventProof', { env }) && ['STRAVA_CLIENT_ID', 'STRAVA_CLIENT_SECRET', 'STRAVA_REDIRECT_URI']
    .every((name) => String(env?.[name] || '').trim());
}

function getEffectiveProofTypes(proofTypes, options = {}) {
  const runningAppSyncAvailable = typeof options.runningAppSyncAvailable === 'boolean'
    ? options.runningAppSyncAvailable
    : isRunningAppSyncAvailable(options.env || process.env);

  return normalizeList(proofTypes).filter((proofType) => (
    proofType !== 'running_app_sync' || runningAppSyncAvailable
  ));
}

function normalizePricingMode(value, feeMode = 'free') {
  if (String(feeMode || '').trim() !== 'paid') return 'free';
  const raw = String(value || '').trim();
  if (!raw || raw === 'free') return 'distance_based';
  if (raw === 'same_fee') return 'customized_options';
  if (raw === 'per_distance') return 'distance_based';
  if (raw === 'per_distance_period') return 'distance_based_period';
  return raw;
}

function formatLeaderboardMode(value) {
  const labels = {
    finishers: 'Finishers leaderboard',
    top_metric: 'Top official metric',
    finishers_and_top_metric: 'Finishers and top official metric',
    top_distance: 'Top total distance',
    finishers_and_top_distance: 'Finishers and top total distance'
  };
  return labels[value] || 'Leaderboard recognition';
}

function formatRecognitionMode(value) {
  const labels = {
    completion_only: 'Completion recognition',
    completion_with_optional_ranking: 'Completion with optional ranking'
  };
  return labels[value] || 'Completion recognition';
}

function formatDateRange(startValue, endValue) {
  const start = formatDate(startValue);
  const end = formatDate(endValue);
  if (start === 'Date not listed' && end === 'Date not listed') return 'Event window not listed';
  return `${start} - ${end}`;
}

function formatCompactDateRange(startValue, endValue) {
  const start = formatDate(startValue);
  const end = formatDate(endValue);
  const startParts = start.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
  const endParts = end.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);

  if (!startParts || !endParts) return formatDateRange(startValue, endValue);
  if (start === end) return start;
  if (startParts[3] === endParts[3] && startParts[1] === endParts[1]) {
    return `${startParts[1]} ${startParts[2]}–${endParts[2]}, ${startParts[3]}`;
  }
  if (startParts[3] === endParts[3]) {
    return `${startParts[1]} ${startParts[2]}–${endParts[1]} ${endParts[2]}, ${startParts[3]}`;
  }
  return `${start}–${end}`;
}

function formatDate(value) {
  return formatPlatformDate(value, 'Date not listed');
}

// `symbol: true` renders pesos as "₱1,099" for product copy; other currencies keep the code.
function formatMoney(amount, currency = 'PHP', { symbol = false } = {}) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return 'Amount not listed';
  const code = currency || 'PHP';
  const prefix = symbol && String(code).toUpperCase() === 'PHP' ? '₱' : `${code} `;
  return `${prefix}${value.toLocaleString('en-US', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}

function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value || '');
  return number.toLocaleString('en-US', {
    maximumFractionDigits: 2
  });
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getDistancePeriodAmount(distancePrice = {}, code = '') {
  if (code === 'early_bird') return distancePrice?.earlyBirdAmount;
  if (code === 'regular') return distancePrice?.regularAmount;
  if (code === 'late') return distancePrice?.lateAmount;
  return distancePrice?.amount;
}

function firstFiniteNumber(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue;
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return null;
}

module.exports = {
  buildPublicEventSeo,
  buildPublicEventView,
  getEffectiveProofTypes,
  isFinishedEvent,
  isRunningAppSyncAvailable,
  renderEventDetailsContent
};
