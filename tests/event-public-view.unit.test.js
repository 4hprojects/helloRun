const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildPublicEventSeo,
  buildPublicEventView,
  getEffectiveProofTypes,
  isRunningAppSyncAvailable,
  renderEventDetailsContent
} = require('../src/utils/event-public-view');
const {
  getPublicEventVisibilityQuery,
  isPublicEventVisible,
  canExposeTestEvents
} = require('../src/utils/public-event-visibility');

test('renderEventDetailsContent preserves safe Quill HTML', () => {
  const html = renderEventDetailsContent('<h1>Challenge Details</h1><p>Earn a <strong>badge</strong>.</p><script>alert(1)</script>');

  assert.match(html, /<h2>Challenge Details<\/h2>/);
  assert.doesNotMatch(html, /<h1\b/);
  assert.match(html, /<strong>badge<\/strong>/);
  assert.doesNotMatch(html, /script/);
  assert.doesNotMatch(html, /&lt;h1&gt;/);
});

test('renderEventDetailsContent normalizes every rich-description h1 without losing supported structure', () => {
  const html = renderEventDetailsContent(`
    <h1>Overview</h1>
    <p>Read the <a href="/faq">FAQ</a>.</p>
    <h1>Rules</h1>
    <ul><li>Run</li><li>Walk</li></ul>
    <table><tbody><tr><td>5K</td></tr></tbody></table>
    <h3>Evidence</h3>
  `);

  assert.equal((html.match(/<h2>/g) || []).length, 2);
  assert.doesNotMatch(html, /<h1\b/);
  assert.match(html, /<a href="\/faq" rel="noopener noreferrer" target="_blank">FAQ<\/a>/);
  assert.match(html, /<ul><li>Run<\/li><li>Walk<\/li><\/ul>/);
  assert.match(html, /<table><tbody><tr><td>5K<\/td><\/tr><\/tbody><\/table>/);
  assert.match(html, /<h3>Evidence<\/h3>/);
});

test('public event visibility excludes smoke and legacy test events', () => {
  const now = new Date('2026-06-18T00:00:00.000Z');
  const query = getPublicEventVisibilityQuery(now);

  assert.deepEqual(query.isSmokeTest, { $ne: true });
  assert.equal(isPublicEventVisible({
    title: 'Public Community 5K',
    slug: 'public-community-5k',
    description: 'A public event.',
    status: 'published',
    isDeleted: false,
    isPersonalRecord: false,
    isSmokeTest: false
  }, now), true);
  assert.equal(isPublicEventVisible({
    title: 'Smoke Test Run',
    slug: 'smoke-test-run',
    description: 'Internal smoke event.',
    status: 'published',
    isDeleted: false,
    isPersonalRecord: false,
    isSmokeTest: true
  }, now), false);
  assert.equal(isPublicEventVisible({
    title: 'Submission service test event',
    slug: 'submission-service-test-event',
    description: 'Legacy public test event.',
    status: 'published',
    isDeleted: false,
    isPersonalRecord: false,
    isSmokeTest: false
  }, now), false);
  assert.equal(isPublicEventVisible({
    title: 'Shop Empty Event 1781713312677-36814',
    slug: 'shop-empty-event-1781713312677-36814',
    description: 'Placeholder event record.',
    status: 'published',
    isDeleted: false,
    isPersonalRecord: false,
    isSmokeTest: false
  }, now), false);
});

test('test event visibility requires both explicit opt-in and test mode', () => {
  assert.equal(canExposeTestEvents({ NODE_ENV: 'production', ALLOW_TEST_EVENT_VISIBILITY: '1' }), false);
  assert.equal(canExposeTestEvents({ NODE_ENV: 'test', ALLOW_TEST_EVENT_VISIBILITY: '0' }), false);
  assert.equal(canExposeTestEvents({ NODE_ENV: 'test', ALLOW_TEST_EVENT_VISIBILITY: '1' }), true);
});

test('renderEventDetailsContent still supports markdown input', () => {
  const html = renderEventDetailsContent('# Challenge Details\n\n## Rules\n\n# Evidence\n\n- Run\n- Walk');

  assert.equal((html.match(/<h2>/g) || []).length, 3);
  assert.doesNotMatch(html, /<h1\b/);
  assert.match(html, /<ul>/);
  assert.match(html, /<li>Run<\/li>/);
});

