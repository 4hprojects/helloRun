const { keepPackageShippingSettings } = require('../utils/package-shipping');
const Event = require('../models/Event');
const { getCountries, isValidCountryCode, normalizeCountryCode } = require('../utils/country');
const { DEFAULT_WAIVER_TEMPLATE, normalizeWaiverTemplate } = require('../utils/waiver');
const { sanitizeHtml, htmlToPlainText } = require('../utils/sanitize');
const { renderEventDetailsContent } = require('../utils/event-public-view');
const {
  isAccumulatedChallenge,
  isStepCompetitionsEnabled,
  normalizeChallengeMetrics,
  normalizePrimaryChallengeMetric,
  normalizeTargetSteps
} = require('../utils/challenge-metrics');
const { parseQuestionsFromBody, parseQuestions } = require('./custom-questions.service');
const { normalizeSubmissionReviewMode } = require('../utils/submission-review-mode');
const { parseBusinessDateTime, formatDateTimeInput } = require('../utils/timezone');

const countries = getCountries();
const RACE_DISTANCE_PRESETS = new Set(['3K', '5K', '10K', '21K', '42K']);
const MAX_GALLERY_IMAGES = 12;
const VIRTUAL_COMPLETION_MODES = new Set(['single_activity', 'accumulated_activity', 'accumulated_distance']);
const ACCEPTED_RUN_TYPES = new Set(['run', 'walk', 'hike', 'trail_run', 'treadmill']);
const RECOGNITION_MODES = new Set(['completion_only', 'completion_with_optional_ranking']);
const LEADERBOARD_MODES = new Set(['finishers', 'top_metric', 'finishers_and_top_metric', 'top_distance', 'finishers_and_top_distance']);
const LEADERBOARD_SETTING_TYPES = new Set(['race_result', 'accumulated_challenge']);
const LEADERBOARD_RANKING_BASES = new Set(['fastest_time', 'highest_verified_distance', 'highest_verified_steps']);
const LEADERBOARD_VISIBILITIES = new Set(['public', 'registered_only', 'private_until_published']);
const LEADERBOARD_NAME_DISPLAY_MODES = new Set(['full_name', 'first_name_last_initial', 'display_name', 'anonymous_runner_id']);
const LEADERBOARD_VISIBLE_COLUMNS = new Set(['rank', 'runner', 'category', 'department', 'distance', 'elevation', 'activities', 'steps', 'time', 'pace', 'status']);
const DEFAULT_LEADERBOARD_VISIBLE_COLUMNS = ['rank', 'runner', 'category', 'distance', 'time', 'pace', 'status'];
const FEE_MODES = new Set(['free', 'paid']);
const PRICING_MODES = new Set([
  'free',
  'distance_based',
  'customized_options',
  'distance_based_period',
  'customized_options_period',
  'package_period'
]);
const LEGACY_PRICING_MODE_MAP = Object.freeze({
  same_fee: 'customized_options',
  per_distance: 'distance_based',
  per_distance_period: 'distance_based_period'
});
const V1_PRICING_MODES = PRICING_MODES;
const CLAIMING_METHODS = new Set(['delivery', 'pickup', 'both']);
const PRICING_PERIOD_CODES = new Set(['early_bird', 'regular', 'late', 'custom']);
const RACE_CATEGORY_TYPES = new Set(['distance', 'challenge', 'open', 'other']);
const WAIVER_SANITIZE_OPTIONS = Object.freeze({
  allowedTags: ['div', 'p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'a'],
  allowedAttributes: {
    a: ['href', 'rel', 'target'],
    div: ['class']
  }
});

function normalizeToArray(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null || value === '') return [];
  return [value];
}

function normalizeRaceDistanceLabel(value) {
  const raw = String(value || '').trim().toUpperCase();
  if (!raw) return '';
  const compact = raw.replace(/\s+/g, '');
  const numericOnly = compact.match(/^(\d+(?:\.\d+)?)$/);
  if (numericOnly) return `${numericOnly[1]}K`;
  const kmValue = compact.match(/^(\d+(?:\.\d+)?)(KM|K)$/);
  if (kmValue) return `${kmValue[1]}K`;
  return compact;
}

function normalizeRaceCategoryLabel(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const compact = raw.toUpperCase().replace(/\s+/g, '');
  const numericOnly = compact.match(/^(\d+(?:\.\d+)?)$/);
  if (numericOnly) return `${numericOnly[1]}K`;
  const kmValue = compact.match(/^(\d+(?:\.\d+)?)(KM|K)$/);
  if (kmValue) return `${kmValue[1]}K`;
  return raw.toUpperCase().replace(/\s+/g, ' ');
}

function normalizeRaceDistances(body = {}) {
  const presetValues = normalizeToArray(body.raceDistancePresets)
    .map(normalizeRaceDistanceLabel)
    .filter((item) => RACE_DISTANCE_PRESETS.has(item));
  const customValues = String(body.raceDistanceCustom || '')
    .split(',')
    .map(normalizeRaceDistanceLabel)
    .filter(Boolean);
  return Array.from(new Set([...presetValues, ...customValues])).slice(0, MAX_GALLERY_IMAGES);
}