test('buildPublicEventView treats delivery-only paid setup as free base registration with optional cost', () => {
  const publicEvent = buildPublicEventView({
    title: '2026K Challenge',
    slug: '2026k-challenge',
    organiserName: 'HelloRun',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['2026K'],
    registrationOpenAt: '2026-01-01T00:00:00.000Z',
    registrationCloseAt: '2026-06-30T00:00:00.000Z',
    eventStartAt: '2026-01-01T00:00:00.000Z',
    eventEndAt: '2026-12-31T00:00:00.000Z',
    virtualCompletionMode: 'accumulated_distance',
    targetDistanceKm: 2026,
    feeMode: 'paid',
    feeAmount: null,
    finalEventFee: 100,
    suggestedEventFee: 100,
    feeCurrency: 'PHP',
    deliveryFeeEnabled: true,
    deliveryFeeAmount: 100
  }, {
    now: new Date('2026-05-13T00:00:00.000Z'),
    registrationCount: 42
  });

  assert.equal(publicEvent.pricing.label, 'Free base registration');
  assert.equal(publicEvent.pricing.amountLabel, 'Free to join');
  assert.equal(publicEvent.pricing.hasOptionalCosts, true);
  assert.equal(publicEvent.registrationState.canRegisterNow, true);
  assert.equal(publicEvent.targetDistanceLabel, '2,026 km');
  assert.equal(publicEvent.stats[0].value, '42');
});

test('buildPublicEventView surfaces packages as optional add-ons', () => {
  const publicEvent = buildPublicEventView({
    title: 'Package Event',
    slug: 'package-event',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    feeMode: 'paid',
    feeCurrency: 'PHP',
    registrationPackages: [
      {
        name: 'Shirt Package',
        includedItems: { shirt: true },
        pricingPeriods: [{ label: 'Regular', amount: 499 }]
      }
    ]
  });

  assert.equal(publicEvent.pricing.label, 'Free base registration');
  assert.equal(publicEvent.packageOptions.length, 1);
  assert.equal(publicEvent.packageOptions[0].amountLabel, 'From PHP 499');
  assert.deepEqual(publicEvent.packageOptions[0].includedItems, ['Shirt']);
});

test('buildPublicEventView shows all race distances for non-accumulated events', () => {
  const publicEvent = buildPublicEventView({
    title: 'Multi Distance Race',
    slug: 'multi-distance-race',
    eventType: 'onsite',
    eventTypesAllowed: ['onsite'],
    raceDistances: ['3K', '5K', '10K'],
    virtualCompletionMode: 'single_activity',
    feeMode: 'free'
  });

  assert.deepEqual(publicEvent.raceDistances, ['3K', '5K', '10K']);
  assert.equal(publicEvent.distanceSummaryLabel, '3K, 5K, 10K');
  assert.equal(publicEvent.stats[1].label, 'Distances');
  assert.equal(publicEvent.stats[1].value, '3K, 5K, 10K');
});

test('buildPublicEventView shows accumulated registration options without duplicating the target stat', () => {
  const publicEvent = buildPublicEventView({
    title: 'Accumulated Race',
    slug: 'accumulated-race',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['5K', '10K'],
    virtualCompletionMode: 'accumulated_distance',
    targetDistanceKm: 10,
    feeMode: 'free'
  });

  assert.equal(publicEvent.targetDistanceLabel, '10 km');
  assert.equal(publicEvent.distanceSummaryLabel, '5K, 10K');
  assert.deepEqual(publicEvent.stats[1], { label: 'Registration Options', value: '5K, 10K', helper: 'Distance labels' });
  assert.equal(publicEvent.stats.some((stat) => stat.label === 'Target'), false);
});

test('buildPublicEventView exposes category-specific goals for accumulated multi-distance events', () => {
  const publicEvent = buildPublicEventView({
    title: 'Category Quest',
    slug: 'category-quest',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['25K', '50K', '100K'],
    raceCategories: [
      { categoryId: 'c25', name: '25K Quest', distanceLabel: '25K', distanceKm: 25 },
      { categoryId: 'c50', name: '50K Quest', distanceLabel: '50K', distanceKm: 50 },
      { categoryId: 'c100', name: '100K Quest', distanceLabel: '100K', distanceKm: 100 }
    ],
    virtualCompletionMode: 'accumulated_distance',
    targetDistanceKm: 100,
    feeMode: 'free'
  });

  assert.equal(publicEvent.hasCategorySpecificGoals, true);
  assert.equal(publicEvent.completionGoalLabel, 'Selected category goal');
  assert.deepEqual(
    publicEvent.categoryGoalOptions.map((option) => [option.name, option.compactName, option.distanceKmLabel]),
    [['25K Quest', 'Quest', '25 km'], ['50K Quest', 'Quest', '50 km'], ['100K Quest', 'Quest', '100 km']]
  );
  assert.equal(publicEvent.challengeSummary, 'Choose a 25-100 km challenge and build your distance through approved activities during the official event window.');
  assert.equal(publicEvent.secondaryCtas[0].href, '/events/category-quest/leaderboard');
  assert.deepEqual(publicEvent.challengeDates.map((item) => item.label), ['Register by', 'Activity period', 'Submit by']);
});

test('buildPublicEventView preserves all mixed distance and step category goals', () => {
  const publicEvent = buildPublicEventView({
    title: 'CNS Move More Challenge 2026',
    slug: 'cns-move-more-challenge-2026',
    organiserName: 'College of Natural Sciences, Benguet State University',
    description: 'A free, 30-day virtual wellness challenge for CNS faculty and staff. Use any fitness app you like — no smartwatch required.',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    virtualCompletionMode: 'accumulated_activity',
    challengeMetrics: ['distance', 'steps'],
    primaryChallengeMetric: 'distance',
    targetDistanceKm: 50,
    targetSteps: 120000,
    eventStartAt: '2026-09-01T00:00:00+08:00',
    eventEndAt: '2026-09-30T23:59:00+08:00',
    finalSubmissionDeadlineAt: '2026-10-02T23:59:00+08:00',
    virtualWindow: {
      startAt: '2026-09-01T00:00:00+08:00',
      endAt: '2026-09-30T23:59:00+08:00'
    },
    proofTypesAllowed: ['photo', 'manual'],
    raceCategories: [
      { categoryId: '25k', name: '25-Kilometer Challenge', type: 'challenge', distanceKm: 25, targetSteps: 0 },
      { categoryId: '50k', name: '50-Kilometer Challenge', type: 'challenge', distanceKm: 50, targetSteps: 0 },
      { categoryId: 'steps', name: '120,000-Step Challenge', type: 'challenge', distanceKm: 0, targetSteps: 120000 },
      { categoryId: '25k-steps', name: '25-Kilometer and 120,000-Step Challenge', type: 'challenge', distanceKm: 25, targetSteps: 120000 },
      { categoryId: '50k-steps', name: '50-Kilometer and 120,000-Step Challenge', type: 'challenge', distanceKm: 50, targetSteps: 120000 }
    ],
    feeMode: 'free'
  }, { now: new Date('2026-08-10T00:00:00+08:00') });

  assert.equal(publicEvent.categoryGoalOptions.length, 5);
  assert.deepEqual(
    publicEvent.categoryGoalOptions.map((option) => option.goalLabel),
    ['25 km', '50 km', '120,000 steps', '25 km + 120,000 steps', '50 km + 120,000 steps']
  );
  assert.deepEqual(
    publicEvent.categoryGoalOptions.map((option) => option.goalTypeLabel),
    ['Distance goal', 'Distance goal', 'Step goal', 'Distance + steps', 'Distance + steps']
  );
  assert.equal(publicEvent.raceCategories[2].targetSteps, 120000);
  assert.equal(publicEvent.raceCategories[2].targetStepsLabel, '120,000 steps');
  assert.match(publicEvent.challengeSummary, /120,000-step goal/);
  assert.match(publicEvent.challengeSummary, /Combined goals require both targets/);
  assert.equal(publicEvent.participantEssentials.find((item) => item.key === 'steps-guide').value, '120,000 total · about 4,000 per day');
  assert.equal(publicEvent.participantEssentials.find((item) => item.key === 'cost').value, 'Free');
  assert.equal(publicEvent.participantEssentials.find((item) => item.key === 'proof').value, 'Upload a fitness-app screenshot, then enter the matching distance or steps in HelloRun.');
  assert.equal(publicEvent.participantEssentials.some((item) => item.key === 'deadline'), false);
  assert.equal(publicEvent.challengeDates.find((item) => item.key === 'activity').value, 'Sep 1–30, 2026');
});

test('buildPublicEventView uses step-specific copy for a step-only challenge', () => {
  const publicEvent = buildPublicEventView({
    title: 'Step Challenge',
    slug: 'step-challenge',
    eventType: 'virtual',
    virtualCompletionMode: 'accumulated_activity',
    challengeMetrics: ['steps'],
    primaryChallengeMetric: 'steps',
    targetSteps: 120000,
    raceCategories: [
      { categoryId: 'steps', name: '120,000-Step Challenge', type: 'challenge', distanceKm: 0, targetSteps: 120000 }
    ],
    feeMode: 'free'
  });

  assert.equal(publicEvent.categoryGoalOptions[0].goalLabel, '120,000 steps');
  assert.match(publicEvent.challengeSummary, /build your steps/i);
  assert.doesNotMatch(publicEvent.challengeSummary, /build your distance/i);
});

test('buildPublicEventView formats public event dates in the platform timezone', () => {
  const publicEvent = buildPublicEventView({
    title: '2026K Challenge',
    slug: '2026k-challenge',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['2026K'],
    eventStartAt: '2025-12-31T16:00:00.000Z',
    eventEndAt: '2026-12-31T15:59:00.000Z',
    virtualCompletionMode: 'accumulated_distance',
    targetDistanceKm: 2026,
    feeMode: 'free'
  });

  const start = publicEvent.timeline.find((item) => item.label === 'Event Starts');
  const end = publicEvent.timeline.find((item) => item.label === 'Event Ends');
  assert.equal(start.value, 'Jan 1, 2026');
  assert.equal(end.value, 'Dec 31, 2026');
});