function buildRaceCategoryId(index, label) {
  const slug = String(label || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `cat-${index + 1}${slug ? `-${slug}` : ''}`;
}

function getUniqueRaceCategoryId(preferredId, index, label, usedIds) {
  const normalizedPreferred = String(preferredId || '').trim().slice(0, 80);
  if (normalizedPreferred && !usedIds.has(normalizedPreferred)) {
    usedIds.add(normalizedPreferred);
    return normalizedPreferred;
  }

  const baseId = buildRaceCategoryId(index, label);
  let candidate = baseId;
  let suffix = 2;
  while (usedIds.has(candidate)) {
    candidate = `${baseId}-${suffix}`;
    suffix += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

function buildRegistrationPackageId(index, label) {
  const slug = String(label || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `pkg-${index + 1}${slug ? `-${slug}` : ''}`;
}

function getRaceCategoryDisplayLabel(category = {}) {
  return String(category.distanceLabel || category.name || '').trim();
}

function normalizeRaceCategories(body = {}, fallbackDistances = []) {
  const ids = normalizeToArray(body.raceCategoryId);
  const names = normalizeToArray(body.raceCategoryName);
  const types = normalizeToArray(body.raceCategoryType);
  const distanceLabels = normalizeToArray(body.raceCategoryDistanceLabel);
  const distanceKmValues = normalizeToArray(body.raceCategoryDistanceKm);
  const slotsValues = normalizeToArray(body.raceCategorySlots);
  const cutoffTimes = normalizeToArray(body.raceCategoryCutoffTime);
  const ageGroups = normalizeToArray(body.raceCategoryAgeGroup);
  const rewardsDescriptions = normalizeToArray(body.raceCategoryRewardsDescription);
  const max = Math.max(
    ids.length,
    names.length,
    types.length,
    distanceLabels.length,
    distanceKmValues.length,
    slotsValues.length,
    cutoffTimes.length,
    ageGroups.length,
    rewardsDescriptions.length
  );
  const categories = [];
  const usedCategoryIds = new Set();

  for (let index = 0; index < max; index += 1) {
    const rawName = String(names[index] || '').trim().slice(0, 100);
    const normalizedDistanceLabel = normalizeRaceCategoryLabel(distanceLabels[index] || rawName);
    const type = normalizeModeValue(types[index], RACE_CATEGORY_TYPES, 'distance');
    const distanceKm = parseOptionalNonNegativeNumber(distanceKmValues[index]);
    const slots = parseOptionalNonNegativeNumber(slotsValues[index]);
    const cutoffTime = String(cutoffTimes[index] || '').trim().slice(0, 80);
    const ageGroup = String(ageGroups[index] || '').trim().slice(0, 80);
    const rewardsDescription = String(rewardsDescriptions[index] || '').trim().slice(0, 500);
    const displayLabel = normalizedDistanceLabel || rawName;
    const hasAnyValue = Boolean(displayLabel || rawName || distanceKm !== null || slots !== null || cutoffTime || ageGroup || rewardsDescription);
    if (!hasAnyValue) continue;

    categories.push({
      categoryId: getUniqueRaceCategoryId(ids[index], categories.length, displayLabel || rawName, usedCategoryIds),
      name: rawName || displayLabel,
      type,
      distanceLabel: displayLabel,
      distanceKm,
      slots,
      cutoffTime,
      ageGroup,
      rewardsDescription
    });
  }

  if (categories.length) return categories.slice(0, 30);

  return (fallbackDistances || []).map((distance, index) => ({
    categoryId: buildRaceCategoryId(index, distance),
    name: distance,
    type: 'distance',
    distanceLabel: distance,
    distanceKm: parseRaceDistanceKm(distance),
    slots: null,
    cutoffTime: '',
    ageGroup: '',
    rewardsDescription: ''
  })).slice(0, 30);
}

function getRaceDistancesFromCategories(categories = []) {
  return Array.from(new Set(
    (categories || [])
      .map(getRaceCategoryDisplayLabel)
      .map(normalizeRaceCategoryLabel)
      .filter(Boolean)
  )).slice(0, MAX_GALLERY_IMAGES);
}

function normalizeGalleryImageUrls(value) {
  return String(value || '')
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, MAX_GALLERY_IMAGES);
}

function normalizeProofTypes(value) {
  const allowed = new Set(['running_app_sync', 'photo', 'manual']);
  const aliases = {
    gps: 'running_app_sync',
    strava: 'running_app_sync',
    strava_sync: 'running_app_sync',
    activity_import: 'running_app_sync',
    running_app: 'running_app_sync'
  };
  return Array.from(new Set(normalizeToArray(value)
    .map((item) => String(item || '').trim())
    .map((item) => aliases[item] || item)
    .filter((item) => allowed.has(item))));
}

function normalizeModeValue(value, allowedValues, fallback) {
  const normalized = String(value || '').trim();
  return allowedValues.has(normalized) ? normalized : fallback;
}

function normalizeVirtualCompletionMode(value) {
  const normalized = normalizeModeValue(value, VIRTUAL_COMPLETION_MODES, 'accumulated_activity');
  return normalized === 'accumulated_distance' ? 'accumulated_activity' : normalized;
}

function normalizeRunTypes(value) {
  return normalizeToArray(value)
    .map((item) => String(item || '').trim())
    .filter((item) => ACCEPTED_RUN_TYPES.has(item));
}

function parseOptionalPositiveNumber(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseOptionalNonNegativeNumber(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseOptionalNonNegativeInteger(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * How many hours a waitlist offer stands.
 *
 * Clamped rather than rejected: this sits beside a checkbox on a long form, and a typo
 * should not fail the whole save. The bounds match the schema — an offer holds a real slot,
 * so it can be neither instant nor indefinite.
 */
function parseWaitlistOfferHours(value) {
  const parsed = Number.parseInt(String(value ?? '').trim(), 10);
  if (!Number.isInteger(parsed)) return 48;
  return Math.min(336, Math.max(1, parsed));
}

// The sizes the form offers. A fixed list keeps the setting a few number inputs rather
// than a dynamic row editor; nothing stops a custom size existing in the data.
const KIT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];

/**
 * Read per-size stock off the form.
 *
 * Blank means the size is not offered at all. Zero is different and deliberate: the size
 * is offered but sold out, which is what a participant needs to see rather than a size
 * that silently vanishes from the list.
 */
function parseKitInventoryFields(body = {}) {
  const rows = [];
  for (const size of KIT_SIZES) {
    const raw = String(body[`kitStock${size}`] ?? '').trim();
    if (!raw) continue;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isInteger(parsed) || parsed < 0) continue;
    rows.push({ size, stock: parsed });
  }
  return rows;
}

/**
 * Merge submitted stock with what has already been handed over.
 *
 * `released` is never on the form and must survive a save — overwriting it would reset
 * every count at the kit table the moment an organiser edited anything else on the event.
 */
function mergeKitInventory(submitted, existing = []) {
  const releasedBySize = new Map(
    (existing || []).map((entry) => [
      String(entry.size || '').toUpperCase(),
      Number(entry.released) || 0
    ])
  );

  return (submitted || []).map((entry) => {
    const size = String(entry.size || '').toUpperCase();
    const released = releasedBySize.get(size) || 0;
    return released > 0 ? { size, stock: entry.stock, released } : { size, stock: entry.stock };
  });
}

/**
 * Merge submitted categories with the counters that are not on the form.
 *
 * `reserved` has exactly the property `released` has in mergeKitInventory above: it is
 * maintained by the atomic claim, never appears on the event form, and a plain overwrite
 * would reset it. That reset is silent and total — editing an unrelated field like the
 * submission deadline would hand a full category its capacity back.
 *
 * `targetSteps` is carried the same way, and used to be merged separately.
 */
function mergeRaceCategories(submitted, existing = []) {
  const previousByCategoryId = new Map(
    (Array.isArray(existing) ? existing : []).map((category) => [
      String(category?.categoryId || '').trim(),
      category
    ])
  );

  return (submitted || []).map((category) => {
    const previous = previousByCategoryId.get(String(category?.categoryId || '').trim());
    const merged = {
      ...category,
      targetSteps: Number.isFinite(category.targetSteps)
        ? category.targetSteps
        : (previous ? previous.targetSteps : null)
    };

    // Absent stays absent: `reserved` has no schema default on purpose, so that a category
    // never claimed against reads as "never tracked" rather than as zero.
    const reserved = Number(previous?.reserved);
    if (Number.isFinite(reserved) && reserved > 0) merged.reserved = reserved;
    return merged;
  });
}

const FINISHER_MERCHANDISE_ORDERING_STATES = new Set(['preview', 'open']);

function normalizeFinisherMerchandiseInput(body = {}) {
  if (!hasOwnValue(body, 'finisherMerchandiseSubmitted')) return null;
  const orderingState = String(body.finisherMerchandiseOrderingState || '').trim();
  return {
    enabled: normalizeBoolean(body.finisherMerchandiseEnabled),
    name: String(body.finisherMerchandiseName || '').trim().slice(0, 100),
    priceAmount: parseOptionalNonNegativeNumber(body.finisherMerchandisePriceAmount),
    currency: '',
    description: String(body.finisherMerchandiseDescription || '').trim().slice(0, 500),
    shippingNote: String(body.finisherMerchandiseShippingNote || '').trim().slice(0, 200),
    orderingState: FINISHER_MERCHANDISE_ORDERING_STATES.has(orderingState) ? orderingState : 'preview',
    previewNote: String(body.finisherMerchandisePreviewNote || '').trim().slice(0, 500),
    openNote: String(body.finisherMerchandiseOpenNote || '').trim().slice(0, 500)
  };
}

function getFinisherMerchandiseFormData(merchandise = {}) {
  const value = merchandise || {};
  return {
    enabled: value.enabled === true,
    name: value.name || '',
    priceAmount: Number.isFinite(Number(value.priceAmount)) && value.priceAmount !== null ? Number(value.priceAmount) : null,
    currency: value.currency || 'PHP',
    description: value.description || '',
    shippingNote: value.shippingNote || '',
    orderingState: FINISHER_MERCHANDISE_ORDERING_STATES.has(value.orderingState) ? value.orderingState : 'preview',
    previewNote: value.previewNote || '',
    openNote: value.openNote || '',
    imageCount: Array.isArray(value.imageItems) ? value.imageItems.length : 0,
    previewItemCount: Array.isArray(value.previewItems) ? value.previewItems.length : 0
  };
}

// Updates the editable text fields only. Product photos, included items, preview items and
// the shop product link are set by the event's setup tooling and are preserved here.
function applyFinisherMerchandise(event, input) {
  const current = event.finisherMerchandise || {};
  event.finisherMerchandise = {
    enabled: Boolean(input.enabled),
    name: input.name,
    priceAmount: input.priceAmount,
    currency: input.currency || current.currency || 'PHP',
    description: input.description,
    includedItems: Array.isArray(current.includedItems) ? [...current.includedItems] : [],
    shippingNote: input.shippingNote,
    imageItems: Array.isArray(current.imageItems)
      ? current.imageItems.map((item) => ({ url: item.url, key: item.key || '', alt: item.alt || '' }))
      : [],
    previewItems: Array.from(current.previewItems || [], ({ name, priceAmount, description, shippingNote }) => (
      { name, priceAmount, description, shippingNote }
    )),
    orderingState: input.orderingState,
    previewNote: input.previewNote,
    openNote: input.openNote,
    productId: current.productId || ''
  };
}

function hasOwnValue(body, key) {
  return Object.prototype.hasOwnProperty.call(body || {}, key);
}

function normalizeBoolean(value) {
  if (Array.isArray(value)) return normalizeBoolean(value[value.length - 1]);
  return value === true || value === 'true' || value === '1' || value === 'on';
}

function normalizeLeaderboardVisibleColumns(value) {
  const columns = normalizeToArray(value)
    .map((item) => String(item || '').trim())
    .filter((item) => LEADERBOARD_VISIBLE_COLUMNS.has(item));
  return columns.length ? Array.from(new Set(columns)) : DEFAULT_LEADERBOARD_VISIBLE_COLUMNS.slice();
}

function getDefaultLeaderboardType(virtualCompletionMode) {
  return isAccumulatedChallenge(virtualCompletionMode) ? 'accumulated_challenge' : 'race_result';
}

function getDefaultLeaderboardRankingBasis(type, primaryMetric = 'distance') {
  if (type !== 'accumulated_challenge') return 'fastest_time';
  return primaryMetric === 'steps' ? 'highest_verified_steps' : 'highest_verified_distance';
}

function normalizeLeaderboardSettings(body = {}, context = {}) {
  const typeFallback = getDefaultLeaderboardType(context.virtualCompletionMode);
  const type = normalizeModeValue(body.leaderboardSettingsType || body.leaderboardType || body.type, LEADERBOARD_SETTING_TYPES, typeFallback);
  const rankingBasis = normalizeModeValue(
    body.leaderboardSettingsRankingBasis || body.leaderboardRankingBasis || body.rankingBasis,
    LEADERBOARD_RANKING_BASES,
    getDefaultLeaderboardRankingBasis(type, context.primaryChallengeMetric)
  );
  const hasSettingsEnabledValue = hasOwnValue(body, 'leaderboardSettingsEnabled') || hasOwnValue(body, 'enabled');
  const hasEnabledValue = hasSettingsEnabledValue || hasOwnValue(body, 'leaderboardRecognitionEnabled');
  const enabledValue = hasSettingsEnabledValue
    ? (body.leaderboardSettingsEnabled ?? body.enabled)
    : body.leaderboardRecognitionEnabled;
  return {
    enabled: hasEnabledValue
      ? normalizeBoolean(enabledValue)
      : context.leaderboardRecognitionEnabled !== false,
    type,
    rankingBasis: type === 'accumulated_challenge'
      ? getDefaultLeaderboardRankingBasis(type, context.primaryChallengeMetric)
      : rankingBasis,
    visibility: normalizeModeValue(
      body.leaderboardSettingsVisibility || body.leaderboardVisibility || body.visibility,
      LEADERBOARD_VISIBILITIES,
      'public'
    ),
    showPending: normalizeBoolean(body.leaderboardSettingsShowPending || body.leaderboardShowPending || body.showPending),
    showHighestStepsCard: type === 'accumulated_challenge' && normalizeBoolean(
      body.leaderboardSettingsShowHighestStepsCard || body.showHighestStepsCard
    ),
    showHighestElevationCard: type === 'accumulated_challenge' && normalizeBoolean(
      body.leaderboardSettingsShowHighestElevationCard || body.showHighestElevationCard
    ),
    showMostConsistentCard: type === 'accumulated_challenge' && normalizeBoolean(
      body.leaderboardSettingsShowMostConsistentCard || body.showMostConsistentCard
    ),
    publicRankCutoff: Math.min(1000, parseOptionalNonNegativeInteger(
      body.leaderboardSettingsPublicRankCutoff ?? body.publicRankCutoff
    ) || 0),
    hideFlagged: hasOwnValue(body, 'leaderboardSettingsHideFlagged') || hasOwnValue(body, 'leaderboardHideFlagged') || hasOwnValue(body, 'hideFlagged')
      ? normalizeBoolean(body.leaderboardSettingsHideFlagged || body.leaderboardHideFlagged || body.hideFlagged)
      : true,
    nameDisplayMode: normalizeModeValue(
      body.leaderboardSettingsNameDisplayMode || body.leaderboardNameDisplayMode || body.nameDisplayMode,
      LEADERBOARD_NAME_DISPLAY_MODES,
      'first_name_last_initial'
    ),
    visibleColumns: normalizeLeaderboardVisibleColumns(body.leaderboardSettingsVisibleColumns || body.leaderboardVisibleColumns || body.visibleColumns)
  };
}

function normalizeLeaderboardSettingsFromEvent(event = {}) {
  const existing = event.leaderboardSettings || {};
  const type = normalizeModeValue(existing.type, LEADERBOARD_SETTING_TYPES, getDefaultLeaderboardType(event.virtualCompletionMode));
  const primaryMetric = normalizePrimaryChallengeMetric(event.primaryChallengeMetric, event.challengeMetrics);
  return {
    enabled: typeof existing.enabled === 'boolean' ? existing.enabled : event.leaderboardRecognitionEnabled !== false,
    type,
    rankingBasis: type === 'accumulated_challenge'
      ? getDefaultLeaderboardRankingBasis(type, primaryMetric)
      : normalizeModeValue(existing.rankingBasis, LEADERBOARD_RANKING_BASES, 'fastest_time'),
    visibility: normalizeModeValue(existing.visibility, LEADERBOARD_VISIBILITIES, 'public'),
    showPending: Boolean(existing.showPending),
    showHighestStepsCard: type === 'accumulated_challenge' && Boolean(existing.showHighestStepsCard),
    showHighestElevationCard: type === 'accumulated_challenge' && Boolean(existing.showHighestElevationCard),
    showMostConsistentCard: type === 'accumulated_challenge' && Boolean(existing.showMostConsistentCard),
    publicRankCutoff: Math.min(1000, parseOptionalNonNegativeInteger(existing.publicRankCutoff) || 0),
    hideFlagged: typeof existing.hideFlagged === 'boolean' ? existing.hideFlagged : true,
    nameDisplayMode: normalizeModeValue(existing.nameDisplayMode, LEADERBOARD_NAME_DISPLAY_MODES, 'first_name_last_initial'),
    visibleColumns: normalizeLeaderboardVisibleColumns(existing.visibleColumns)
  };
}

function normalizeCurrency(value) {
  const normalized = String(value || 'PHP').trim().toUpperCase().replace(/[^A-Z]/g, '');
  return normalized.slice(0, 3) || 'PHP';
}

function normalizePricingMode(value, feeMode = 'free') {
  const fallback = feeMode === 'paid' ? 'distance_based' : 'free';
  const raw = String(value || '').trim();
  const migrated = LEGACY_PRICING_MODE_MAP[raw] || raw;
  const normalized = normalizeModeValue(migrated, PRICING_MODES, fallback);
  return V1_PRICING_MODES.has(normalized) ? normalized : fallback;
}

function normalizeClaimingMethod(value) {
  return normalizeModeValue(value, CLAIMING_METHODS, 'delivery');
}

function splitNames(value) {
  return String(value || '')
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function normalizeOtherItems(namesValue, amountsValue) {
  const names = normalizeToArray(namesValue);
  const amounts = normalizeToArray(amountsValue);
  const items = [];
  const max = Math.max(names.length, amounts.length);
  for (let index = 0; index < max; index += 1) {
    const name = String(names[index] || '').trim().slice(0, 80);
    const amount = parseOptionalNonNegativeNumber(amounts[index]);
    if (!name && amount === null) continue;
    items.push({ name, amount });
  }
  return items.slice(0, 20);
}

function normalizePackagePricingPeriod({ label, code, startAt, endAt, amount }) {
  const normalizedLabel = String(label || '').trim().slice(0, 60);
  const normalizedCode = normalizeModeValue(code, PRICING_PERIOD_CODES, 'custom');
  const normalizedStartAt = String(startAt || '').trim();
  const normalizedEndAt = String(endAt || '').trim();
  const normalizedAmount = parseOptionalNonNegativeNumber(amount);
  const hasAnyValue = Boolean(normalizedStartAt || normalizedEndAt || normalizedAmount !== null);
  if (!hasAnyValue) return null;
  return {
    label: normalizedLabel,
    code: normalizedCode,
    startAt: normalizedStartAt,
    endAt: normalizedEndAt,
    amount: normalizedAmount
  };
}

function normalizeEventPricingPeriod({ label, code, startAt, endAt }) {
  const normalizedLabel = String(label || '').trim().slice(0, 60);
  const normalizedCode = normalizeModeValue(code, PRICING_PERIOD_CODES, 'custom');
  const normalizedStartAt = String(startAt || '').trim();
  const normalizedEndAt = String(endAt || '').trim();
  const hasAnyValue = Boolean(normalizedStartAt || normalizedEndAt);
  if (!hasAnyValue) return null;
  return {
    label: normalizedLabel,
    code: normalizedCode,
    startAt: normalizedStartAt,
    endAt: normalizedEndAt
  };
}

function normalizeEventPricingPeriods(body = {}) {
  return [
    normalizeEventPricingPeriod({
      label: 'Early Bird',
      code: 'early_bird',
      startAt: body.pricingPeriodEarlyBirdStartAt,
      endAt: body.pricingPeriodEarlyBirdEndAt
    }),
    normalizeEventPricingPeriod({
      label: 'Regular',
      code: 'regular',
      startAt: body.pricingPeriodRegularStartAt,
      endAt: body.pricingPeriodRegularEndAt
    }),
    normalizeEventPricingPeriod({
      label: 'Late Registration',
      code: 'late',
      startAt: body.pricingPeriodLateStartAt,
      endAt: body.pricingPeriodLateEndAt
    })
  ].filter(Boolean);
}

function normalizeRegistrationPackages(body = {}) {
  const ids = normalizeToArray(body.registrationPackageId);
  const names = normalizeToArray(body.registrationPackageName);
  const notes = normalizeToArray(body.registrationPackageNotes);
  const otherItemNames = normalizeToArray(body.registrationPackageOtherItemNames);
  const imageUrls = normalizeToArray(body.registrationPackageImageUrl);
  const earlyStartAt = normalizeToArray(body.registrationPackageEarlyBirdStartAt);
  const earlyEndAt = normalizeToArray(body.registrationPackageEarlyBirdEndAt);
  const earlyAmount = normalizeToArray(body.registrationPackageEarlyBirdAmount);
  const regularStartAt = normalizeToArray(body.registrationPackageRegularStartAt);
  const regularEndAt = normalizeToArray(body.registrationPackageRegularEndAt);
  const regularAmount = normalizeToArray(body.registrationPackageRegularAmount);
  const lateStartAt = normalizeToArray(body.registrationPackageLateStartAt);
  const lateEndAt = normalizeToArray(body.registrationPackageLateEndAt);
  const lateAmount = normalizeToArray(body.registrationPackageLateAmount);
  const packageCount = Math.max(
    names.length,
    notes.length,
    otherItemNames.length,
    imageUrls.length,
    earlyStartAt.length,
    earlyEndAt.length,
    earlyAmount.length,
    regularStartAt.length,
    regularEndAt.length,
    regularAmount.length,
    lateStartAt.length,
    lateEndAt.length,
    lateAmount.length
  );

  const packages = [];
  for (let index = 0; index < packageCount; index += 1) {
    const name = String(names[index] || '').trim().slice(0, 100);
    const pricingPeriods = [
      normalizePackagePricingPeriod({
        label: 'Early Bird',
        code: 'early_bird',
        startAt: earlyStartAt[index],
        endAt: earlyEndAt[index],
        amount: earlyAmount[index]
      }),
      normalizePackagePricingPeriod({
        label: 'Regular',
        code: 'regular',
        startAt: regularStartAt[index],
        endAt: regularEndAt[index],
        amount: regularAmount[index]
      }),
      normalizePackagePricingPeriod({
        label: 'Late Registration',
        code: 'late',
        startAt: lateStartAt[index],
        endAt: lateEndAt[index],
        amount: lateAmount[index]
      })
    ].filter(Boolean);
    const includedItems = {
      medal: normalizeBoolean(body[`registrationPackageMedal_${index}`]),
      shirt: normalizeBoolean(body[`registrationPackageShirt_${index}`]),
      towel: normalizeBoolean(body[`registrationPackageTowel_${index}`]),
      patch: normalizeBoolean(body[`registrationPackagePatch_${index}`]),
      finisherKit: normalizeBoolean(body[`registrationPackageFinisherKit_${index}`]),
      otherItemNames: splitNames(otherItemNames[index])
    };
    const hasIncludedItem = Object.entries(includedItems).some(([key, value]) => (
      key === 'otherItemNames' ? value.length > 0 : Boolean(value)
    ));
    const note = String(notes[index] || '').trim().slice(0, 500);
    const removeImage = normalizeBoolean(body[`registrationPackageRemoveImage_${index}`]);
    const imageUrl = removeImage ? '' : String(imageUrls[index] || '').trim().slice(0, 1000);
    if (!name && !pricingPeriods.length && !hasIncludedItem && !note) continue;
    const packageItem = {
      packageId: String(ids[index] || '').trim().slice(0, 80) || buildRegistrationPackageId(packages.length, name),
      name,
      includedItems,
      pricingPeriods,
      notes: note,
      imageUrl
    };
    // Rows can be skipped above, so remember which builder card this package came from.
    // Upload routes use it to match `registrationPackageImageFile_<formIndex>` to the
    // right package. Non-enumerable so it never reaches Mongo or re-rendered form data.
    Object.defineProperty(packageItem, 'formIndex', { value: index, enumerable: false });
    packages.push(packageItem);
  }
  return packages.slice(0, 10);
}

function normalizeDistancePricing(body = {}) {
  const categoryIds = normalizeToArray(body.distancePricingCategoryId);
  const labels = normalizeToArray(body.distancePricingLabel);
  const amounts = normalizeToArray(body.distancePricingAmount);
  const earlyBird = normalizeToArray(body.distancePricingEarlyBirdAmount);
  const regular = normalizeToArray(body.distancePricingRegularAmount);
  const late = normalizeToArray(body.distancePricingLateAmount);
  const items = [];
  const max = Math.max(labels.length, amounts.length, earlyBird.length, regular.length, late.length);
  for (let index = 0; index < max; index += 1) {
    const distance = normalizeRaceCategoryLabel(labels[index]);
    if (!distance) continue;
    items.push({
      categoryId: String(categoryIds[index] || '').trim().slice(0, 80),
      distance,
      amount: parseOptionalNonNegativeNumber(amounts[index]),
      earlyBirdAmount: parseOptionalNonNegativeNumber(earlyBird[index]),
      regularAmount: parseOptionalNonNegativeNumber(regular[index]),
      lateAmount: parseOptionalNonNegativeNumber(late[index])
    });
  }
  return items.slice(0, 30);
}

function normalizeCustomizedOptions(body = {}) {
  const descriptions = normalizeToArray(
    body.customizedOptionShortDescription ||
    body.customizedOptionDescription ||
    body.customPricingShortDescription ||
    body.customPricingDescription
  );
  const amounts = normalizeToArray(body.customizedOptionAmount || body.customPricingAmount);
  const max = Math.max(descriptions.length, amounts.length);
  const items = [];

  for (let index = 0; index < max; index += 1) {
    const shortDescription = String(descriptions[index] || '').trim().slice(0, 160);
    const amount = parseOptionalNonNegativeNumber(amounts[index]);
    if (!shortDescription && amount === null) continue;
    items.push({ shortDescription, amount });
  }

  return items.slice(0, 30);
}

const MAX_FAQ_ITEMS = 8;

function normalizeFaqItems(body = {}) {
  const questions = normalizeToArray(body.faqQuestion);
  const answers = normalizeToArray(body.faqAnswer);
  const max = Math.max(questions.length, answers.length);
  const items = [];
  for (let index = 0; index < max; index += 1) {
    const question = String(questions[index] || '').trim().slice(0, 160);
    const answer = String(answers[index] || '').trim().slice(0, 1000);
    if (!question && !answer) continue;
    items.push({ question, answer });
  }
  return items.slice(0, MAX_FAQ_ITEMS);
}

function normalizeSpecialRewardBenefits(body = {}) {
  const titles = normalizeToArray(body.specialRewardBenefitTitle);
  const descriptions = normalizeToArray(body.specialRewardBenefitDescription);
  const validUntilValues = normalizeToArray(body.specialRewardBenefitValidUntil);
  const packageNames = normalizeToArray(body.specialRewardBenefitPackageNames);
  const max = Math.max(titles.length, descriptions.length, validUntilValues.length, packageNames.length);
  const benefits = [];
  for (let index = 0; index < max; index += 1) {
    const title = String(titles[index] || '').trim().slice(0, 100);
    const description = String(descriptions[index] || '').trim().slice(0, 500);
    const validUntil = String(validUntilValues[index] || '').trim();
    const appliesToPackageNames = splitNames(packageNames[index]).slice(0, 10);
    if (!title && !description && !validUntil && !appliesToPackageNames.length) continue;
    benefits.push({ title, description, validUntil, appliesToPackageNames });
  }
  return benefits.slice(0, 10);
}

function sumAmount(value) {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function calculateSuggestedEventFee(formData) {
  let total = 0;
  if (formData.physicalRewardsEnabled) {
    if (formData.physicalRewardMedalEnabled) total += sumAmount(formData.physicalRewardMedalAmount);
    if (formData.physicalRewardShirtEnabled) total += sumAmount(formData.physicalRewardShirtAmount);
    if (formData.physicalRewardPatchEnabled) total += sumAmount(formData.physicalRewardPatchAmount);
    if (formData.physicalRewardTowelEnabled) total += sumAmount(formData.physicalRewardTowelAmount);
    if (formData.physicalRewardFinisherKitEnabled) total += sumAmount(formData.physicalRewardFinisherKitAmount);
    for (const item of formData.physicalRewardOtherItems || []) total += sumAmount(item.amount);
  }
  for (const packageOption of formData.registrationPackages || []) {
    for (const period of packageOption.pricingPeriods || []) total += sumAmount(period.amount);
  }
  if (formData.deliveryFeeEnabled) total += sumAmount(formData.deliveryFeeAmount);
  return Number(total.toFixed(2));
}

function getBlankCreateEventDefaults() {
  return {
    feeMode: 'free',
    feeCurrency: 'PHP',
    pricingMode: 'free',
    virtualCompletionMode: 'accumulated_activity',
    challengeMetrics: ['distance'],
    primaryChallengeMetric: 'distance',
    acceptedRunTypes: ['run', 'walk', 'hike', 'trail_run'],
    recognitionMode: 'completion_with_optional_ranking',
    leaderboardMode: 'finishers_and_top_metric',
    leaderboardRecognitionEnabled: '1',
    submissionReviewMode: 'system',
    digitalBadgeEnabled: '1',
    digitalCertificateEnabled: '1',
    autoEmailPromotionEnabled: '0',
    allowGuestRegistration: '0',
    waitlistEnabled: '0',
    waitlistOfferHours: '48',
    kitSizeRequired: '0',
    transfersEnabled: '0',
    transferRequiresApproval: '1',
    transferDeadlineAt: '',
    customQuestions: [],
    kitInventory: [],
    requiresDeliveryAddress: '1',
    requiresPhilippineDeliveryAddress: '1',
    internationalRunnersAllowed: '0'
  };
}

function getDefaultedCreateEventBody(body = {}) {
  return Object.keys(body || {}).length ? body : getBlankCreateEventDefaults();
}

function normalizeMilestoneDistances(value) {
  return String(value || '')
    .split(/\r?\n|,/)
    .map((item) => Number(String(item || '').trim()))
    .filter((item) => Number.isFinite(item) && item > 0)
    .slice(0, 20);
}

function parseRaceDistanceKm(label) {
  const value = String(label || '').trim().toUpperCase().replace(/\s+/g, '');
  const match = value.match(/^(\d+(?:\.\d+)?)(K|KM)?$/);
  if (!match) return null;
  const distance = Number(match[1]);
  return Number.isFinite(distance) && distance > 0 ? distance : null;
}

function normalizeTargetDistanceValues(values = []) {
  return Array.from(new Set(
    values
      .map((item) => Number(item))
      .filter((item) => Number.isFinite(item) && item > 0)
  ));
}

function inferTargetDistanceKm(raceDistances = [], raceCategories = [], { yearFallback } = {}) {
  const categoryTargets = normalizeTargetDistanceValues(
    (raceCategories || []).map((category) => category?.distanceKm)
  );
  const labelTargets = normalizeTargetDistanceValues(
    (raceDistances || []).map(parseRaceDistanceKm)
  );
  const targets = categoryTargets.length ? categoryTargets : labelTargets;
  if (targets.length) return Math.max(...targets);
  return Number.isFinite(yearFallback) && yearFallback > 0 ? yearFallback : null;
}

function resolveEventYearFromDates(...values) {
  for (const value of values) {
    const parsed = parseDateSafe(value);
    if (parsed) return parsed.getFullYear();
  }
  return null;
}

function addDays(date, days) {
  if (!date) return null;
  const copy = new Date(date.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function resolveFinalSubmissionDeadline(formData) {
  const explicitDeadline = parseDateSafe(formData.finalSubmissionDeadlineAt);
  if (explicitDeadline) return explicitDeadline;
  const eventEndAt = parseDateSafe(formData.eventEndAt);
  return addDays(eventEndAt, 14);
}

function sanitizeWaiverTemplate(value) {
  const normalizedTemplate = normalizeWaiverTemplate(value);
  if (!normalizedTemplate) return '';
  return normalizeWaiverTemplate(sanitizeHtml(normalizedTemplate, WAIVER_SANITIZE_OPTIONS));
}

function getCreateEventFormData(body = {}, options = {}) {
  const isDefaultCreateBody = !Object.keys(body || {}).length;
  const submittedChallengeMetrics = Array.isArray(body.challengeMetrics)
    ? body.challengeMetrics
    : [body.challengeMetrics];
  const hasExplicitChallengeMetricSelection = hasOwnValue(body, 'challengeMetrics');
  const hasValidExplicitChallengeMetric = submittedChallengeMetrics
    .some((metric) => ['distance', 'steps'].includes(String(metric || '').trim().toLowerCase()));
  const hasHomePromotionFields = hasOwnValue(body, 'homeFeatured')
    || hasOwnValue(body, 'homeFeaturedRank')
    || hasOwnValue(body, 'homeFeaturedUntil');
  body = getDefaultedCreateEventBody(body);
  const virtualCompletionMode = normalizeVirtualCompletionMode(body.virtualCompletionMode);
  const challengeMetrics = normalizeChallengeMetrics(body.challengeMetrics, {
    accumulated: isAccumulatedChallenge(virtualCompletionMode)
  });
  const primaryChallengeMetric = normalizePrimaryChallengeMetric(body.primaryChallengeMetric, challengeMetrics);
  const allowStepCompetitionWhenDisabled = Boolean(
    options.existingEvent
    && normalizeChallengeMetrics(options.existingEvent.challengeMetrics, {
      accumulated: isAccumulatedChallenge(options.existingEvent.virtualCompletionMode)
    }).includes('steps')
  );
  const requestedPrimaryChallengeMetric = String(body.primaryChallengeMetric || '').trim().toLowerCase();
  const targetStepsRaw = String(body.targetSteps ?? '').trim();
  const targetSteps = normalizeTargetSteps(body.targetSteps);
  const legacyRaceDistances = normalizeRaceDistances(body);
  const raceCategories = normalizeRaceCategories(body, legacyRaceDistances);
  const raceDistances = getRaceDistancesFromCategories(raceCategories);
  const galleryImageUrls = normalizeGalleryImageUrls(body.galleryImageUrlsText || body.galleryImageUrls);
  const waiverTemplateRaw = body.waiverTemplate || DEFAULT_WAIVER_TEMPLATE;
  const feeMode = normalizeModeValue(body.feeMode, FEE_MODES, 'free');
  const physicalRewardsEnabled = normalizeBoolean(body.physicalRewardsEnabled);
  const pricingMode = normalizePricingMode(body.pricingMode, feeMode);
  const registrationPackages = normalizeRegistrationPackages(body);
  const distancePricing = normalizeDistancePricing(body);
  const pricingPeriods = normalizeEventPricingPeriods(body);
  const customizedOptions = normalizeCustomizedOptions(body);
  const physicalRewardOtherItems = normalizeOtherItems(body.physicalRewardOtherItemName, body.physicalRewardOtherItemAmount);
  const deliveryFeeEnabled = normalizeBoolean(body.deliveryFeeEnabled);
  const leaderboardRecognitionEnabled = isDefaultCreateBody
    ? normalizeBoolean(body.leaderboardRecognitionEnabled)
    : normalizeBoolean(body.leaderboardRecognitionEnabled);
  // A form that does not post the field (stale page, partial request) must not silently reset
  // an event that is set to organizer review, so an edit falls back to the saved value.
  const submissionReviewMode = hasOwnValue(body, 'submissionReviewMode')
    ? normalizeSubmissionReviewMode(body.submissionReviewMode)
    : normalizeSubmissionReviewMode(options.existingEvent?.submissionReviewMode);
  const leaderboardSettings = normalizeLeaderboardSettings(body, {
    virtualCompletionMode,
    primaryChallengeMetric,
    leaderboardRecognitionEnabled
  });
  const normalizedFormData = {
    physicalRewardsEnabled,
    physicalRewardMedalEnabled: normalizeBoolean(body.physicalRewardMedalEnabled),
    physicalRewardMedalAmount: parseOptionalNonNegativeNumber(body.physicalRewardMedalAmount),
    physicalRewardShirtEnabled: normalizeBoolean(body.physicalRewardShirtEnabled),
    physicalRewardShirtAmount: parseOptionalNonNegativeNumber(body.physicalRewardShirtAmount),
    physicalRewardPatchEnabled: normalizeBoolean(body.physicalRewardPatchEnabled),
    physicalRewardPatchAmount: parseOptionalNonNegativeNumber(body.physicalRewardPatchAmount),
    physicalRewardTowelEnabled: normalizeBoolean(body.physicalRewardTowelEnabled),
    physicalRewardTowelAmount: parseOptionalNonNegativeNumber(body.physicalRewardTowelAmount),
    physicalRewardFinisherKitEnabled: normalizeBoolean(body.physicalRewardFinisherKitEnabled),
    physicalRewardFinisherKitAmount: parseOptionalNonNegativeNumber(body.physicalRewardFinisherKitAmount),
    physicalRewardOtherItems,
    physicalRewardsDescription: String(body.physicalRewardsDescription || '').trim().slice(0, 1000),
    physicalRewardsClaimingNotes: String(body.physicalRewardsClaimingNotes || '').trim().slice(0, 1000),
    pricingMode,
    distancePricing,
    pricingPeriods,
    pricingPeriodEarlyBirdStartAt: pricingPeriods.find((period) => period.code === 'early_bird')?.startAt || '',
    pricingPeriodEarlyBirdEndAt: pricingPeriods.find((period) => period.code === 'early_bird')?.endAt || '',
    pricingPeriodRegularStartAt: pricingPeriods.find((period) => period.code === 'regular')?.startAt || '',
    pricingPeriodRegularEndAt: pricingPeriods.find((period) => period.code === 'regular')?.endAt || '',
    pricingPeriodLateStartAt: pricingPeriods.find((period) => period.code === 'late')?.startAt || '',
    pricingPeriodLateEndAt: pricingPeriods.find((period) => period.code === 'late')?.endAt || '',
    customizedOptions,
    registrationPackages,
    deliveryFeeEnabled,
    deliveryFeeAmount: parseOptionalNonNegativeNumber(body.deliveryFeeAmount),
    deliveryFeeDescription: String(body.deliveryFeeDescription || '').trim().slice(0, 500),
    requiresDeliveryAddress: normalizeBoolean(body.requiresDeliveryAddress),
    requiresPhilippineDeliveryAddress: normalizeBoolean(body.requiresPhilippineDeliveryAddress),
    internationalRunnersAllowed: hasOwnValue(body, 'internationalRunnersAllowed')
      ? normalizeBoolean(body.internationalRunnersAllowed)
      : true,
    claimingMethod: normalizeClaimingMethod(body.claimingMethod),
    specialRewardBenefits: normalizeSpecialRewardBenefits(body),
    // The builder has no benefit inputs, so a save that posts none must keep what the
    // event already holds instead of erasing it (BUG-SRB-01).
    specialRewardBenefitsSubmitted: hasOwnValue(body, 'specialRewardBenefitTitle'),
    finisherMerchandise: normalizeFinisherMerchandiseInput(body),
    finisherMerchandiseSubmitted: hasOwnValue(body, 'finisherMerchandiseSubmitted'),
    finalEventFee: parseOptionalNonNegativeNumber(body.finalEventFee)
  };
  normalizedFormData.suggestedEventFee = calculateSuggestedEventFee(normalizedFormData);
  if (normalizedFormData.finalEventFee === null) normalizedFormData.finalEventFee = normalizedFormData.suggestedEventFee || null;

  return {
    title: String(body.title || '').trim(),
    shortTitle: String(body.shortTitle || '').trim().slice(0, 80),
    tagline: String(body.tagline || '').replace(/\s+/g, ' ').trim().slice(0, 140),
    faqItems: normalizeFaqItems(body),
    organiserName: String(body.organiserName || '').trim(),
    description: String(body.description || '').trim(),
    eventDetailsMarkdown: String(body.eventDetailsMarkdown || '').trim().slice(0, 20000),
    eventType: String(body.eventType || '').trim(),
    registrationOpenAt: body.registrationOpenAt || '',
    registrationCloseAt: body.registrationCloseAt || '',
    publicListingAvailableAt: body.publicListingAvailableAt || '',
    autoEmailPromotionEnabled: normalizeBoolean(body.autoEmailPromotionEnabled),
    allowGuestRegistration: normalizeBoolean(body.allowGuestRegistration),
    waitlistEnabled: normalizeBoolean(body.waitlistEnabled),
    waitlistOfferHours: parseWaitlistOfferHours(body.waitlistOfferHours),
    kitSizeRequired: normalizeBoolean(body.kitSizeRequired),
    transfersEnabled: normalizeBoolean(body.transfersEnabled),
    transferRequiresApproval: normalizeBoolean(body.transferRequiresApproval),
    transferDeadlineAt: body.transferDeadlineAt || '',
    customQuestions: parseQuestionsFromBody(body),
    kitInventory: parseKitInventoryFields(body),
    hasHomePromotionFields,
    homeFeatured: normalizeBoolean(body.homeFeatured),
    homeFeaturedRank: parseOptionalNonNegativeInteger(body.homeFeaturedRank),
    homeFeaturedUntil: body.homeFeaturedUntil || '',
    eventStartAt: body.eventStartAt || '',
    eventEndAt: body.eventEndAt || '',
    awardingAt: body.awardingAt || '',
    awardingVenue: String(body.awardingVenue || '').trim().slice(0, 150),
    awardRankingBasis: ['unconfirmed', 'highest_distance', 'highest_elevation', 'first_to_50k', 'manual'].includes(body.awardRankingBasis) ? body.awardRankingBasis : 'unconfirmed',
    autoSelectTopFinishers: normalizeBoolean(body.autoSelectTopFinishers),
    participationCertificateEnabled: normalizeBoolean(body.participationCertificateEnabled),
    noActivityCertificateEnabled: normalizeBoolean(body.noActivityCertificateEnabled),
    venueName: String(body.venueName || '').trim(),
    venueAddress: String(body.venueAddress || '').trim(),
    city: String(body.city || '').trim(),
    province: String(body.province || '').trim(),
    country: normalizeCountryCode(body.country),
    geoLat: String(body.geoLat || '').trim(),
    geoLng: String(body.geoLng || '').trim(),
    virtualStartAt: body.virtualStartAt || '',
    virtualEndAt: body.virtualEndAt || '',
    proofTypesAllowed: normalizeProofTypes(body.proofTypesAllowed),
    virtualCompletionMode,
    challengeMetrics,
    challengeMetricsSelectionMissing: hasExplicitChallengeMetricSelection && !hasValidExplicitChallengeMetric,
    primaryChallengeMetric,
    allowStepCompetitionWhenDisabled,
    primaryChallengeMetricInvalid: Boolean(
      requestedPrimaryChallengeMetric && !challengeMetrics.includes(requestedPrimaryChallengeMetric)
    ),
    targetSteps,
    targetStepsProvided: Boolean(targetStepsRaw),
    stepCompetitionsEnabled: isStepCompetitionsEnabled(),
    targetDistanceKm: challengeMetrics.includes('distance')
      ? inferTargetDistanceKm(raceDistances, raceCategories, {
          yearFallback: isAccumulatedChallenge(virtualCompletionMode)
            ? resolveEventYearFromDates(body.eventStartAt, body.virtualStartAt, body.eventEndAt, body.virtualEndAt)
            : null
        })
      : null,
    minimumActivityDistanceKm: parseOptionalPositiveNumber(body.minimumActivityDistanceKm),
    acceptedRunTypes: normalizeRunTypes(body.acceptedRunTypes),
    finalSubmissionDeadlineAt: body.finalSubmissionDeadlineAt || '',
    milestoneDistancesKm: normalizeMilestoneDistances(body.milestoneDistancesKm),
    milestoneDistancesText: normalizeMilestoneDistances(body.milestoneDistancesKm).join(', '),
    recognitionMode: normalizeModeValue(body.recognitionMode, RECOGNITION_MODES, 'completion_with_optional_ranking'),
    leaderboardMode: normalizeModeValue(body.leaderboardMode, LEADERBOARD_MODES, 'finishers_and_top_metric'),
    raceDistances,
    raceCategories,
    raceDistancePresets: raceDistances.filter((item) => RACE_DISTANCE_PRESETS.has(item)),
    raceDistanceCustom: String(body.raceDistanceCustom || '').trim(),
    bannerImageUrl: String(body.bannerImageUrl || '').trim(),
    logoUrl: String(body.logoUrl || '').trim(),
    posterImageUrl: String(body.posterImageUrl || '').trim(),
    galleryImageUrls,
    galleryImageUrlsText: galleryImageUrls.join('\n'),
    removeBannerImage: body.removeBannerImage === '1',
    removeLogoImage: body.removeLogoImage === '1',
    removePosterImage: body.removePosterImage === '1',
    removeGalleryImages: body.removeGalleryImages === '1',
    feeMode,
    feeAmount: feeMode === 'paid' ? parseOptionalPositiveNumber(body.feeAmount) : null,
    feeCurrency: normalizeCurrency(body.feeCurrency),
    paymentQrImageUrl: String(body.paymentQrImageUrl || '').trim(),
    paymentQrImageKey: String(body.paymentQrImageKey || '').trim(),
    removePaymentQrImage: body.removePaymentQrImage === '1',
    paymentAccountName: String(body.paymentAccountName || '').trim().slice(0, 160),
    paymentInstructions: String(body.paymentInstructions || '').trim().slice(0, 1000),
    digitalBadgeEnabled: isDefaultCreateBody ? normalizeBoolean(body.digitalBadgeEnabled) : normalizeBoolean(body.digitalBadgeEnabled),
    digitalCertificateEnabled: isDefaultCreateBody ? normalizeBoolean(body.digitalCertificateEnabled) : normalizeBoolean(body.digitalCertificateEnabled),
    leaderboardRecognitionEnabled,
    submissionReviewMode,
    leaderboardSettings,
    ...normalizedFormData,
    waiverTemplate: sanitizeWaiverTemplate(waiverTemplateRaw),
    actionType: body.actionType === 'publish' || body.actionType === 'submit_review' ? 'publish' : 'draft'
  };
}

function formatDateForInput(value) {
  return formatDateTimeInput(value);
}

function getCreateEventFormDataFromEvent(event) {
  const virtualCompletionMode = normalizeVirtualCompletionMode(event.virtualCompletionMode);
  const challengeMetrics = normalizeChallengeMetrics(event.challengeMetrics, {
    accumulated: isAccumulatedChallenge(event.virtualCompletionMode)
  });
  const primaryChallengeMetric = normalizePrimaryChallengeMetric(event.primaryChallengeMetric, challengeMetrics);
  const eventRaceDistances = Array.isArray(event.raceDistances) ? event.raceDistances : [];
  const normalizedEventDistances = eventRaceDistances.map(normalizeRaceDistanceLabel).filter(Boolean);
  const raceCategories = (Array.isArray(event.raceCategories) && event.raceCategories.length
    ? event.raceCategories
    : normalizeRaceCategories({}, normalizedEventDistances)
  ).map((category, index) => {
    const distanceLabel = normalizeRaceCategoryLabel(category.distanceLabel || category.name || normalizedEventDistances[index]);
    return {
      categoryId: String(category.categoryId || '').trim().slice(0, 80) || buildRaceCategoryId(index, distanceLabel || category.name),
      name: String(category.name || distanceLabel || '').trim().slice(0, 100),
      type: normalizeModeValue(category.type, RACE_CATEGORY_TYPES, 'distance'),
      distanceLabel,
      distanceKm: Number.isFinite(category.distanceKm) ? category.distanceKm : parseRaceDistanceKm(distanceLabel),
      slots: Number.isFinite(category.slots) ? category.slots : null,
      cutoffTime: String(category.cutoffTime || '').trim().slice(0, 80),
      ageGroup: String(category.ageGroup || '').trim().slice(0, 80),
      rewardsDescription: String(category.rewardsDescription || '').trim().slice(0, 500)
    };
  });
  const raceDistancePresets = normalizedEventDistances.filter((item) => RACE_DISTANCE_PRESETS.has(item));
  const raceDistanceCustom = normalizedEventDistances.filter((item) => !RACE_DISTANCE_PRESETS.has(item)).join(', ');
  const registrationPackages = (Array.isArray(event.registrationPackages) ? event.registrationPackages : []).map((packageOption) => ({
    packageId: String(packageOption.packageId || '').trim(),
    name: packageOption.name || '',
    includedItems: {
      medal: Boolean(packageOption.includedItems?.medal),
      shirt: Boolean(packageOption.includedItems?.shirt),
      towel: Boolean(packageOption.includedItems?.towel),
      patch: Boolean(packageOption.includedItems?.patch),
      finisherKit: Boolean(packageOption.includedItems?.finisherKit),
      otherItemNames: Array.isArray(packageOption.includedItems?.otherItemNames) ? packageOption.includedItems.otherItemNames : []
    },
    pricingPeriods: (Array.isArray(packageOption.pricingPeriods) ? packageOption.pricingPeriods : []).map((period) => ({
      label: period.label || '',
      code: period.code || 'custom',
      startAt: formatDateForInput(period.startAt),
      endAt: formatDateForInput(period.endAt),
      amount: Number.isFinite(period.amount) ? period.amount : null
    })),
    notes: packageOption.notes || '',
    imageUrl: packageOption.imageUrl || ''
  }));
  const specialRewardBenefits = (Array.isArray(event.specialRewardBenefits) ? event.specialRewardBenefits : []).map((benefit) => ({
    title: benefit.title || '',
    description: benefit.description || '',
    validUntil: formatDateForInput(benefit.validUntil),
    appliesToPackageNames: Array.isArray(benefit.appliesToPackageNames) ? benefit.appliesToPackageNames : []
  }));
  const customizedOptions = (Array.isArray(event.customizedOptions) ? event.customizedOptions : []).map((option) => ({
    shortDescription: option.shortDescription || '',
    amount: Number.isFinite(option.amount) ? option.amount : null
  }));
  const eventPricingPeriods = (Array.isArray(event.pricingPeriods) ? event.pricingPeriods : []).map((period) => ({
    label: period.label || '',
    code: period.code || 'custom',
    startAt: formatDateForInput(period.startAt),
    endAt: formatDateForInput(period.endAt)
  }));
  const eventPricingPeriodByCode = new Map(eventPricingPeriods.map((period) => [period.code, period]));

  return {
    title: event.title || '',
    shortTitle: event.shortTitle || '',
    tagline: event.tagline || '',
    faqItems: (Array.isArray(event.faqItems) ? event.faqItems : []).map((item) => ({
      question: item.question || '',
      answer: item.answer || ''
    })),
    organiserName: event.organiserName || '',
    description: event.description || '',
    // The builder's rich editor reads HTML. Raw Markdown pasted into it loses its line
    // breaks, and the next save would store the whole guide as one paragraph.
    eventDetailsMarkdown: renderEventDetailsContent(event.eventDetailsMarkdown),
    eventType: event.eventType || '',
    registrationOpenAt: formatDateForInput(event.registrationOpenAt),
    registrationCloseAt: formatDateForInput(event.registrationCloseAt),
    publicListingAvailableAt: formatDateForInput(event.publicListingAvailableAt),
    autoEmailPromotionEnabled: Boolean(event.autoEmailPromotionEnabled),
    allowGuestRegistration: Boolean(event.allowGuestRegistration),
    waitlistEnabled: Boolean(event.waitlistEnabled),
    waitlistOfferHours: parseWaitlistOfferHours(event.waitlistOfferHours),
    kitSizeRequired: Boolean(event.kitSizeRequired),
    transfersEnabled: Boolean(event.transfersEnabled),
    transferRequiresApproval: event.transferRequiresApproval !== false,
    transferDeadlineAt: formatDateForInput(event.transferDeadlineAt),
    customQuestions: (event.customQuestions || []).map((question) => ({
      questionId: question.questionId,
      label: question.label,
      type: question.type,
      required: Boolean(question.required),
      options: (question.options || []).join('\n'),
      helpText: question.helpText || ''
    })),
    kitInventory: (event.kitInventory || []).map((entry) => ({
      size: String(entry.size || '').toUpperCase(),
      stock: Number(entry.stock) || 0,
      released: Number(entry.released) || 0
    })),
    autoEmailPromotionStatus: String(event.autoEmailPromotionStatus || 'disabled'),
    hasHomePromotionFields: false,
    homeFeatured: Boolean(event.homeFeatured),
    homeFeaturedRank: Number.isFinite(event.homeFeaturedRank) ? event.homeFeaturedRank : null,
    homeFeaturedUntil: formatDateForInput(event.homeFeaturedUntil),
    eventStartAt: formatDateForInput(event.eventStartAt),
    eventEndAt: formatDateForInput(event.eventEndAt),
    awardingAt: formatDateForInput(event.awardingAt),
    awardingVenue: event.awardingVenue || '',
    awardRankingBasis: event.awardSettings?.rankingBasis || 'unconfirmed',
    autoSelectTopFinishers: Boolean(event.awardSettings?.autoSelectTopFinishers),
    participationCertificateEnabled: Boolean(event.participationCertificateEnabled),
    noActivityCertificateEnabled: Boolean(event.noActivityCertificateEnabled),
    venueName: event.venueName || '',
    venueAddress: event.venueAddress || '',
    city: event.city || '',
    province: event.province || '',
    country: normalizeCountryCode(event.country),
    geoLat: event.geo?.lat?.toString?.() || '',
    geoLng: event.geo?.lng?.toString?.() || '',
    virtualStartAt: formatDateForInput(event.virtualWindow?.startAt),
    virtualEndAt: formatDateForInput(event.virtualWindow?.endAt),
    proofTypesAllowed: normalizeProofTypes(event.proofTypesAllowed),
    virtualCompletionMode,
    challengeMetrics,
    primaryChallengeMetric,
    targetSteps: normalizeTargetSteps(event.targetSteps),
    targetStepsProvided: normalizeTargetSteps(event.targetSteps) !== null,
    stepCompetitionsEnabled: isStepCompetitionsEnabled(),
    allowStepCompetitionWhenDisabled: challengeMetrics.includes('steps'),
    targetDistanceKm: challengeMetrics.includes('distance')
      ? (Number.isFinite(event.targetDistanceKm) ? event.targetDistanceKm : inferTargetDistanceKm(normalizedEventDistances, raceCategories, {
      yearFallback: isAccumulatedChallenge(event.virtualCompletionMode)
        ? resolveEventYearFromDates(event.eventStartAt, event.virtualWindow?.startAt, event.eventEndAt, event.virtualWindow?.endAt)
        : null
      }))
      : null,
    minimumActivityDistanceKm: Number.isFinite(event.minimumActivityDistanceKm) ? event.minimumActivityDistanceKm : null,
    acceptedRunTypes: Array.isArray(event.acceptedRunTypes) ? event.acceptedRunTypes : [],
    finalSubmissionDeadlineAt: formatDateForInput(event.finalSubmissionDeadlineAt),
    milestoneDistancesKm: Array.isArray(event.milestoneDistancesKm) ? event.milestoneDistancesKm : [],
    milestoneDistancesText: (Array.isArray(event.milestoneDistancesKm) ? event.milestoneDistancesKm : []).join(', '),
    recognitionMode: normalizeModeValue(event.recognitionMode, RECOGNITION_MODES, 'completion_only'),
    leaderboardMode: event.leaderboardMode === 'top_distance'
      ? 'top_metric'
      : (event.leaderboardMode === 'finishers_and_top_distance'
          ? 'finishers_and_top_metric'
          : normalizeModeValue(event.leaderboardMode, LEADERBOARD_MODES, 'finishers')),
    raceDistances: normalizedEventDistances,
    raceCategories,
    raceDistancePresets,
    raceDistanceCustom,
    bannerImageUrl: event.bannerImageUrl || '',
    logoUrl: event.logoUrl || '',
    badgeImageUrl: event.badgeImageUrl || '',
    posterImageUrl: event.posterImageUrl || '',
    galleryImageUrls: Array.isArray(event.galleryImageUrls) ? event.galleryImageUrls : [],
    galleryImageUrlsText: (Array.isArray(event.galleryImageUrls) ? event.galleryImageUrls : []).join('\n'),
    removeBannerImage: false,
    removeLogoImage: false,
    removePosterImage: false,
    removeGalleryImages: false,
    feeMode: event.feeMode || 'free',
    feeAmount: Number.isFinite(event.feeAmount) ? event.feeAmount : null,
    feeCurrency: event.feeCurrency || 'PHP',
    paymentQrImageUrl: event.paymentQrImageUrl || '',
    paymentQrImageKey: event.paymentQrImageKey || '',
    removePaymentQrImage: false,
    paymentAccountName: event.paymentAccountName || '',
    paymentInstructions: event.paymentInstructions || '',
    digitalBadgeEnabled: Boolean(event.digitalBadgeEnabled),
    digitalCertificateEnabled: event.digitalCertificateEnabled !== false,
    leaderboardRecognitionEnabled: event.leaderboardRecognitionEnabled !== false,
    submissionReviewMode: normalizeSubmissionReviewMode(event.submissionReviewMode),
    leaderboardSettings: normalizeLeaderboardSettingsFromEvent(event),
    physicalRewardsEnabled: Boolean(event.physicalRewardsEnabled),
    physicalRewardMedalEnabled: Boolean(event.physicalRewardMedalEnabled),
    physicalRewardMedalAmount: Number.isFinite(event.physicalRewardMedalAmount) ? event.physicalRewardMedalAmount : null,
    physicalRewardShirtEnabled: Boolean(event.physicalRewardShirtEnabled),
    physicalRewardShirtAmount: Number.isFinite(event.physicalRewardShirtAmount) ? event.physicalRewardShirtAmount : null,
    physicalRewardPatchEnabled: Boolean(event.physicalRewardPatchEnabled),
    physicalRewardPatchAmount: Number.isFinite(event.physicalRewardPatchAmount) ? event.physicalRewardPatchAmount : null,
    physicalRewardTowelEnabled: Boolean(event.physicalRewardTowelEnabled),
    physicalRewardTowelAmount: Number.isFinite(event.physicalRewardTowelAmount) ? event.physicalRewardTowelAmount : null,
    physicalRewardFinisherKitEnabled: Boolean(event.physicalRewardFinisherKitEnabled),
    physicalRewardFinisherKitAmount: Number.isFinite(event.physicalRewardFinisherKitAmount) ? event.physicalRewardFinisherKitAmount : null,
    physicalRewardOtherItems: Array.isArray(event.physicalRewardOtherItems) ? event.physicalRewardOtherItems : [],
    physicalRewardsDescription: event.physicalRewardsDescription || '',
    physicalRewardsClaimingNotes: event.physicalRewardsClaimingNotes || '',
    pricingMode: normalizePricingMode(event.pricingMode, event.feeMode || 'free'),
    distancePricing: (Array.isArray(event.distancePricing) ? event.distancePricing : []).map((item) => ({
      categoryId: String(item.categoryId || '').trim(),
      distance: String(item.distance || '').trim(),
      amount: Number.isFinite(item.amount) ? item.amount : null,
      earlyBirdAmount: Number.isFinite(item.earlyBirdAmount) ? item.earlyBirdAmount : null,
      regularAmount: Number.isFinite(item.regularAmount) ? item.regularAmount : null,
      lateAmount: Number.isFinite(item.lateAmount) ? item.lateAmount : null
    })),
    pricingPeriods: eventPricingPeriods,
    pricingPeriodEarlyBirdStartAt: eventPricingPeriodByCode.get('early_bird')?.startAt || '',
    pricingPeriodEarlyBirdEndAt: eventPricingPeriodByCode.get('early_bird')?.endAt || '',
    pricingPeriodRegularStartAt: eventPricingPeriodByCode.get('regular')?.startAt || '',
    pricingPeriodRegularEndAt: eventPricingPeriodByCode.get('regular')?.endAt || '',
    pricingPeriodLateStartAt: eventPricingPeriodByCode.get('late')?.startAt || '',
    pricingPeriodLateEndAt: eventPricingPeriodByCode.get('late')?.endAt || '',
    customizedOptions,
    suggestedEventFee: Number.isFinite(event.suggestedEventFee) ? event.suggestedEventFee : 0,
    finalEventFee: Number.isFinite(event.finalEventFee) ? event.finalEventFee : null,
    registrationPackages,
    deliveryFeeEnabled: Boolean(event.deliveryFeeEnabled),
    deliveryFeeAmount: Number.isFinite(event.deliveryFeeAmount) ? event.deliveryFeeAmount : null,
    deliveryFeeDescription: event.deliveryFeeDescription || '',
    requiresDeliveryAddress: Boolean(event.requiresDeliveryAddress),
    requiresPhilippineDeliveryAddress: Boolean(event.requiresPhilippineDeliveryAddress),
    internationalRunnersAllowed: event.internationalRunnersAllowed !== false,
    claimingMethod: normalizeClaimingMethod(event.claimingMethod),
    specialRewardBenefits,
    finisherMerchandise: getFinisherMerchandiseFormData(event.finisherMerchandise),
    waiverTemplate: sanitizeWaiverTemplate(event.waiverTemplate || DEFAULT_WAIVER_TEMPLATE),
    actionType: event.status === 'published' || event.status === 'pending_review' ? 'publish' : 'draft'
  };
}

function parseDateSafe(value) {
  return parseBusinessDateTime(value);
}

function isValidUrl(url) {
  if (!url) return true;
  try {
    new URL(url);
    return true;
  } catch (error) {
    return false;
  }
}

// Package images come from a hidden input, so accept only absolute http(s) URLs.
function isHttpUrl(url) {
  try {
    const parsed = new URL(String(url || ''));
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch (error) {
    return false;
  }
}

function validateOptionalCreateEventFields(formData, errors) {
  if (!isValidUrl(formData.bannerImageUrl)) errors.bannerImageUrl = 'Banner URL must be a valid URL.';
  if (!isValidUrl(formData.logoUrl)) errors.logoUrl = 'Logo URL must be a valid URL.';
  if (!isValidUrl(formData.posterImageUrl)) errors.posterImageUrl = 'Poster URL must be a valid URL.';
  if (!isValidUrl(formData.paymentQrImageUrl)) errors.paymentQrImageUrl = 'Payment QR URL must be a valid URL.';
  if (Array.isArray(formData.galleryImageUrls) && formData.galleryImageUrls.length > MAX_GALLERY_IMAGES) {
    errors.galleryImageUrls = `Gallery supports up to ${MAX_GALLERY_IMAGES} images.`;
  }
  if (Array.isArray(formData.galleryImageUrls) && formData.galleryImageUrls.find((url) => !isValidUrl(url))) {
    errors.galleryImageUrls = 'Each gallery URL must be a valid URL.';
  }

  for (const [index, packageOption] of (formData.registrationPackages || []).entries()) {
    if (packageOption.imageUrl && !isHttpUrl(packageOption.imageUrl)) {
      errors[`registrationPackageImage${index}`] = 'Package image must be an http(s) URL.';
    }
  }
  for (const [index, item] of (formData.faqItems || []).entries()) {
    if (!item.question) errors[`faqQuestion${index}`] = 'Add the question for this answer, or clear both fields.';
    if (!item.answer) errors[`faqAnswer${index}`] = 'Add an answer for this question, or clear both fields.';
  }

  for (const field of ['registrationOpenAt', 'registrationCloseAt', 'publicListingAvailableAt', 'homeFeaturedUntil', 'eventStartAt', 'eventEndAt', 'virtualStartAt', 'virtualEndAt', 'finalSubmissionDeadlineAt']) {
    if (formData[field] && !parseDateSafe(formData[field])) errors[field] = 'Invalid date format.';
  }
  if (formData.homeFeaturedRank !== null && (!Number.isInteger(formData.homeFeaturedRank) || formData.homeFeaturedRank < 0)) {
    errors.homeFeaturedRank = 'Homepage featured rank must be zero or higher.';
  }
  if (formData.targetStepsProvided && formData.targetSteps === null) {
    errors.targetSteps = 'Step goal must be a whole number from 1 to 1,000,000,000.';
  }

  const hasGeoLat = !!formData.geoLat;
  const hasGeoLng = !!formData.geoLng;
  if (hasGeoLat !== hasGeoLng) errors.geo = 'Provide both latitude and longitude, or leave both empty.';
  if (hasGeoLat && hasGeoLng) {
    const lat = Number(formData.geoLat);
    const lng = Number(formData.geoLng);
    if (Number.isNaN(lat) || lat < -90 || lat > 90) errors.geoLat = 'Latitude must be between -90 and 90.';
    if (Number.isNaN(lng) || lng < -180 || lng > 180) errors.geoLng = 'Longitude must be between -180 and 180.';
  }

  // targetDistanceKm is derived from raceDistances — no manual input to validate here
  if (formData.feeMode === 'paid') {
    if (formData.feeAmount !== null && (!Number.isFinite(formData.feeAmount) || formData.feeAmount < 0)) {
      errors.feeAmount = 'Paid event amount must be zero or higher.';
    }
    if (!/^[A-Z]{3}$/.test(formData.feeCurrency || '')) {
      errors.feeCurrency = 'Currency must be a 3-letter code.';
    }
  }
  validateOrganizerSetupFields(formData, errors);
  if ((formData.eventDetailsMarkdown || '').length > 20000) {
    errors.eventDetailsMarkdown = 'Event details must be 20,000 characters or less.';
  }
  if ((formData.physicalRewardsDescription || '').length > 1000) {
    errors.physicalRewardsDescription = 'Physical rewards description must be 1,000 characters or less.';
  }
}

function validateNonNegativeAmount(value, fieldName, label, errors) {
  if (value !== null && (!Number.isFinite(value) || value < 0)) {
    errors[fieldName] = `${label} must be zero or higher.`;
  }
}

function validatePricingPeriod(period, fieldPrefix, errors) {
  const hasAny = Boolean(period.label || period.startAt || period.endAt || period.amount !== null);
  if (!hasAny) return;
  if (!period.label) errors[`${fieldPrefix}Label`] = 'Pricing period label is required.';
  if (!period.startAt) errors[`${fieldPrefix}StartAt`] = 'Pricing period start date is required.';
  else if (!parseDateSafe(period.startAt)) errors[`${fieldPrefix}StartAt`] = 'Invalid date format.';
  if (!period.endAt) errors[`${fieldPrefix}EndAt`] = 'Pricing period end date is required.';
  else if (!parseDateSafe(period.endAt)) errors[`${fieldPrefix}EndAt`] = 'Invalid date format.';
  validateNonNegativeAmount(period.amount, `${fieldPrefix}Amount`, 'Pricing period amount', errors);
  const startAt = parseDateSafe(period.startAt);
  const endAt = parseDateSafe(period.endAt);
  if (startAt && endAt && startAt >= endAt) {
    errors[`${fieldPrefix}EndAt`] = 'Pricing period end must be after start.';
  }
}

function getPricingPeriodDateRange(period) {
  const startAt = parseDateSafe(period?.startAt);
  const endAt = parseDateSafe(period?.endAt);
  return startAt && endAt ? { startAt, endAt } : null;
}

function validatePricingPeriodCollection(periods, errors, {
  fieldName,
  registrationOpenAt,
  registrationCloseAt,
  label = 'Pricing periods'
} = {}) {
  const datedPeriods = [];
  for (const period of periods || []) {
    const range = getPricingPeriodDateRange(period);
    if (range) datedPeriods.push({ ...period, ...range });
  }

  if (!datedPeriods.length) return;

  if (registrationOpenAt || registrationCloseAt) {
    for (const period of datedPeriods) {
      if (registrationOpenAt && period.startAt < registrationOpenAt) {
        errors[fieldName] = `${label} must start within the registration window.`;
        return;
      }
      if (registrationCloseAt && period.endAt > registrationCloseAt) {
        errors[fieldName] = `${label} must end within the registration window.`;
        return;
      }
    }
  }

  const sorted = datedPeriods.slice().sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index].startAt < sorted[index - 1].endAt) {
      errors[fieldName] = `${label} cannot overlap.`;
      return;
    }
  }
}

function hasPositiveAmount(value) {
  return Number.isFinite(value) && value > 0;
}

function getDistancePricingPeriodAmount(item, code) {
  if (code === 'early_bird') return item?.earlyBirdAmount;
  if (code === 'regular') return item?.regularAmount;
  if (code === 'late') return item?.lateAmount;
  return item?.amount;
}

function validateDistancePricingFields(formData, errors, { requireComplete = false } = {}) {
  const pricingByKey = new Map();
  for (const item of (formData.distancePricing || [])) {
    if (item.categoryId) pricingByKey.set(`category:${item.categoryId}`, item);
    if (item.distance) pricingByKey.set(`distance:${item.distance}`, item);
  }
  const expectedCategories = Array.isArray(formData.raceCategories) && formData.raceCategories.length
    ? formData.raceCategories.map((category) => ({
      key: category.categoryId ? `category:${category.categoryId}` : `distance:${getRaceCategoryDisplayLabel(category)}`,
      distance: getRaceCategoryDisplayLabel(category)
    }))
    : (Array.isArray(formData.raceDistances) ? formData.raceDistances : []).map((distance) => ({
      key: `distance:${distance}`,
      distance
    }));
  const needsPeriods = formData.pricingMode === 'distance_based_period';
  const pricingPeriods = Array.isArray(formData.pricingPeriods) ? formData.pricingPeriods : [];
  const pricingPeriodCodes = new Set(pricingPeriods.map((period) => period.code).filter(Boolean));
  const registrationOpenAt = parseDateSafe(formData.registrationOpenAt);
  const registrationCloseAt = parseDateSafe(formData.registrationCloseAt);

  for (const [index, item] of (formData.distancePricing || []).entries()) {
    validateNonNegativeAmount(item.amount, `distancePricingAmount${index}`, 'Distance amount', errors);
    validateNonNegativeAmount(item.earlyBirdAmount, `distancePricingEarlyBirdAmount${index}`, 'Early bird amount', errors);
    validateNonNegativeAmount(item.regularAmount, `distancePricingRegularAmount${index}`, 'Regular amount', errors);
    validateNonNegativeAmount(item.lateAmount, `distancePricingLateAmount${index}`, 'Late amount', errors);
  }

  if (needsPeriods) {
    for (const [index, period] of pricingPeriods.entries()) {
      const fieldPrefix = `pricingPeriod${index}`;
      const hasAny = Boolean(period.label || period.startAt || period.endAt);
      if (!hasAny) continue;
      if (!period.label) errors[`${fieldPrefix}Label`] = 'Pricing period label is required.';
      if (!period.startAt) errors[`${fieldPrefix}StartAt`] = 'Pricing period start date is required.';
      else if (!parseDateSafe(period.startAt)) errors[`${fieldPrefix}StartAt`] = 'Invalid date format.';
      if (!period.endAt) errors[`${fieldPrefix}EndAt`] = 'Pricing period end date is required.';
      else if (!parseDateSafe(period.endAt)) errors[`${fieldPrefix}EndAt`] = 'Invalid date format.';
      const range = getPricingPeriodDateRange(period);
      if (range && range.startAt >= range.endAt) {
        errors[`${fieldPrefix}EndAt`] = 'Pricing period end must be after start.';
      }
    }
    validatePricingPeriodCollection(pricingPeriods, errors, {
      fieldName: 'pricingPeriods',
      registrationOpenAt,
      registrationCloseAt,
      label: 'Distance pricing periods'
    });
  }

  if (!requireComplete || formData.feeMode !== 'paid') return;
  if (!['distance_based', 'distance_based_period'].includes(formData.pricingMode)) return;
  if (!expectedCategories.length) return;

  if (needsPeriods && !pricingPeriods.length) {
    errors.pricingPeriods = 'Add at least one pricing period for paid period-based distance pricing.';
    return;
  }

  for (const category of expectedCategories) {
    const price = pricingByKey.get(category.key) || pricingByKey.get(`distance:${category.distance}`);
    const hasValidPrice = needsPeriods
      ? pricingPeriods.some((period) => pricingPeriodCodes.has(period.code) && hasPositiveAmount(getDistancePricingPeriodAmount(price, period.code)))
      : hasPositiveAmount(price?.amount);
    if (!hasValidPrice) {
      errors.distancePricing = needsPeriods
        ? 'Add at least one positive amount that matches an active pricing period for each distance.'
        : 'Add a positive amount for each paid distance.';
      break;
    }
  }
}

function validateCustomizedOptions(formData, errors, { requireComplete = false } = {}) {
  for (const [index, option] of (formData.customizedOptions || []).entries()) {
    if (!option.shortDescription && option.amount !== null) {
      errors[`customizedOptionShortDescription${index}`] = 'Custom signup option description is required when an amount is set.';
    }
    validateNonNegativeAmount(option.amount, `customizedOptionAmount${index}`, 'Custom signup option amount', errors);
  }

  if (!requireComplete || formData.feeMode !== 'paid') return;
  if (!['customized_options', 'customized_options_period'].includes(formData.pricingMode)) return;

  if (!Array.isArray(formData.customizedOptions) || !formData.customizedOptions.length) {
    errors.customizedOptions = 'Add at least one custom signup option for paid customized pricing.';
    return;
  }

  for (const [index, option] of formData.customizedOptions.entries()) {
    if (!option.shortDescription) {
      errors[`customizedOptionShortDescription${index}`] = 'Custom signup option description is required.';
    }
    if (!hasPositiveAmount(option.amount)) {
      errors[`customizedOptionAmount${index}`] = 'Custom signup option amount must be greater than zero.';
    }
  }
}

function validateRegistrationPackages(formData, errors, { requireComplete = false } = {}) {
  const packages = Array.isArray(formData.registrationPackages) ? formData.registrationPackages : [];
  const registrationOpenAt = parseDateSafe(formData.registrationOpenAt);
  const registrationCloseAt = parseDateSafe(formData.registrationCloseAt);

  for (const [packageIndex, packageOption] of packages.entries()) {
    if (!packageOption.name) errors[`registrationPackageName${packageIndex}`] = 'Package name is required when package details are entered.';
    for (const [periodIndex, period] of (packageOption.pricingPeriods || []).entries()) {
      validatePricingPeriod(period, `registrationPackage${packageIndex}PricingPeriod${periodIndex}`, errors);
    }
    validatePricingPeriodCollection(packageOption.pricingPeriods || [], errors, {
      fieldName: `registrationPackage${packageIndex}PricingPeriods`,
      registrationOpenAt,
      registrationCloseAt,
      label: `Package pricing periods for ${packageOption.name || `package ${packageIndex + 1}`}`
    });
  }

  if (!requireComplete || formData.feeMode !== 'paid' || formData.pricingMode !== 'package_period') return;

  if (!packages.length) {
    errors.registrationPackages = 'Add at least one registration package for paid package pricing.';
    return;
  }

  for (const [packageIndex, packageOption] of packages.entries()) {
    if (!packageOption.name) {
      errors[`registrationPackageName${packageIndex}`] = 'Package name is required for paid package pricing.';
    }
    const hasValidPrice = (packageOption.pricingPeriods || []).some((period) => hasPositiveAmount(period.amount));
    if (!hasValidPrice) {
      errors.registrationPackages = 'Add at least one positive package price for each paid registration package.';
    }
  }
}

function validateOrganizerSetupFields(formData, errors) {
  if (!V1_PRICING_MODES.has(formData.pricingMode)) {
    errors.pricingMode = 'Select a valid pricing mode.';
  }
  const registrationOpenAt = parseDateSafe(formData.registrationOpenAt);
  const registrationCloseAt = parseDateSafe(formData.registrationCloseAt);
  for (const [fieldName, label] of [
    ['physicalRewardMedalAmount', 'Medal amount'],
    ['physicalRewardShirtAmount', 'Shirt amount'],
    ['physicalRewardPatchAmount', 'Patch amount'],
    ['physicalRewardTowelAmount', 'Towel amount'],
    ['physicalRewardFinisherKitAmount', 'Finisher kit amount'],
    ['deliveryFeeAmount', 'Delivery fee'],
    ['finalEventFee', 'Final event fee']
  ]) {
    validateNonNegativeAmount(formData[fieldName], fieldName, label, errors);
  }
  for (const [index, item] of (formData.physicalRewardOtherItems || []).entries()) {
    if (!item.name && item.amount !== null) errors[`physicalRewardOtherItemName${index}`] = 'Custom merchandise name is required when an amount is set.';
    validateNonNegativeAmount(item.amount, `physicalRewardOtherItemAmount${index}`, 'Custom merchandise amount', errors);
  }
  for (const [categoryIndex, category] of (formData.raceCategories || []).entries()) {
    if (!category.name && !category.distanceLabel) {
      errors[`raceCategoryName${categoryIndex}`] = 'Category name is required when category details are entered.';
    }
    validateNonNegativeAmount(category.distanceKm, `raceCategoryDistanceKm${categoryIndex}`, 'Category distance', errors);
    validateNonNegativeAmount(category.slots, `raceCategorySlots${categoryIndex}`, 'Category slots', errors);
  }
  validateRaceCategories(formData, errors);
  validateRegistrationPackages(formData, errors);
  for (const [benefitIndex, benefit] of (formData.specialRewardBenefits || []).entries()) {
    if (!benefit.title) errors[`specialRewardBenefitTitle${benefitIndex}`] = 'Benefit title is required when benefit details are entered.';
    if (benefit.validUntil && !parseDateSafe(benefit.validUntil)) {
      errors[`specialRewardBenefitValidUntil${benefitIndex}`] = 'Invalid date format.';
    }
  }
  validateDistancePricingFields(formData, errors);
  validateCustomizedOptions(formData, errors);
  const merchandise = formData.finisherMerchandise;
  if (merchandise && merchandise.enabled) {
    if (!merchandise.name) errors.finisherMerchandiseName = 'Merchandise name is required when the merchandise card is shown.';
    if (merchandise.priceAmount === null || merchandise.priceAmount === undefined) {
      errors.finisherMerchandisePriceAmount = 'Merchandise price is required when the merchandise card is shown.';
    }
  }
}

function validateRaceCategories(formData, errors) {
  const categories = Array.isArray(formData.raceCategories) ? formData.raceCategories : [];
  const seenIds = new Map();
  const seenDisplayLabels = new Map();
  const seenDistanceLabels = new Map();

  for (const [index, category] of categories.entries()) {
    const categoryId = String(category.categoryId || '').trim();
    const displayLabel = String(category.name || category.distanceLabel || '').trim().toUpperCase();
    const distanceLabel = normalizeRaceCategoryLabel(category.distanceLabel || category.name || '');

    if (categoryId) {
      if (seenIds.has(categoryId)) {
        errors[`raceCategoryName${index}`] = 'Race category IDs must be unique. Remove and re-add the duplicate category.';
      } else {
        seenIds.set(categoryId, index);
      }
    }

    if (displayLabel) {
      if (seenDisplayLabels.has(displayLabel)) {
        errors[`raceCategoryName${index}`] = 'Race category display names must be unique.';
      } else {
        seenDisplayLabels.set(displayLabel, index);
      }
    }

    if (distanceLabel) {
      if (seenDistanceLabels.has(distanceLabel)) {
        errors[`raceCategoryName${index}`] = 'Race category distance labels must be unique for registration and pricing.';
      } else {
        seenDistanceLabels.set(distanceLabel, index);
      }
    }
  }
}

function validateCreateEventForm(formData) {
  const errors = {};
  const isPublish = formData.actionType === 'publish';

  if (!formData.title || formData.title.length < 5) {
    errors.title = 'Event title must be at least 5 characters.';
  }
  if (!isPublish) {
    validateOptionalCreateEventFields(formData, errors);
    return errors;
  }

  if (!formData.description || formData.description.length < 20) errors.description = 'Description must be at least 20 characters.';
  if ((formData.eventDetailsMarkdown || '').length > 20000) errors.eventDetailsMarkdown = 'Event details must be 20,000 characters or less.';
  if (formData.feeMode === 'paid') {
    if (formData.feeAmount !== null && (!Number.isFinite(formData.feeAmount) || formData.feeAmount < 0)) {
      errors.feeAmount = 'Paid event amount must be zero or higher.';
    }
    if (!formData.paymentQrImageUrl) {
      errors.paymentQrImageUrl = 'Payment QR image is required before submitting a paid event for review.';
    }
    if (!formData.paymentAccountName) {
      errors.paymentAccountName = 'Payment account name is required before submitting a paid event for review.';
    }
  }
  if (!['virtual', 'onsite', 'hybrid'].includes(formData.eventType)) errors.eventType = 'Select a valid event type.';
  if (!Array.isArray(formData.raceDistances) || !formData.raceDistances.length) {
    errors.raceDistances = 'Add at least one race distance (for example: 3K, 5K, 10K, 21K).';
  } else if (formData.raceDistances.length > 12) {
    errors.raceDistances = 'You can add up to 12 race distances per event.';
  }

  for (const field of ['registrationOpenAt', 'registrationCloseAt', 'eventStartAt', 'eventEndAt']) {
    if (!formData[field]) errors[field] = 'This date is required.';
    else if (!parseDateSafe(formData[field])) errors[field] = 'Invalid date format.';
  }

  const registrationOpenAt = parseDateSafe(formData.registrationOpenAt);
  const registrationCloseAt = parseDateSafe(formData.registrationCloseAt);
  const publicListingAvailableAt = parseDateSafe(formData.publicListingAvailableAt);
  const eventStartAt = parseDateSafe(formData.eventStartAt);
  const eventEndAt = parseDateSafe(formData.eventEndAt);
  if (registrationOpenAt && registrationCloseAt && registrationOpenAt >= registrationCloseAt) {
    errors.registrationCloseAt = 'Registration close must be after registration open.';
  }
  if (publicListingAvailableAt && registrationCloseAt && publicListingAvailableAt > registrationCloseAt) {
    errors.publicListingAvailableAt = 'Public posting date must be on or before registration close.';
  }
  if (eventStartAt && eventEndAt && eventStartAt >= eventEndAt) errors.eventEndAt = 'Event end must be after event start.';
  if (formData.eventType !== 'virtual' && registrationCloseAt && eventStartAt && registrationCloseAt > eventStartAt) {
    errors.registrationCloseAt = 'Registration close must be on/before event start (virtual events may extend registration past the start date).';
  }

  const needsOnsiteFields = formData.eventType === 'onsite' || formData.eventType === 'hybrid';
  if (needsOnsiteFields) {
    if (!formData.venueName) errors.venueName = 'Venue name is required for on-site/hybrid events.';
    if (!formData.venueAddress) errors.venueAddress = 'Venue address is required for on-site/hybrid events.';
    if (!formData.city) errors.city = 'City is required for on-site/hybrid events.';
    if (!formData.country) errors.country = 'Country is required for on-site/hybrid events.';
    else if (!isValidCountryCode(formData.country)) errors.country = 'Select a valid country.';
  }

  const needsVirtualFields = formData.eventType === 'virtual' || formData.eventType === 'hybrid';
  if (needsVirtualFields) {
    if (!formData.virtualStartAt) errors.virtualStartAt = 'Virtual window start is required for virtual/hybrid events.';
    if (!formData.virtualEndAt) errors.virtualEndAt = 'Virtual window end is required for virtual/hybrid events.';
    if (!formData.proofTypesAllowed.length) errors.proofTypesAllowed = 'Select at least one proof type.';
    if (isAccumulatedChallenge(formData.virtualCompletionMode)) {
      const metrics = normalizeChallengeMetrics(formData.challengeMetrics);
      const primaryMetric = normalizePrimaryChallengeMetric(formData.primaryChallengeMetric, metrics);
      if (
        metrics.includes('steps') &&
        !formData.stepCompetitionsEnabled &&
        !formData.allowStepCompetitionWhenDisabled
      ) {
        errors.challengeMetrics = 'Step competitions are not enabled yet.';
      }
      if (!metrics.length || formData.challengeMetricsSelectionMissing) {
        errors.challengeMetrics = 'Select at least one competition metric.';
      }
      if (!metrics.includes(primaryMetric) || formData.primaryChallengeMetricInvalid) {
        errors.primaryChallengeMetric = 'Official ranking metric must be one of the tracked metrics.';
      }
      if (metrics.includes('distance') && (!Number.isFinite(formData.targetDistanceKm) || formData.targetDistanceKm <= 0)) {
        errors.raceDistances = 'Add a numeric race distance (e.g. 100K) — it sets the completion goal for accumulated challenges.';
      }
      if (metrics.includes('steps') && formData.targetStepsProvided && formData.targetSteps === null) {
        errors.targetSteps = 'Step goal must be a whole number from 1 to 1,000,000,000.';
      }
      if (!Array.isArray(formData.acceptedRunTypes) || !formData.acceptedRunTypes.length) {
        errors.acceptedRunTypes = 'Select at least one accepted activity type.';
      }
    }
    const virtualStart = parseDateSafe(formData.virtualStartAt);
    const virtualEnd = parseDateSafe(formData.virtualEndAt);
    if (virtualStart && virtualEnd && virtualStart >= virtualEnd) errors.virtualEndAt = 'Virtual window end must be after virtual window start.';
  }

  validateOptionalCreateEventFields(formData, errors);
  validateDistancePricingFields(formData, errors, { requireComplete: true });
  validateCustomizedOptions(formData, errors, { requireComplete: true });
  validateRegistrationPackages(formData, errors, { requireComplete: true });
  const waiverText = htmlToPlainText(formData.waiverTemplate || '');
  if (!waiverText || waiverText.length < 200) errors.waiverTemplate = 'Waiver template must be at least 200 characters.';
  else if ((formData.waiverTemplate || '').length > 20000) errors.waiverTemplate = 'Waiver template must be 20,000 characters or less.';

  const consistency = validateRewardPricingConsistency(formData);
  Object.assign(errors, consistency.errors);

  return errors;
}

function validateRewardPricingConsistency(formData) {
  const errors = {};
  const warnings = {};

  const categories = Array.isArray(formData.raceCategories) ? formData.raceCategories : [];
  const categoryIds = categories.map((c) => String(c.categoryId || '').trim()).filter(Boolean);
  const uniqueIds = new Set(categoryIds);

  if (uniqueIds.size < categoryIds.length) {
    errors.raceCategories = 'Race categories contain duplicate IDs. Remove and re-add the duplicated category.';
  }

  const validIdSet = new Set(uniqueIds);
  for (const entry of formData.distancePricing || []) {
    const ref = String(entry.categoryId || '').trim();
    if (ref && !validIdSet.has(ref)) {
      errors.distancePricing = 'A pricing entry references a race category that no longer exists. Review your distance pricing.';
      break;
    }
  }

  if (formData.deliveryFeeEnabled && !formData.physicalRewardsEnabled) {
    warnings.deliveryFee = 'Delivery fee is enabled but physical rewards are off — runners will be charged a delivery fee with nothing to receive.';
  }

  if (formData.feeMode !== 'paid' && formData.deliveryFeeEnabled) {
    warnings.deliveryFeeFreeEvent = 'This is a free event but a delivery fee is configured. The delivery fee will not be collected unless the event is switched to paid.';
  }

  return { errors, warnings };
}

function getEventReadinessChecklist(formData = {}) {
  const publishFormData = { ...formData, actionType: 'publish' };
  const errors = validateCreateEventForm(publishFormData);
  const hasError = (...fieldNames) => fieldNames.some((fieldName) => Object.prototype.hasOwnProperty.call(errors, fieldName));
  const isPaid = publishFormData.feeMode === 'paid';
  const isDistancePriced = ['distance_based', 'distance_based_period'].includes(publishFormData.pricingMode);
  const isCustomizedPriced = ['customized_options', 'customized_options_period'].includes(publishFormData.pricingMode);
  const isPackagePriced = publishFormData.pricingMode === 'package_period';
  const needsOnsiteFields = publishFormData.eventType === 'onsite' || publishFormData.eventType === 'hybrid';
  const needsVirtualFields = publishFormData.eventType === 'virtual' || publishFormData.eventType === 'hybrid';
  const needsAccumulatedFields = needsVirtualFields && isAccumulatedChallenge(publishFormData.virtualCompletionMode);
  const items = [
    { id: 'title', label: 'Event title', ok: !hasError('title') },
    { id: 'description', label: 'Short description', ok: !hasError('description') },
    { id: 'eventType', label: 'Event type', ok: !hasError('eventType') },
    {
      id: 'schedule',
      label: 'Schedule dates',
      ok: !hasError('registrationOpenAt', 'registrationCloseAt', 'eventStartAt', 'eventEndAt')
    },
    { id: 'raceDistances', label: 'Race category or distance', ok: !hasError('raceDistances') },
    { id: 'eventDetails', label: 'Event details', ok: !hasError('eventDetailsMarkdown') },
    { id: 'waiver', label: 'Valid waiver', ok: !hasError('waiverTemplate') }
  ];

  if (needsOnsiteFields) {
    items.push({
      id: 'location',
      label: 'Onsite location',
      ok: !hasError('venueName', 'venueAddress', 'city', 'country')
    });
  }
  if (needsVirtualFields) {
    items.push({
      id: 'virtualWindow',
      label: 'Virtual participation window',
      ok: !hasError('virtualStartAt', 'virtualEndAt')
    });
    items.push({
      id: 'proofTypes',
      label: 'Virtual proof types',
      ok: !hasError('proofTypesAllowed')
    });
  }
  if (needsAccumulatedFields) {
    items.push({
      id: 'challengeMetrics',
      label: 'Competition metrics and official ranking',
      ok: !hasError('challengeMetrics', 'primaryChallengeMetric', 'targetSteps', 'raceDistances')
    });
    items.push({
      id: 'acceptedRunTypes',
      label: 'Accepted activity types',
      ok: !hasError('acceptedRunTypes')
    });
  }
  if (isPaid) {
    items.push({ id: 'paymentQr', label: 'Payment QR image', ok: !hasError('paymentQrImageUrl') });
    items.push({ id: 'paymentAccountName', label: 'Payment account name', ok: !hasError('paymentAccountName') });
    items.push({ id: 'pricingMode', label: 'Pricing mode', ok: !hasError('pricingMode') });
  }
  if (isPaid && isDistancePriced) {
    items.push({ id: 'distancePricing', label: 'Distance/category pricing', ok: !hasError('distancePricing') });
  }
  if (isPaid && publishFormData.pricingMode === 'distance_based_period') {
    items.push({ id: 'pricingPeriods', label: 'Pricing periods', ok: !hasError('pricingPeriods') });
  }
  if (isPaid && isCustomizedPriced) {
    const customizedOptionFields = Object.keys(errors).filter((fieldName) => fieldName.startsWith('customizedOption'));
    items.push({
      id: 'customizedOptions',
      label: 'Custom signup options',
      ok: !hasError('customizedOptions') && customizedOptionFields.length === 0
    });
  }
  if (isPaid && isPackagePriced) {
    const packageFields = Object.keys(errors).filter((fieldName) => fieldName.startsWith('registrationPackage'));
    items.push({
      id: 'registrationPackages',
      label: 'Registration packages',
      ok: !hasError('registrationPackages') && packageFields.length === 0
    });
  }

  return {
    ready: items.every((item) => item.ok),
    missingCount: items.filter((item) => !item.ok).length,
    items,
    errors
  };
}

function formatSummaryDate(value) {
  if (!value) return '';
  const date = parseDateSafe(value);
  if (!date) return String(value || '').trim();
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatSummaryWindow(startAt, endAt) {
  const start = formatSummaryDate(startAt);
  const end = formatSummaryDate(endAt);
  if (start && end) return `${start} to ${end}`;
  return start || end || 'Not set';
}

function formatCurrencyAmount(amount, currency = 'PHP') {
  const parsed = Number(amount);
  if (!Number.isFinite(parsed)) return '';
  return `${currency || 'PHP'} ${parsed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getEventReviewSummary(formData = {}) {
  const currency = formData.feeCurrency || 'PHP';
  const categories = Array.isArray(formData.raceCategories) ? formData.raceCategories : [];
  const categorySummary = categories.length
    ? categories.map((category) => {
      const label = getRaceCategoryDisplayLabel(category);
      return category.name && label && category.name !== label ? `${category.name} (${label})` : (category.name || label);
    }).filter(Boolean).join(', ')
    : ((formData.raceDistances || []).join(', ') || 'Not set');
  const distancePrices = (formData.distancePricing || []).map((item) => {
    if (formData.pricingMode === 'distance_based_period') {
      const amounts = [
        item.earlyBirdAmount,
        item.regularAmount,
        item.lateAmount
      ].filter((amount) => Number.isFinite(amount) && amount > 0);
      return amounts.length ? `${item.distance}: from ${formatCurrencyAmount(Math.min(...amounts), currency)}` : `${item.distance}: not priced`;
    }
    return `${item.distance}: ${formatCurrencyAmount(item.amount, currency) || 'not priced'}`;
  });
  const customOptions = (formData.customizedOptions || []).map((option) => (
    `${option.shortDescription || 'Signup option'}: ${formatCurrencyAmount(option.amount, currency) || 'not priced'}`
  ));
  const packageOptions = (formData.registrationPackages || []).map((packageOption) => {
    const amounts = (packageOption.pricingPeriods || [])
      .map((period) => period.amount)
      .filter((amount) => Number.isFinite(amount) && amount > 0);
    const amountLabel = amounts.length ? `from ${formatCurrencyAmount(Math.min(...amounts), currency)}` : 'not priced';
    return `${packageOption.name || 'Registration package'}: ${amountLabel}`;
  });
  const pricingOptions = formData.feeMode !== 'paid'
    ? 'Free registration'
    : (packageOptions.length && formData.pricingMode === 'package_period'
      ? packageOptions.join(', ')
      : (customOptions.length ? customOptions.join(', ') : (distancePrices.join(', ') || 'Not set')));
  const pricingPeriodSummary = (formData.pricingPeriods || []).map((period) => (
    `${period.label}: ${formatSummaryWindow(period.startAt, period.endAt)}`
  )).join(', ') || 'None';
  const digitalRewards = [
    formData.digitalBadgeEnabled ? 'Badge' : '',
    formData.digitalCertificateEnabled ? 'Certificate' : '',
    formData.leaderboardRecognitionEnabled ? 'Leaderboard' : ''
  ].filter(Boolean).join(', ') || 'None';
  const physicalRewardItems = [
    formData.physicalRewardMedalEnabled ? 'Medal' : '',
    formData.physicalRewardShirtEnabled ? 'Shirt' : '',
    formData.physicalRewardPatchEnabled ? 'Patch' : '',
    formData.physicalRewardTowelEnabled ? 'Towel' : '',
    formData.physicalRewardFinisherKitEnabled ? 'Finisher kit' : '',
    ...(formData.physicalRewardOtherItems || []).map((item) => item.name).filter(Boolean)
  ].filter(Boolean);
  const mediaItems = [
    formData.logoUrl ? 'Logo' : '',
    formData.bannerImageUrl ? 'Banner' : '',
    formData.posterImageUrl ? 'Poster' : '',
    Array.isArray(formData.galleryImageUrls) && formData.galleryImageUrls.length ? `${formData.galleryImageUrls.length} gallery image(s)` : ''
  ].filter(Boolean);
  const waiverText = htmlToPlainText(formData.waiverTemplate || '');
  const detailsText = htmlToPlainText(formData.eventDetailsMarkdown || '');
  const metrics = normalizeChallengeMetrics(formData.challengeMetrics);
  const primaryMetric = normalizePrimaryChallengeMetric(formData.primaryChallengeMetric, metrics);
  const primaryGoal = primaryMetric === 'steps'
    ? (formData.targetSteps ? `${Number(formData.targetSteps).toLocaleString('en-US')} steps` : 'Ranking only')
    : (formData.targetDistanceKm ? `${formData.targetDistanceKm} km` : 'Ranking only');

  return [
    {
      title: 'Event',
      rows: [
        { label: 'Title', value: formData.title || 'Not set' },
        { label: 'Type', value: formData.eventType || 'Not set' },
        { label: 'Categories', value: categorySummary }
      ]
    },
    {
      title: 'Schedule',
      rows: [
        { label: 'Registration', value: formatSummaryWindow(formData.registrationOpenAt, formData.registrationCloseAt) },
        { label: 'Public Posting', value: formData.publicListingAvailableAt ? formatSummaryDate(formData.publicListingAvailableAt) : 'Immediately after approval' },
        { label: 'Event Window', value: formatSummaryWindow(formData.eventStartAt, formData.eventEndAt) },
        { label: 'Virtual', value: formatSummaryWindow(formData.virtualStartAt, formData.virtualEndAt) }
      ]
    },
    {
      title: 'Location / Virtual',
      rows: [
        { label: 'Venue', value: [formData.venueName, formData.city, formData.country].filter(Boolean).join(', ') || 'Not set' },
        { label: 'Completion', value: formData.virtualCompletionMode || 'Not set' },
        { label: 'Metrics', value: metrics.join(' + ') },
        { label: 'Official ranking', value: primaryMetric },
        { label: 'Primary goal', value: primaryGoal },
        { label: 'Proof', value: (formData.proofTypesAllowed || []).join(', ') || 'Not set' }
      ]
    },
    {
      title: 'Pricing',
      rows: [
        { label: 'Mode', value: formData.feeMode === 'paid' ? formData.pricingMode : 'free' },
        { label: 'Options', value: pricingOptions },
        { label: 'Periods', value: pricingPeriodSummary }
      ]
    },
    {
      title: 'Payment',
      rows: [
        { label: 'Payee', value: formData.feeMode === 'paid' ? (formData.paymentAccountName || 'Not set') : 'Not required' },
        { label: 'QR', value: formData.feeMode === 'paid' ? (formData.paymentQrImageUrl ? 'Uploaded' : 'Missing') : 'Not required' },
        { label: 'Instructions', value: formData.paymentInstructions || 'Not set' }
      ]
    },
    {
      title: 'Rewards',
      rows: [
        { label: 'Digital', value: digitalRewards },
        { label: 'Physical', value: formData.physicalRewardsEnabled ? (physicalRewardItems.join(', ') || 'Enabled') : 'None' },
        { label: 'Delivery', value: formData.deliveryFeeEnabled ? `${formData.claimingMethod || 'delivery'} ${formatCurrencyAmount(formData.deliveryFeeAmount, currency) || ''}`.trim() : 'Not configured' }
      ]
    },
    {
      title: 'Content',
      rows: [
        { label: 'Details', value: detailsText ? `${detailsText.length} plain-text chars` : 'Not set' },
        { label: 'Waiver', value: waiverText ? `${waiverText.length} plain-text chars` : 'Not set' },
        { label: 'Media', value: mediaItems.join(', ') || 'None' }
      ]
    }
  ];
}

function getEventTypesAllowed(eventType) {
  if (eventType === 'virtual') return ['virtual'];
  if (eventType === 'onsite') return ['onsite'];
  if (eventType === 'hybrid') return ['virtual', 'onsite'];
  return [];
}

function applyEventFormData(event, formData, user) {
  const organiserNameFromUser = `${user?.firstName || ''} ${user?.lastName || ''}`.trim();
  const isVirtualMode = formData.eventType === 'virtual' || formData.eventType === 'hybrid';
  const isAccumulated = isVirtualMode && isAccumulatedChallenge(formData.virtualCompletionMode);
  // The feature flag is enforced here, not only on the form.
  //
  // It used to be read only when building form data, so it hid the Competition Metrics
  // controls while this function still wrote whatever was posted — a body with
  // challengeMetrics=steps configured a steps competition with the flag off.
  //
  // Stripping steps outright would be the wrong correction: the form's hidden inputs
  // deliberately replay an already-configured event's values so a save with the flag off
  // does not silently downgrade it. So the rule is that steps cannot be *introduced* while
  // the flag is off, and an event that already has them keeps them.
  const stepsAllowed = isStepCompetitionsEnabled() || (event.challengeMetrics || []).includes('steps');
  const requestedMetrics = normalizeChallengeMetrics(formData.challengeMetrics, { accumulated: isAccumulated });
  const challengeMetrics = stepsAllowed
    ? requestedMetrics
    : normalizeChallengeMetrics(
        requestedMetrics.filter((metric) => metric !== 'steps'),
        { accumulated: isAccumulated }
      );
  const primaryChallengeMetric = normalizePrimaryChallengeMetric(formData.primaryChallengeMetric, challengeMetrics);
  event.title = formData.title;
  event.shortTitle = formData.shortTitle || '';
  event.tagline = formData.tagline || '';
  event.faqItems = Array.isArray(formData.faqItems) ? formData.faqItems : [];
  event.organiserName = formData.organiserName || organiserNameFromUser || 'HelloRun Organizer';
  event.description = formData.description;
  event.eventDetailsMarkdown = formData.eventDetailsMarkdown || '';
  event.eventType = formData.eventType || undefined;
  event.allowGuestRegistration = Boolean(formData.allowGuestRegistration);
  event.waitlistEnabled = Boolean(formData.waitlistEnabled);
  event.waitlistOfferHours = parseWaitlistOfferHours(formData.waitlistOfferHours);
  event.kitSizeRequired = Boolean(formData.kitSizeRequired);
  event.transfersEnabled = Boolean(formData.transfersEnabled);
  event.transferRequiresApproval = Boolean(formData.transferRequiresApproval);
  event.transferDeadlineAt = parseDateSafe(formData.transferDeadlineAt);
  // Re-parsed from formData rather than from the body, which is not in scope here. The
  // existing questions are passed in so an id already carrying answers survives a rename.
  event.customQuestions = parseQuestions(formData.customQuestions, event.customQuestions);
  // Merged, not overwritten: `released` is not on the form and must survive every save.
  event.kitInventory = mergeKitInventory(formData.kitInventory, event.kitInventory);
  event.eventTypesAllowed = getEventTypesAllowed(formData.eventType);
  event.raceDistances = formData.raceDistances;
  // Neither the per-category step goal nor the capacity counter is on the form, so a plain
  // overwrite would wipe both on every unrelated save. See mergeRaceCategories.
  event.raceCategories = mergeRaceCategories(formData.raceCategories, event.raceCategories);
  event.registrationOpenAt = parseDateSafe(formData.registrationOpenAt);
  event.registrationCloseAt = parseDateSafe(formData.registrationCloseAt);
  event.publicListingAvailableAt = parseDateSafe(formData.publicListingAvailableAt);
  applyAutoEmailPromotionSettings(event, formData);
  if (formData.hasHomePromotionFields) {
    event.homeFeatured = Boolean(formData.homeFeatured);
    event.homeFeaturedRank = formData.homeFeaturedRank;
    event.homeFeaturedUntil = parseDateSafe(formData.homeFeaturedUntil);
  }
  event.eventStartAt = parseDateSafe(formData.eventStartAt);
  event.eventEndAt = parseDateSafe(formData.eventEndAt);
  event.awardingAt = parseDateSafe(formData.awardingAt);
  event.awardingVenue = formData.awardingVenue || '';
  event.awardSettings = {
    rankingBasis: formData.awardRankingBasis || 'unconfirmed',
    autoSelectTopFinishers: Boolean(formData.autoSelectTopFinishers),
    topFinisherCount: Number(event.awardSettings?.topFinisherCount || 3)
  };
  event.participationCertificateEnabled = Boolean(formData.participationCertificateEnabled);
  event.noActivityCertificateEnabled = Boolean(formData.noActivityCertificateEnabled);
  event.venueName = formData.venueName || '';
  event.venueAddress = formData.venueAddress || '';
  event.city = formData.city || '';
  event.province = formData.province || '';
  event.country = formData.country || '';
  event.geo = formData.geoLat && formData.geoLng ? { lat: Number(formData.geoLat), lng: Number(formData.geoLng) } : undefined;
  event.virtualWindow = isVirtualMode && formData.virtualStartAt && formData.virtualEndAt
    ? { startAt: parseDateSafe(formData.virtualStartAt), endAt: parseDateSafe(formData.virtualEndAt) }
    : undefined;
  event.proofTypesAllowed = isVirtualMode ? formData.proofTypesAllowed : [];
  event.virtualCompletionMode = isAccumulated ? 'accumulated_activity' : 'single_activity';
  event.challengeMetrics = isAccumulated ? challengeMetrics : ['distance'];
  event.primaryChallengeMetric = isAccumulated ? primaryChallengeMetric : 'distance';
  event.targetSteps = isAccumulated && challengeMetrics.includes('steps') ? normalizeTargetSteps(formData.targetSteps) : null;
  event.targetDistanceKm = isAccumulated && challengeMetrics.includes('distance') ? formData.targetDistanceKm : null;
  event.minimumActivityDistanceKm = null;
  event.acceptedRunTypes = isAccumulated ? formData.acceptedRunTypes : [];
  event.finalSubmissionDeadlineAt = isAccumulated
    ? resolveFinalSubmissionDeadline(formData)
    : null;
  event.milestoneDistancesKm = [];
  event.recognitionMode = isAccumulated ? formData.recognitionMode : 'completion_only';
  event.leaderboardMode = isAccumulated ? formData.leaderboardMode : 'finishers';
  event.feeMode = formData.feeMode === 'paid' ? 'paid' : 'free';
  event.feeAmount = event.feeMode === 'paid' ? formData.feeAmount : null;
  event.feeCurrency = formData.feeCurrency || 'PHP';
  event.paymentQrImageUrl = formData.paymentQrImageUrl || '';
  event.paymentQrImageKey = formData.paymentQrImageKey || '';
  event.paymentAccountName = formData.paymentAccountName || '';
  event.paymentInstructions = formData.paymentInstructions || '';
  event.digitalBadgeEnabled = Boolean(formData.digitalBadgeEnabled);
  event.digitalCertificateEnabled = formData.digitalCertificateEnabled !== false;
  event.leaderboardRecognitionEnabled = formData.leaderboardRecognitionEnabled !== false;
  event.submissionReviewMode = normalizeSubmissionReviewMode(formData.submissionReviewMode);
  event.leaderboardSettings = normalizeLeaderboardSettings(formData.leaderboardSettings || {}, {
    virtualCompletionMode: event.virtualCompletionMode,
    primaryChallengeMetric: event.primaryChallengeMetric,
    leaderboardRecognitionEnabled: event.leaderboardRecognitionEnabled
  });
  event.physicalRewardsEnabled = Boolean(formData.physicalRewardsEnabled);
  event.physicalRewardMedalEnabled = event.physicalRewardsEnabled ? Boolean(formData.physicalRewardMedalEnabled) : false;
  event.physicalRewardMedalAmount = event.physicalRewardsEnabled && event.physicalRewardMedalEnabled ? formData.physicalRewardMedalAmount : null;
  event.physicalRewardShirtEnabled = event.physicalRewardsEnabled ? Boolean(formData.physicalRewardShirtEnabled) : false;
  event.physicalRewardShirtAmount = event.physicalRewardsEnabled && event.physicalRewardShirtEnabled ? formData.physicalRewardShirtAmount : null;
  event.physicalRewardPatchEnabled = event.physicalRewardsEnabled ? Boolean(formData.physicalRewardPatchEnabled) : false;
  event.physicalRewardPatchAmount = event.physicalRewardsEnabled && event.physicalRewardPatchEnabled ? formData.physicalRewardPatchAmount : null;
  event.physicalRewardTowelEnabled = event.physicalRewardsEnabled ? Boolean(formData.physicalRewardTowelEnabled) : false;
  event.physicalRewardTowelAmount = event.physicalRewardsEnabled && event.physicalRewardTowelEnabled ? formData.physicalRewardTowelAmount : null;
  event.physicalRewardFinisherKitEnabled = event.physicalRewardsEnabled ? Boolean(formData.physicalRewardFinisherKitEnabled) : false;
  event.physicalRewardFinisherKitAmount = event.physicalRewardsEnabled && event.physicalRewardFinisherKitEnabled ? formData.physicalRewardFinisherKitAmount : null;
  event.physicalRewardOtherItems = event.physicalRewardsEnabled ? formData.physicalRewardOtherItems || [] : [];
  event.physicalRewardsDescription = formData.physicalRewardsEnabled ? formData.physicalRewardsDescription || '' : '';
  event.physicalRewardsClaimingNotes = formData.physicalRewardsEnabled ? formData.physicalRewardsClaimingNotes || '' : '';
  event.pricingMode = formData.feeMode === 'free' ? 'free' : normalizePricingMode(formData.pricingMode, formData.feeMode);
  event.distancePricing = event.feeMode === 'paid' ? (formData.distancePricing || []) : [];
  event.pricingPeriods = event.feeMode === 'paid' && event.pricingMode === 'distance_based_period'
    ? (formData.pricingPeriods || []).map((period) => ({
      label: period.label,
      code: period.code,
      startAt: parseDateSafe(period.startAt),
      endAt: parseDateSafe(period.endAt)
    }))
    : [];
  event.customizedOptions = event.feeMode === 'paid' ? (formData.customizedOptions || []) : [];
  event.suggestedEventFee = calculateSuggestedEventFee(formData);
  event.finalEventFee = formData.finalEventFee !== null ? formData.finalEventFee : (event.suggestedEventFee || null);
  event.registrationPackages = keepPackageShippingSettings(formData.registrationPackages || [], event.registrationPackages);
  event.deliveryFeeEnabled = Boolean(formData.deliveryFeeEnabled);
  event.deliveryFeeAmount = event.deliveryFeeEnabled ? formData.deliveryFeeAmount : null;
  event.deliveryFeeDescription = event.deliveryFeeEnabled ? formData.deliveryFeeDescription || '' : '';
  event.requiresDeliveryAddress = event.deliveryFeeEnabled ? Boolean(formData.requiresDeliveryAddress) : false;
  event.requiresPhilippineDeliveryAddress = event.deliveryFeeEnabled ? Boolean(formData.requiresPhilippineDeliveryAddress) : false;
  event.internationalRunnersAllowed = formData.internationalRunnersAllowed !== false;
  event.claimingMethod = normalizeClaimingMethod(formData.claimingMethod);
  if (formData.specialRewardBenefitsSubmitted !== false) {
    event.specialRewardBenefits = formData.specialRewardBenefits || [];
  }
  if (formData.finisherMerchandiseSubmitted !== false && formData.finisherMerchandise) {
    applyFinisherMerchandise(event, formData.finisherMerchandise);
  }
  event.bannerImageUrl = formData.bannerImageUrl || '';
  event.logoUrl = formData.logoUrl || '';
  event.posterImageUrl = formData.posterImageUrl || '';
  event.galleryImageUrls = Array.isArray(formData.galleryImageUrls) ? formData.galleryImageUrls : [];

  const normalizedWaiverTemplate = sanitizeWaiverTemplate(formData.waiverTemplate);
  const previousWaiverTemplate = sanitizeWaiverTemplate(event.waiverTemplate || DEFAULT_WAIVER_TEMPLATE);
  if (previousWaiverTemplate !== normalizedWaiverTemplate) event.waiverVersion = Number(event.waiverVersion || 1) + 1;
  else if (!event.waiverVersion) event.waiverVersion = 1;
  event.waiverTemplate = normalizedWaiverTemplate;
}

function applyAutoEmailPromotionSettings(event, formData) {
  const enabled = Boolean(formData.autoEmailPromotionEnabled);
  const terminalStatuses = new Set(['completed', 'partial']);
  const currentStatus = String(event.autoEmailPromotionStatus || 'disabled');

  event.autoEmailPromotionEnabled = enabled;
  event.autoEmailPromotionScheduledAt = enabled
    ? (parseDateSafe(formData.publicListingAvailableAt) || new Date())
    : null;

  if (!enabled) {
    if (!terminalStatuses.has(currentStatus)) event.autoEmailPromotionStatus = 'disabled';
    return;
  }

  if (!terminalStatuses.has(currentStatus) && currentStatus !== 'sending') {
    event.autoEmailPromotionStatus = 'pending';
    event.autoEmailPromotionClaimedAt = null;
    event.autoEmailPromotionLastError = '';
  }
}

function getPublishReadinessErrors(event) {
  const formData = getCreateEventFormDataFromEvent(event);
  formData.actionType = 'publish';
  const errors = validateCreateEventForm(formData);
  return Object.values(errors);
}

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

async function generateUniqueSlug(title) {
  const base = slugify(title) || 'event';
  let candidate = base;
  let counter = 2;
  while (await Event.exists({ slug: candidate })) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

module.exports = {
  KIT_SIZES,
  mergeRaceCategories,
  parseKitInventoryFields,
  mergeKitInventory,
  countries,
  DEFAULT_WAIVER_TEMPLATE,
  MAX_GALLERY_IMAGES,
  applyEventFormData,
  formatDateForInput,
  generateUniqueSlug,
  getCreateEventFormData,
  getCreateEventFormDataFromEvent,
  getEventTypesAllowed,
  getEventReadinessChecklist,
  getEventReviewSummary,
  getPublishReadinessErrors,
  parseDateSafe,
  validateCreateEventForm,
  validateRewardPricingConsistency,
  sanitizeWaiverTemplate
};