test('buildPublicEventView preserves UTC end-of-day calendar dates', () => {
  const publicEvent = buildPublicEventView({
    title: 'June Quest',
    slug: 'june-quest',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['25K'],
    eventStartAt: '2026-06-01T00:00:00.000Z',
    eventEndAt: '2026-06-30T23:59:00.000Z',
    virtualCompletionMode: 'accumulated_distance',
    targetDistanceKm: 25,
    feeMode: 'free'
  });

  const end = publicEvent.timeline.find((item) => item.label === 'Event Ends');
  assert.equal(end.value, 'Jun 30, 2026');
});

test('buildPublicEventView only lists digital badge reward when public badges are listed', () => {
  const event = {
    title: 'Badge Event',
    slug: 'badge-event',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    digitalBadgeEnabled: true,
    digitalCertificateEnabled: true,
    leaderboardRecognitionEnabled: true
  };

  const withoutBadges = buildPublicEventView(event, { eventBadges: [] });
  assert.equal(withoutBadges.rewardItems.some((item) => item.label === 'Digital badge'), false);

  const withBadges = buildPublicEventView(event, { eventBadges: [{ name: 'Finisher' }] });
  assert.equal(withBadges.rewardItems.some((item) => item.label === 'Digital badge'), true);
});

test('buildPublicEventView uses Anywhere for virtual events without a venue', () => {
  const publicEvent = buildPublicEventView({
    title: 'Virtual Anywhere Run',
    slug: 'virtual-anywhere-run',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['5K'],
    feeMode: 'free'
  });

  assert.equal(publicEvent.showLocation, false);
  assert.equal(publicEvent.location.publicLabel, 'Anywhere');
});

test('buildPublicEventView does not describe an empty hybrid venue as Anywhere', () => {
  const publicEvent = buildPublicEventView({
    title: 'Hybrid Community Run',
    slug: 'hybrid-community-run',
    eventType: 'hybrid',
    eventTypesAllowed: ['onsite', 'virtual'],
    feeMode: 'free'
  });

  assert.equal(publicEvent.showLocation, false);
  assert.equal(publicEvent.location.publicLabel, 'Location details not listed');
});

test('running app proof is never offered while Strava may not be used as event proof', () => {
  const unconfiguredEnv = {};
  const configuredEnv = {
    STRAVA_PRIVATE_VIEWER_ENABLED: 'true',
    STRAVA_CLIENT_ID: 'client-id',
    STRAVA_CLIENT_SECRET: 'client-secret',
    STRAVA_REDIRECT_URI: 'https://example.test/integrations/strava/callback'
  };

  assert.equal(isRunningAppSyncAvailable(unconfiguredEnv), false);
  assert.equal(isRunningAppSyncAvailable(configuredEnv), false);
  assert.deepEqual(
    getEffectiveProofTypes(['running_app_sync', 'photo', 'manual'], { env: unconfiguredEnv }),
    ['photo', 'manual']
  );

  const unavailable = buildPublicEventView({
    title: 'Virtual Proof Event',
    eventType: 'virtual',
    proofTypesAllowed: ['running_app_sync', 'photo', 'manual'],
    feeMode: 'free'
  }, { runningAppSyncAvailable: false });
  assert.deepEqual(unavailable.virtualRules.proofTypes, ['Fitness-app screenshot', 'Matching activity details']);
  assert.doesNotMatch(unavailable.virtualRules.proofInstructions, /Strava|sync/i);

  const available = buildPublicEventView({
    title: 'Virtual Proof Event',
    eventType: 'virtual',
    proofTypesAllowed: ['running_app_sync', 'photo'],
    feeMode: 'free'
  }, { runningAppSyncAvailable: true });
  assert.deepEqual(available.virtualRules.proofTypes, ['Strava activity import', 'Fitness-app screenshot']);
});

test('buildPublicEventView adds recap for ended public events', () => {
  const publicEvent = buildPublicEventView({
    title: 'Past Community Run',
    slug: 'past-community-run',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['5K'],
    eventStartAt: '2026-01-01T00:00:00.000Z',
    eventEndAt: '2026-01-05T00:00:00.000Z',
    proofTypesAllowed: ['gps', 'photo'],
    feeMode: 'free'
  }, {
    now: new Date('2026-02-01T00:00:00.000Z')
  });

  assert.equal(publicEvent.isEnded, true);
  assert.match(publicEvent.recap.body, /Past Community Run/);
  assert.ok(publicEvent.recap.details.some((item) => item.includes('GPS activity')));
});

test('buildPublicEventView omits recap while an event is active', () => {
  const publicEvent = buildPublicEventView({
    title: 'Active Challenge',
    slug: 'active-challenge',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    eventStartAt: '2026-09-01T00:00:00+08:00',
    eventEndAt: '2026-09-30T23:59:00+08:00',
    feeMode: 'free'
  }, { now: new Date('2026-09-15T12:00:00+08:00') });

  assert.equal(publicEvent.recap, null);
});

test('buildPublicEventView surfaces customized signup pricing options', () => {
  const publicEvent = buildPublicEventView({
    title: 'Custom Pricing Race',
    slug: 'custom-pricing-race',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['5K'],
    feeMode: 'paid',
    pricingMode: 'customized_options',
    feeCurrency: 'PHP',
    customizedOptions: [
      { shortDescription: '5K - Medal + Shirt + Race Kit', amount: 850 },
      { shortDescription: 'Virtual 100K - Digital Badge Only', amount: 300 }
    ]
  });

  assert.equal(publicEvent.pricing.label, 'Signup options');
  assert.equal(publicEvent.pricing.amountLabel, 'PHP 300 - PHP 850');
  assert.equal(publicEvent.pricingOptions.length, 2);
  assert.deepEqual(publicEvent.pricingOptions.map((option) => option.amountLabel), ['PHP 850', 'PHP 300']);
});

test('buildPublicEventView normalizes legacy same fee pricing as signup options', () => {
  const publicEvent = buildPublicEventView({
    title: 'Legacy Same Fee Race',
    slug: 'legacy-same-fee-race',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['5K'],
    feeMode: 'paid',
    pricingMode: 'same_fee',
    feeCurrency: 'PHP',
    customizedOptions: [
      { shortDescription: '5K - Medal + Shirt + Race Kit', amount: 850 }
    ]
  });

  assert.equal(publicEvent.pricing.label, 'Signup options');
  assert.equal(publicEvent.pricing.amountLabel, 'PHP 850');
});

test('buildPublicEventView surfaces distance based pricing options', () => {
  const publicEvent = buildPublicEventView({
    title: 'Distance Pricing Race',
    slug: 'distance-pricing-race',
    eventType: 'onsite',
    eventTypesAllowed: ['onsite'],
    raceDistances: ['5K', '10K'],
    feeMode: 'paid',
    pricingMode: 'distance_based',
    feeCurrency: 'PHP',
    distancePricing: [
      { distance: '5K', amount: 500 },
      { distance: '10K', amount: 750 }
    ]
  });

  assert.equal(publicEvent.pricing.label, 'Registration pricing');
  assert.equal(publicEvent.pricing.amountLabel, 'PHP 500 - PHP 750');
  assert.deepEqual(publicEvent.pricingOptions.map((option) => `${option.label}:${option.amountLabel}`), ['5K:PHP 500', '10K:PHP 750']);
});

test('buildPublicEventView surfaces structured race category summaries and pricing labels', () => {
  const publicEvent = buildPublicEventView({
    title: 'Category Race',
    slug: 'category-race',
    eventType: 'onsite',
    eventTypesAllowed: ['onsite'],
    raceCategories: [
      {
        categoryId: 'cat-open-10k',
        name: '10K Open',
        type: 'distance',
        distanceLabel: '10K',
        distanceKm: 10,
        slots: 150,
        reserved: 42,
        cutoffTime: '2 hours',
        ageGroup: '18+',
        rewardsDescription: 'Medal for finishers'
      },
      {
        categoryId: 'cat-kids',
        name: 'Kids Dash',
        type: 'open',
        distanceLabel: '1K',
        distanceKm: 1
      }
    ],
    feeMode: 'paid',
    pricingMode: 'distance_based',
    feeCurrency: 'PHP',
    distancePricing: [
      { categoryId: 'cat-open-10k', distance: '10K', amount: 750 },
      { categoryId: 'cat-kids', distance: '1K', amount: 250 }
    ]
  });

  assert.deepEqual(publicEvent.raceDistances, ['10K', '1K']);
  assert.equal(publicEvent.raceCategories.length, 2);
  assert.equal(publicEvent.raceCategories[0].name, '10K Open');
  assert.equal(publicEvent.raceCategories[0].typeLabel, 'Distance');
  assert.equal(publicEvent.raceCategories[0].summary, '10K | 10 km | 108 of 150 spots available | 2 hours | 18+');
  assert.equal(publicEvent.raceCategories[0].remainingSlots, 108);
  assert.equal(publicEvent.raceCategories[0].isFull, false);
  assert.equal(publicEvent.raceCategories[0].rewardsDescription, 'Medal for finishers');
  assert.deepEqual(publicEvent.pricingOptions.map((option) => `${option.label}:${option.amountLabel}`), ['10K Open (10K):PHP 750', 'Kids Dash (1K):PHP 250']);
});

test('buildPublicEventView surfaces package period pricing options', () => {
  const publicEvent = buildPublicEventView({
    title: 'Package Pricing Race',
    slug: 'package-pricing-race',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['5K'],
    feeMode: 'paid',
    pricingMode: 'package_period',
    feeCurrency: 'PHP',
    registrationPackages: [
      {
        packageId: 'pkg-medal-shirt',
        name: 'Medal + Shirt',
        includedItems: { medal: true, shirt: true },
        pricingPeriods: [
          { label: 'Early Bird', code: 'early_bird', startAt: '2026-01-01T00:00:00.000Z', endAt: '2026-01-31T23:59:59.000Z', amount: 899 },
          { label: 'Regular', code: 'regular', startAt: '2026-02-01T00:00:00.000Z', endAt: '2026-02-28T23:59:59.000Z', amount: 999 }
        ]
      }
    ]
  }, { now: new Date('2026-01-15T00:00:00.000Z') });

  assert.equal(publicEvent.pricing.label, 'Registration pricing');
  assert.equal(publicEvent.pricing.amountLabel, 'PHP 899');
  assert.equal(publicEvent.pricingOptions.length, 1);
  assert.deepEqual(publicEvent.pricingOptions.map((option) => `${option.label}:${option.amountLabel}`), ['Medal + Shirt:PHP 899']);
  assert.equal(publicEvent.pricingOptions[0].pricingPeriodBadge, 'Early Bird');
});

test('period pricing never advertises a historical minimum outside an active period', () => {
  const publicEvent = buildPublicEventView({
    title: 'Package Pricing Race',
    eventType: 'virtual',
    feeMode: 'paid',
    pricingMode: 'package_period',
    feeCurrency: 'PHP',
    registrationPackages: [{
      name: 'Medal + Shirt',
      pricingPeriods: [
        { label: 'Early Bird', code: 'early_bird', startAt: '2026-01-01T00:00:00.000Z', endAt: '2026-01-31T23:59:59.000Z', amount: 899 }
      ]
    }]
  }, { now: new Date('2026-03-01T00:00:00.000Z') });

  assert.equal(publicEvent.pricingOptions.length, 0);
  assert.equal(publicEvent.pricing.amountLabel, 'Not currently available');
  assert.equal(publicEvent.pricing.availableNow, false);
  assert.equal(publicEvent.packageOptions[0].amountLabel, 'Not currently available');
});

test('category availability and waitlist use the same slots and reserved fields', () => {
  const publicEvent = buildPublicEventView({
    title: 'Capacity Race',
    eventType: 'onsite',
    waitlistEnabled: true,
    raceCategories: [
      { categoryId: '5k', name: '5K', distanceLabel: '5K', slots: 20, reserved: 20 },
      { categoryId: '10k', name: '10K', distanceLabel: '10K', slots: 50, reserved: 47 }
    ],
    feeMode: 'free'
  });

  assert.equal(publicEvent.raceCategories[0].availabilityLabel, 'Full · Waitlist available');
  assert.equal(publicEvent.raceCategories[0].isFull, true);
  assert.equal(publicEvent.raceCategories[1].availabilityLabel, '3 of 50 spots available');
  assert.deepEqual(publicEvent.waitlistCategories, [{ categoryId: '5k', label: '5K' }]);
});

test('public reward details include claiming, delivery, and special benefits', () => {
  const publicEvent = buildPublicEventView({
    title: 'Reward Race',
    eventType: 'onsite',
    physicalRewardsEnabled: true,
    physicalRewardMedalEnabled: true,
    physicalRewardsDescription: 'Every verified finisher receives the listed kit.',
    physicalRewardsClaimingNotes: 'Bring your bib to the claiming desk.',
    claimingMethod: 'both',
    deliveryFeeDescription: 'Metro Manila delivery takes five business days.',
    specialRewardBenefits: [{
      title: 'Partner discount',
      description: 'Ten percent off one purchase.',
      validUntil: '2026-12-31T00:00:00.000Z',
      appliesToPackageNames: ['Premium Kit']
    }],
    feeMode: 'free'
  });

  assert.equal(publicEvent.rewardDetails.description, 'Every verified finisher receives the listed kit.');
  assert.equal(publicEvent.rewardDetails.claimingNotes, 'Bring your bib to the claiming desk.');
  assert.equal(publicEvent.rewardDetails.claimingMethodLabel, 'Delivery or pickup');
  assert.equal(publicEvent.rewardDetails.specialBenefits[0].title, 'Partner discount');
  assert.equal(publicEvent.rewardDetails.specialBenefits[0].validUntil, 'Dec 31, 2026');
});

test('registration lifecycle distinguishes future, open, closed, ended, and cancelled states', () => {
  const base = {
    title: 'Lifecycle Event',
    status: 'published',
    eventType: 'onsite',
    feeMode: 'free',
    registrationOpenAt: '2026-06-01T00:00:00.000Z',
    registrationCloseAt: '2026-06-30T23:59:59.000Z',
    eventEndAt: '2026-07-15T23:59:59.000Z'
  };

  assert.equal(buildPublicEventView(base, { now: new Date('2026-05-01T00:00:00.000Z') }).registrationState.tone, 'upcoming');
  assert.equal(buildPublicEventView(base, { now: new Date('2026-06-15T00:00:00.000Z') }).registrationState.tone, 'open');
  assert.equal(buildPublicEventView(base, { now: new Date('2026-07-01T00:00:00.000Z') }).registrationState.label, 'Registration Closed');
  assert.equal(buildPublicEventView(base, { now: new Date('2026-08-01T00:00:00.000Z') }).registrationState.label, 'Event Ended');
  assert.equal(buildPublicEventView({ ...base, status: 'cancelled' }, { now: new Date('2026-06-15T00:00:00.000Z') }).registrationState.label, 'Event Cancelled');
});

test('buildPublicEventSeo uses event image and canonical URL', () => {
  const seo = buildPublicEventSeo({
    title: 'SEO Event',
    slug: 'seo-event',
    description: 'A focused event page description for runners.',
    bannerImageUrl: 'https://cdn.example.com/banner.webp'
  }, 'https://hellorun.online/');

  assert.equal(seo.canonicalUrl, 'https://hellorun.online/events/seo-event');
  assert.equal(seo.ogImage, 'https://cdn.example.com/banner.webp');
  assert.match(seo.description, /focused event page/);
});

test('buildPublicEventSeo prefers a social poster and resolves local artwork URLs', () => {
  const seo = buildPublicEventSeo({
    title: 'CNS Move More Challenge 2026',
    slug: 'cns-move-more-challenge-2026',
    description: 'A CNS wellness challenge.',
    bannerImageUrl: '/images/events/cns-move-more-challenge-2026/cns-move-more-hero.webp',
    posterImageUrl: '/images/events/cns-move-more-challenge-2026/cns-move-more-social.webp'
  }, 'https://hellorun.online/');

  assert.equal(
    seo.ogImage,
    'https://hellorun.online/images/events/cns-move-more-challenge-2026/cns-move-more-social.webp'
  );
  // Poster dimensions vary, so only socialImageUrl declares a size.
  assert.equal(seo.ogImageWidth, null);
  assert.equal(seo.ogImageHeight, null);
  assert.equal(seo.ogImageType, 'image/webp');
});

test('buildPublicEventSeo emits safe Event schema only for physical attendance', () => {
  const seo = buildPublicEventSeo({
    title: '</script><script>alert(1)</script> Community Run',
    slug: 'community-run',
    description: 'A safe community event.',
    eventType: 'onsite',
    eventStartAt: '2026-09-01T00:00:00+08:00',
    eventEndAt: '2026-09-01T09:00:00+08:00',
    venueName: 'City Track',
    venueAddress: '1 Run Road',
    city: 'Baguio',
    country: 'PH',
    feeMode: 'free'
  }, 'https://hellorun.online');

  assert.doesNotMatch(seo.structuredDataJson, /<\/script>/i);
  const structuredData = JSON.parse(seo.structuredDataJson);
  assert.equal(structuredData['@type'], 'Event');
  assert.equal(structuredData.eventAttendanceMode, 'https://schema.org/OfflineEventAttendanceMode');
  assert.equal(structuredData.location.name, 'City Track');
  assert.equal(structuredData.offers.price, 0);

  const virtualSeo = buildPublicEventSeo({
    title: 'Virtual Event',
    slug: 'virtual-event',
    eventType: 'virtual',
    eventStartAt: '2026-09-01T00:00:00+08:00',
    eventEndAt: '2026-09-30T00:00:00+08:00'
  }, 'https://hellorun.online');
  assert.equal(virtualSeo.structuredDataJson, '');
});

test('buildPublicEventView builds the focused landing hero, key dates, rewards, and FAQ for a free year-long challenge', () => {
  const publicEvent = buildPublicEventView({
    title: '2027k HelloRun Challenge',
    slug: '2027k-hellorun-challenge',
    organiserName: 'HelloRun',
    description: '<p>Free virtual challenge. Join from anywhere. Log every kilometre you cover.</p>',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    virtualCompletionMode: 'accumulated_distance',
    targetDistanceKm: 2027,
    acceptedRunTypes: ['run', 'walk', 'hike', 'treadmill'],
    feeMode: 'free',
    status: 'published',
    registrationOpenAt: new Date('2026-11-01T00:00:00+08:00'),
    registrationCloseAt: new Date('2027-11-30T23:59:00+08:00'),
    eventStartAt: new Date('2027-01-01T00:00:00+08:00'),
    eventEndAt: new Date('2027-12-31T23:59:00+08:00'),
    finalSubmissionDeadlineAt: new Date('2028-01-14T23:59:00+08:00'),
    digitalCertificateEnabled: true,
    digitalBadgeEnabled: true,
    physicalRewardsEnabled: true,
    physicalRewardMedalEnabled: true,
    physicalRewardShirtEnabled: true,
    claimingMethod: 'delivery',
    deliveryFeeEnabled: true,
    deliveryFeeAmount: 0,
    requiresPhilippineDeliveryAddress: true,
    registrationPackages: [
      {
        name: 'Finisher Shirt + Medal Bundle',
        includedItems: { shirt: true, medal: true },
        pricingPeriods: [{ code: 'regular', label: 'Regular', amount: 1099 }]
      }
    ]
  }, { now: new Date('2026-11-22T00:00:00+08:00'), eventBadges: [{ name: '2027k Finisher' }] });

  assert.equal(publicEvent.heroSubtitle, 'Cover 2,027 km in 2027');
  assert.equal(publicEvent.heroTagline, 'Free virtual challenge.');
  assert.equal(publicEvent.primaryCta.label, 'Register for free');
  assert.deepEqual(
    publicEvent.keyDates.map((item) => [item.label, item.value]),
    [
      ['Registration closes', 'Nov 30, 2027'],
      ['Activity period', 'Jan 1–Dec 31, 2027'],
      ['Submit proof by', 'Jan 14, 2028']
    ]
  );
  assert.equal(publicEvent.digitalRewardsLabel, 'Free digital certificate and badge for verified finishers');
  assert.equal(publicEvent.rewardLogistics.applies, true);
  assert.deepEqual(publicEvent.rewardLogistics.notes, ['Free delivery', 'Delivery within the Philippines only']);
  assert.deepEqual(publicEvent.packageOptions[0].includedItems, ['Medal', 'Shirt']);
  assert.deepEqual(publicEvent.faqItems.map((item) => item.question), [
    'Can I join from outside the Philippines?',
    'Which activities count?',
    'How do I get the Finisher Shirt + Medal Bundle?',
    'When is the last day to submit proof?'
  ]);
  assert.match(publicEvent.faqItems[0].answer, /Physical rewards are delivered to Philippine addresses only/);
  assert.match(publicEvent.faqItems[1].answer, /treadmill/);
  assert.match(publicEvent.faqItems[2].answer, /^Choose your package when you register\. Rewards are claimed by delivery\./);
});

test('buildPublicEventView keeps the hero honest for paid onsite events', () => {
  const publicEvent = buildPublicEventView({
    title: 'Baguio Fun Run',
    slug: 'baguio-fun-run',
    shortTitle: '',
    description: 'A 5K and 10K morning race around Burnham Park. Gun start at 5:30 AM.',
    eventType: 'onsite',
    feeMode: 'paid',
    feeAmount: 650,
    status: 'published',
    registrationOpenAt: new Date('2026-11-01T00:00:00+08:00'),
    registrationCloseAt: new Date('2026-12-01T00:00:00+08:00'),
    eventStartAt: new Date('2026-12-06T05:30:00+08:00'),
    eventEndAt: new Date('2026-12-06T10:00:00+08:00')
  }, { now: new Date('2026-11-22T00:00:00+08:00') });

  assert.equal(publicEvent.heroSubtitle, '');
  assert.equal(publicEvent.heroTagline, 'A 5K and 10K morning race around Burnham Park.');
  assert.equal(publicEvent.primaryCta.label, 'Register Now');
  assert.equal(publicEvent.rewardLogistics.applies, false);
  assert.deepEqual(publicEvent.faqItems, []);
  assert.deepEqual(
    publicEvent.keyDates.map((item) => [item.label, item.value]),
    [['Registration closes', 'Dec 1, 2026'], ['Race day', 'Dec 6, 2026'], ['Venue', 'Location details not listed']]
  );
});

test('buildPublicEventView prefers an organiser short title and clips long taglines', () => {
  const publicEvent = buildPublicEventView({
    title: 'Mountain Province Trail Series',
    shortTitle: 'Three trails, one season',
    description: `${'Explore the ridges and rice terraces of the Cordillera on foot with your running community '.repeat(3)}every weekend.`,
    eventType: 'virtual',
    feeMode: 'free'
  });

  assert.equal(publicEvent.heroSubtitle, 'Three trails, one season');
  assert.ok(publicEvent.heroTagline.length <= 140);
  assert.match(publicEvent.heroTagline, /…$/);
});
