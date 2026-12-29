const { roundKm } = require('../utils/round-distance');
const Event = require('../models/Event');
const logger = require('../utils/logger');
const Registration = require('../models/Registration');
const Submission = require('../models/Submission');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const mongoose = require('mongoose');
const { getPostgresClient } = require('../db/postgres');
const { syncRegistrationPaymentShadow } = require('./registration-payment-shadow.service');
const {
  findActiveEventBadgeDefinitions,
  findActiveGlobalBadgeDefinitions,
  upsertBadgeDefinition
} = require('./badge-definition.service');
const { logBadgeAudit } = require('./badge-audit.service');
const { resolveBadgeImageUrl } = require('../utils/badge-artwork');
const { notifyBadgeEarned } = require('./badge-notification.service');
const {
  generateDefaultEventBadges,
  resolveAppUserId,
  resolveEventCore
} = require('./event-badge.service');
const { checkBadgeRequirement, hasRevokedBadge } = require('./achievement.service');
const { isAccumulatedChallenge, resolveChallengeConfig } = require('../utils/challenge-metrics');
const { normalizeBadgeDistanceLabel } = require('../utils/badge-normalization');
const { resolveAccumulatedTargetDistanceKm } = require('./accumulated-target.service');
const { ACTIVE_QUEST_SERIES_KEY } = require('../config/active-quest');

const GLOBAL_DISTANCE_MILESTONES_KM = [5, 50, 100, 500, 1000];
const COMPLETION_UNMET_REVOKE_REASON = 'Verified distance fell below the selected goal.';

async function refreshAccumulatedChallengeProgress(registrationOrId, options = {}) {
  if (!process.env.DATABASE_URL) return null;

  const registration = await resolveRegistration(registrationOrId);
  if (!registration?._id || registration.status !== 'confirmed') return null;

  const event = await Event.findById(registration.eventId);
  if (!isEligibleChallengeEvent(event)) return null;

  const sql = options.sql || getPostgresClient();
  await generateDefaultEventBadges(event, {
    performedBy: options.performedBy || event.approvedBy || event.organizerId,
    sql
  });

  const context = await buildProgressContext({ registration, event, sql });
  if (!context) return null;

  const progressRows = await upsertChallengeProgressRows(context, { sql });
  const revoked = await revokeUnmetChallengeBadges(context, { sql });
  const awards = await awardCompletedChallengeBadges(context, {
    sql,
    performedBy: options.performedBy || null
  });
  const selectedCategoryRevoked = await revokeInvalidActiveQuestCategoryBadges(context, {
    sql,
    performedBy: options.performedBy || null
  });
  const selectedCategoryAwards = options.finalReviewComplete === true
    ? await awardCompletedActiveQuestCategoryBadge(context, {
        sql,
        performedBy: options.performedBy || null
      })
    : [];
  const completionRevoked = await revokeUnmetCompletionBadges(context, {
    sql,
    performedBy: options.performedBy || null
  });
  const completionAwards = options.finalReviewComplete === true
    ? await awardCompletionBadges(context, { sql, performedBy: options.performedBy || null })
    : [];

  return {
    progressRows,
    awards: [...awards, ...selectedCategoryAwards, ...completionAwards],
    revoked: [...revoked, ...selectedCategoryRevoked, ...completionRevoked],
    currentValue: context.currentValue,
    targetValue: context.eventTargetValue,
    progressPercent: context.eventProgressPercent
  };
}

async function getRunnerBadgeProgress(mongoUserId, options = {}) {
  if (!process.env.DATABASE_URL) return [];

  const sql = options.sql || getPostgresClient();
  const limit = clampInt(options.limit, 1, 100, 30);
  const rows = await sql`
    SELECT
      bp.id AS badge_progress_id,
      bp.current_value,
      bp.target_value,
      bp.progress_percent,
      bp.last_calculated_at,
      bp.event_core_id,
      bp.mongo_event_id,
      bd.id AS badge_definition_id,
      bd.badge_code,
      bd.name,
      bd.description,
      bd.badge_type,
      bd.requirement_type,
      eb.badge_name_override,
      eb.badge_description_override,
      eb.badge_image_url,
      bd.image_url AS definition_image_url
    FROM badge_progress bp
    JOIN badge_definitions bd ON bd.id = bp.badge_definition_id
    LEFT JOIN event_badges eb
      ON eb.event_core_id = bp.event_core_id
      AND eb.badge_definition_id = bp.badge_definition_id
    WHERE bp.mongo_user_id = ${String(mongoUserId)}
    ORDER BY bp.last_calculated_at DESC, bp.progress_percent DESC
    LIMIT ${limit}
  `;

  return rows.map((row) => ({
    badgeProgressId: String(row.badge_progress_id || ''),
    badgeDefinitionId: String(row.badge_definition_id || ''),
    badgeCode: row.badge_code || '',
    name: row.badge_name_override || row.name || '',
    description: row.badge_description_override || row.description || '',
    imageUrl: resolveBadgeImageUrl(row),
    badgeType: row.badge_type || '',
    requirementType: row.requirement_type || '',
    eventCoreId: String(row.event_core_id || ''),
    mongoEventId: row.mongo_event_id || '',
    currentValue: Number(row.current_value || 0),
    targetValue: Number(row.target_value || 0),
    progressPercent: Number(row.progress_percent || 0),
    lastCalculatedAt: row.last_calculated_at || null
  }));
}

// Marker on revoke_reason so a shortfall-driven revocation can be told apart from a
// deliberate admin one. awardCompletedGlobalDistanceBadges skips any badge with a revoked
// row for good (the anti-gaming guard), so only rows carrying this exact reason are ever
// restored, and only when the lifetime total meets the milestone again.
const GLOBAL_DISTANCE_UNMET_REVOKE_REASON = 'Verified lifetime distance fell below this milestone after an organizer correction.';

/**
 * Recomputes lifetime approved distance and awards milestones reached.
 *
 * `options.revokeUnmet` additionally revokes auto-awarded milestones the total no longer
 * reaches. It is opt-in: only an organizer correction can lower an approved total, and
 * ordinary review flows must not start revoking badges they never used to touch.
 */
async function refreshGlobalDistanceMilestoneProgress(mongoUserId, options = {}) {
  if (!process.env.DATABASE_URL) return null;

  const safeMongoUserId = String(mongoUserId || '').trim();
  if (!safeMongoUserId) return null;

  const sql = options.sql || getPostgresClient();
  const runnerUserId = await resolveAppUserId(safeMongoUserId, { sql });
  if (!runnerUserId) return null;

  await ensureGlobalDistanceMilestoneBadges({ sql });
  const currentValue = await sumApprovedLifetimeDistanceKm(safeMongoUserId);
  const context = {
    runnerUserId,
    eventCoreId: null,
    registrationId: null,
    submissionId: null,
    mongoUserId: safeMongoUserId,
    mongoEventId: '',
    mongoRegistrationId: '',
    mongoSubmissionId: '',
    currentValue,
    approvedDistanceKm: currentValue,
    resultStatus: currentValue > 0 ? 'approved' : ''
  };

  const progressRows = await upsertGlobalDistanceProgressRows(context, { sql });
  const revoked = options.revokeUnmet
    ? await revokeUnmetGlobalDistanceBadges(context, { sql, performedBy: options.performedBy || null })
    : [];
  const awards = await awardCompletedGlobalDistanceBadges(context, {
    sql,
    performedBy: options.performedBy || null
  });

  return { progressRows, awards, revoked, currentValue };
}

function refreshGlobalDistanceMilestoneProgressInBackground(mongoUserId, options = {}) {
  refreshGlobalDistanceMilestoneProgress(mongoUserId, options).catch((error) => {
    logger.error('Global distance badge progress refresh failed:', {
      mongoUserId: String(mongoUserId || ''),
      error: error.message
    });
  });
}

async function buildProgressContext({ registration, event, sql }) {
  const [eventCore, runnerUserId, approvedTotals] = await Promise.all([
    resolveEventCore(event, { sql }),
    resolveAppUserId(registration.userId, { sql }),
    sumApprovedChallengeMetrics(registration._id)
  ]);
  if (!eventCore?.id || !runnerUserId) return null;

  let registrationRow = await findRegistrationRow(registration._id, { sql });
  if (!registrationRow) {
    await syncRegistrationPaymentShadow(registration, { sql, operation: 'live_sync' });
    registrationRow = await findRegistrationRow(registration._id, { sql });
  }
  if (!registrationRow?.id) return null;

  const challengeConfig = resolveChallengeConfig(event);
  const approvedDistanceKm = approvedTotals.distanceKm;
  const approvedSteps = approvedTotals.steps;
  const selectedTargetDistanceKm = resolveAccumulatedTargetDistanceKm(registration, event);
  const eventTargetDistanceKm = selectedTargetDistanceKm || Number(event.targetDistanceKm || 0);
  const eventTargetValue = challengeConfig.primaryMetric === 'steps'
    ? Number(challengeConfig.targetSteps || 0)
    : eventTargetDistanceKm;
  const currentValue = challengeConfig.primaryMetric === 'steps' ? approvedSteps : approvedDistanceKm;
  const eventProgressPercent = calculateProgressPercent(currentValue, eventTargetValue);

  return {
    runnerUserId,
    eventCoreId: eventCore.id,
    registrationId: registrationRow.id,
    submissionId: null,
    mongoUserId: String(registration.userId),
    mongoEventId: String(registration.eventId),
    mongoRegistrationId: String(registration._id),
    mongoSubmissionId: '',
    currentValue,
    approvedDistanceKm,
    approvedSteps,
    primaryMetric: challengeConfig.primaryMetric,
    eventTargetDistanceKm,
    selectedTargetDistanceKm,
    selectedRaceDistance: resolveSelectedRaceDistance(registration, event, selectedTargetDistanceKm),
    participationMode: String(registration.participationMode || ''),
    eventSeriesKey: String(event.seriesKey || ''),
    eventTargetSteps: challengeConfig.targetSteps,
    eventTargetValue,
    eventProgressPercent,
    resultStatus: currentValue > 0 ? 'approved' : ''
  };
}

async function upsertChallengeProgressRows(context, options = {}) {
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveEventBadgeDefinitions(context.eventCoreId, ['challenge_progress'], { sql });
  const rows = [];

  for (const badge of badges) {
    const targetValue = Number(
      badge.requirement_value?.completionMetric === 'steps'
        ? badge.requirement_value?.targetSteps
        : badge.requirement_value?.targetDistanceKm
    );
    if (!targetValue || targetValue <= 0) continue;
    const progressPercent = calculateProgressPercent(context.currentValue, targetValue);
    const result = await sql`
      INSERT INTO badge_progress (
        runner_user_id,
        badge_definition_id,
        event_core_id,
        registration_id,
        mongo_user_id,
        mongo_event_id,
        mongo_registration_id,
        current_value,
        target_value,
        progress_percent,
        last_calculated_at
      )
      VALUES (
        ${context.runnerUserId},
        ${badge.id},
        ${context.eventCoreId},
        ${context.registrationId},
        ${context.mongoUserId},
        ${context.mongoEventId},
        ${context.mongoRegistrationId},
        ${context.currentValue},
        ${targetValue},
        ${progressPercent},
        NOW()
      )
      ON CONFLICT (runner_user_id, badge_definition_id, event_core_id)
      DO UPDATE SET
        registration_id = EXCLUDED.registration_id,
        mongo_user_id = EXCLUDED.mongo_user_id,
        mongo_event_id = EXCLUDED.mongo_event_id,
        mongo_registration_id = EXCLUDED.mongo_registration_id,
        current_value = EXCLUDED.current_value,
        target_value = EXCLUDED.target_value,
        progress_percent = EXCLUDED.progress_percent,
        last_calculated_at = NOW()
      RETURNING *
    `;
    if (result[0]) rows.push(result[0]);
  }

  return rows;
}

async function upsertGlobalDistanceProgressRows(context, options = {}) {
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveGlobalBadgeDefinitions(['global_distance'], { sql });
  const rows = [];

  for (const badge of badges) {
    const targetValue = Number(badge.requirement_value?.distanceKm || 0);
    if (!targetValue || targetValue <= 0) continue;
    const progressPercent = calculateProgressPercent(context.currentValue, targetValue);
    const result = await sql`
      INSERT INTO badge_progress (
        runner_user_id,
        badge_definition_id,
        event_core_id,
        registration_id,
        mongo_user_id,
        mongo_event_id,
        mongo_registration_id,
        current_value,
        target_value,
        progress_percent,
        last_calculated_at
      )
      VALUES (
        ${context.runnerUserId},
        ${badge.id},
        null,
        null,
        ${context.mongoUserId},
        '',
        '',
        ${context.currentValue},
        ${targetValue},
        ${progressPercent},
        NOW()
      )
      ON CONFLICT (runner_user_id, badge_definition_id)
      WHERE event_core_id IS NULL
      DO UPDATE SET
        mongo_user_id = EXCLUDED.mongo_user_id,
        current_value = EXCLUDED.current_value,
        target_value = EXCLUDED.target_value,
        progress_percent = EXCLUDED.progress_percent,
        last_calculated_at = NOW()
      RETURNING *
    `;
    if (result[0]) rows.push(result[0]);
  }

  return rows;
}

async function awardCompletedChallengeBadges(context, options = {}) {
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveEventBadgeDefinitions(context.eventCoreId, ['challenge_progress'], { sql });
  const awarded = [];
  const awardedByAppUserId = await resolveAppUserId(options.performedBy, { sql });

  for (const badge of badges) {
    if (!checkBadgeRequirement(badge, context)) continue;
    const restoredRows = await sql`
      UPDATE user_badges
      SET verification_status = 'verified',
          revoke_reason = null,
          earned_at = NOW(),
          updated_at = NOW()
      WHERE runner_user_id = ${context.runnerUserId}
        AND badge_definition_id = ${badge.id}
        AND event_core_id = ${context.eventCoreId}
        AND verification_status = 'revoked'
        AND source = 'system_auto_award'
        AND revoke_reason = 'Verified challenge total fell below this milestone.'
      RETURNING *
    `;
    if (restoredRows[0]) {
      awarded.push(restoredRows[0]);
      continue;
    }
    if (await hasRevokedBadge({
      runnerUserId: context.runnerUserId,
      badgeDefinitionId: badge.id,
      eventCoreId: context.eventCoreId,
      sql
    })) {
      continue;
    }

    const rows = await sql`
      INSERT INTO user_badges (
        runner_user_id,
        badge_definition_id,
        event_core_id,
        registration_id,
        submission_id,
        mongo_user_id,
        mongo_event_id,
        mongo_registration_id,
        mongo_submission_id,
        verification_status,
        source,
        awarded_by
      )
      VALUES (
        ${context.runnerUserId},
        ${badge.id},
        ${context.eventCoreId},
        ${context.registrationId},
        null,
        ${context.mongoUserId},
        ${context.mongoEventId},
        ${context.mongoRegistrationId},
        '',
        'verified',
        'system_auto_award',
        ${awardedByAppUserId || null}
      )
      ON CONFLICT (runner_user_id, badge_definition_id, event_core_id)
      WHERE verification_status != 'revoked'
      DO NOTHING
      RETURNING *
    `;

    const userBadge = rows[0];
    if (!userBadge) continue;

    await logBadgeAudit({
      badgeDefinitionId: badge.id,
      userBadgeId: userBadge.id,
      eventCoreId: context.eventCoreId,
      runnerUserId: context.runnerUserId,
      action: 'badge_awarded',
      performedBy: awardedByAppUserId,
      metadata: {
        requirementType: badge.requirement_type,
        currentValue: context.currentValue,
        targetValue: badge.requirement_value?.targetSteps || badge.requirement_value?.targetDistanceKm || 0,
        mongoUserId: context.mongoUserId,
        mongoEventId: context.mongoEventId,
        mongoRegistrationId: context.mongoRegistrationId
      }
    }, { sql });

    await notifyBadgeEarned(context.mongoUserId, {
      ...badge,
      ...userBadge,
      name: badge.badge_name_override || badge.name,
      user_badge_id: userBadge.id
    });
    awarded.push(userBadge);
  }

  return awarded;
}

const ACTIVE_QUEST_CATEGORY_UNMET_REVOKE_REASON =
  'Verified Active Quest distance no longer meets the selected category after review.';

function resolveSelectedRaceDistance(registration = {}, event = {}, targetDistanceKm = 0) {
  const explicit = registration.pricingSnapshot?.raceDistance || registration.raceDistance;
  if (normalizeBadgeDistanceLabel(explicit)) return normalizeBadgeDistanceLabel(explicit);
  const categoryId = String(registration.pricingSnapshot?.raceCategoryId || '').trim();
  const category = (event.raceCategories || []).find((item) => String(item?.categoryId || '').trim() === categoryId);
  const categoryLabel = category?.distanceLabel || (category?.distanceKm ? `${category.distanceKm}K` : '');
  return normalizeBadgeDistanceLabel(categoryLabel || (targetDistanceKm > 0 ? `${targetDistanceKm}K` : ''));
}

function isActiveQuestCategoryBadgeEligible(context, badge) {
  return context?.eventSeriesKey === ACTIVE_QUEST_SERIES_KEY &&
    Number(context.selectedTargetDistanceKm || 0) > 0 &&
    Number(context.approvedDistanceKm || 0) >= Number(context.selectedTargetDistanceKm) &&
    normalizeBadgeDistanceLabel(badge?.requirement_value?.raceDistance) ===
      normalizeBadgeDistanceLabel(context.selectedRaceDistance);
}

async function awardCompletedActiveQuestCategoryBadge(context, options = {}) {
  if (context.eventSeriesKey !== ACTIVE_QUEST_SERIES_KEY) return [];
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveEventBadgeDefinitions(context.eventCoreId, ['distance_completed'], { sql });
  const badge = badges.find((item) => isActiveQuestCategoryBadgeEligible(context, item));
  if (!badge) return [];

  return awardFinalReviewBadge(context, badge, {
    sql,
    performedBy: options.performedBy,
    restoreReason: ACTIVE_QUEST_CATEGORY_UNMET_REVOKE_REASON
  });
}

/**
 * Finisher, selected-distance and mode badges for accumulated distance events other than
 * Active Quest, which has its own category rule above. They need the selected goal to be met.
 */
function isCompletionBadgeEligible(context, badge) {
  const target = Number(context?.selectedTargetDistanceKm || 0);
  if (context?.eventSeriesKey === ACTIVE_QUEST_SERIES_KEY || context?.primaryMetric !== 'distance') return false;
  if (!target || Number(context.approvedDistanceKm || 0) < target) return false;

  const requirement = badge?.requirement_value || {};
  if (badge?.requirement_type === 'result_approved') return true;
  if (badge?.requirement_type === 'distance_completed') {
    return normalizeBadgeDistanceLabel(requirement.raceDistance) === normalizeBadgeDistanceLabel(context.selectedRaceDistance);
  }
  if (badge?.requirement_type === 'mode_completed') {
    return String(requirement.mode || '') === context.participationMode;
  }
  return false;
}

const COMPLETION_REQUIREMENT_TYPES = ['result_approved', 'distance_completed', 'mode_completed'];

async function awardCompletionBadges(context, options = {}) {
  if (context.eventSeriesKey === ACTIVE_QUEST_SERIES_KEY) return [];
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveEventBadgeDefinitions(context.eventCoreId, COMPLETION_REQUIREMENT_TYPES, { sql });
  const awarded = [];

  for (const badge of badges.filter((item) => isCompletionBadgeEligible(context, item))) {
    awarded.push(...await awardFinalReviewBadge(context, badge, {
      sql,
      performedBy: options.performedBy,
      restoreReason: COMPLETION_UNMET_REVOKE_REASON,
      // A badge an admin revoked stays revoked.
      respectRevocation: true
    }));
  }
  return awarded;
}

async function revokeUnmetCompletionBadges(context, options = {}) {
  if (context.eventSeriesKey === ACTIVE_QUEST_SERIES_KEY || context.primaryMetric !== 'distance') return [];
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveEventBadgeDefinitions(context.eventCoreId, COMPLETION_REQUIREMENT_TYPES, { sql });
  const unmetIds = badges.filter((badge) => !isCompletionBadgeEligible(context, badge)).map((badge) => badge.id);
  if (!unmetIds.length) return [];

  const revoked = await sql`
    UPDATE user_badges
    SET verification_status = 'revoked',
        revoke_reason = ${COMPLETION_UNMET_REVOKE_REASON},
        is_featured = false,
        updated_at = NOW()
    WHERE runner_user_id = ${context.runnerUserId}
      AND event_core_id = ${context.eventCoreId}
      AND badge_definition_id = ANY(${unmetIds})
      AND verification_status = 'verified'
      AND source = 'system_auto_award'
    RETURNING *
  `;
  const performedBy = await resolveAppUserId(options.performedBy, { sql });
  for (const row of revoked) {
    await logBadgeAudit({
      badgeDefinitionId: row.badge_definition_id,
      userBadgeId: row.id,
      eventCoreId: context.eventCoreId,
      runnerUserId: context.runnerUserId,
      action: 'badge_revoked',
      performedBy,
      reason: COMPLETION_UNMET_REVOKE_REASON,
      metadata: {
        approvedDistanceKm: context.approvedDistanceKm,
        targetDistanceKm: context.selectedTargetDistanceKm,
        mongoRegistrationId: context.mongoRegistrationId
      }
    }, { sql });
  }
  return revoked;
}

async function awardFinalReviewBadge(context, badge, options = {}) {
  const { sql, restoreReason } = options;
  const awardedByAppUserId = await resolveAppUserId(options.performedBy, { sql });
  const restoredRows = await sql`
    UPDATE user_badges
    SET verification_status = 'verified',
        revoke_reason = null,
        earned_at = NOW(),
        updated_at = NOW()
    WHERE runner_user_id = ${context.runnerUserId}
      AND badge_definition_id = ${badge.id}
      AND event_core_id = ${context.eventCoreId}
      AND verification_status = 'revoked'
      AND source = 'system_auto_award'
      AND revoke_reason = ${restoreReason}
    RETURNING *
  `;
  let userBadge = restoredRows[0] || null;
  let action = 'badge_restored';
  if (!userBadge) {
    if (options.respectRevocation && await hasRevokedBadge({
      runnerUserId: context.runnerUserId,
      badgeDefinitionId: badge.id,
      eventCoreId: context.eventCoreId,
      sql
    })) {
      return [];
    }
    const rows = await sql`
      INSERT INTO user_badges (
        runner_user_id, badge_definition_id, event_core_id, registration_id,
        submission_id, mongo_user_id, mongo_event_id, mongo_registration_id,
        mongo_submission_id, verification_status, source, awarded_by
      ) VALUES (
        ${context.runnerUserId}, ${badge.id}, ${context.eventCoreId}, ${context.registrationId},
        null, ${context.mongoUserId}, ${context.mongoEventId}, ${context.mongoRegistrationId},
        '', 'verified', 'system_auto_award', ${awardedByAppUserId || null}
      )
      ON CONFLICT (runner_user_id, badge_definition_id, event_core_id)
      WHERE verification_status != 'revoked'
      DO NOTHING
      RETURNING *
    `;
    userBadge = rows[0] || null;
    action = 'badge_awarded';
  }
  if (!userBadge) return [];

  await logBadgeAudit({
    badgeDefinitionId: badge.id,
    userBadgeId: userBadge.id,
    eventCoreId: context.eventCoreId,
    runnerUserId: context.runnerUserId,
    action,
    performedBy: awardedByAppUserId,
    metadata: {
      requirementType: badge.requirement_type,
      selectedCategory: context.selectedRaceDistance,
      approvedDistanceKm: context.approvedDistanceKm,
      targetDistanceKm: context.selectedTargetDistanceKm,
      mongoRegistrationId: context.mongoRegistrationId
    }
  }, { sql });
  await notifyBadgeEarned(context.mongoUserId, {
    ...badge,
    ...userBadge,
    name: badge.badge_name_override || badge.name,
    user_badge_id: userBadge.id
  });
  return [userBadge];
}

async function revokeInvalidActiveQuestCategoryBadges(context, options = {}) {
  if (context.eventSeriesKey !== ACTIVE_QUEST_SERIES_KEY) return [];
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveEventBadgeDefinitions(context.eventCoreId, ['distance_completed'], { sql });
  const allowedId = badges.find((item) => isActiveQuestCategoryBadgeEligible(context, item))?.id || null;
  const invalidIds = badges.map((badge) => badge.id).filter((id) => String(id) !== String(allowedId || ''));
  if (!invalidIds.length) return [];

  const revoked = await sql`
    UPDATE user_badges
    SET verification_status = 'revoked',
        revoke_reason = ${ACTIVE_QUEST_CATEGORY_UNMET_REVOKE_REASON},
        is_featured = false,
        updated_at = NOW()
    WHERE runner_user_id = ${context.runnerUserId}
      AND event_core_id = ${context.eventCoreId}
      AND badge_definition_id = ANY(${invalidIds})
      AND verification_status = 'verified'
      AND source = 'system_auto_award'
    RETURNING *
  `;
  const performedBy = await resolveAppUserId(options.performedBy, { sql });
  for (const row of revoked) {
    await logBadgeAudit({
      badgeDefinitionId: row.badge_definition_id,
      userBadgeId: row.id,
      eventCoreId: context.eventCoreId,
      runnerUserId: context.runnerUserId,
      action: 'badge_revoked',
      performedBy,
      reason: ACTIVE_QUEST_CATEGORY_UNMET_REVOKE_REASON,
      metadata: {
        selectedCategory: context.selectedRaceDistance,
        approvedDistanceKm: context.approvedDistanceKm,
        targetDistanceKm: context.selectedTargetDistanceKm,
        mongoRegistrationId: context.mongoRegistrationId
      }
    }, { sql });
  }
  return revoked;
}

async function revokeUnmetChallengeBadges(context, options = {}) {
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveEventBadgeDefinitions(context.eventCoreId, ['challenge_progress'], { sql });
  const unmetIds = badges
    .filter((badge) => !checkBadgeRequirement(badge, context))
    .map((badge) => badge.id);
  if (!unmetIds.length) return [];

  return sql`
    UPDATE user_badges
    SET verification_status = 'revoked',
        revoke_reason = 'Verified challenge total fell below this milestone.',
        is_featured = false,
        updated_at = NOW()
    WHERE runner_user_id = ${context.runnerUserId}
      AND event_core_id = ${context.eventCoreId}
      AND badge_definition_id = ANY(${unmetIds})
      AND verification_status = 'verified'
      AND source = 'system_auto_award'
    RETURNING *
  `;
}

async function revokeUnmetGlobalDistanceBadges(context, options = {}) {
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveGlobalBadgeDefinitions(['global_distance'], { sql });
  const unmetIds = badges
    .filter((badge) => !checkBadgeRequirement(badge, context))
    .map((badge) => badge.id);
  if (!unmetIds.length) return [];

  const revoked = await sql`
    UPDATE user_badges
    SET verification_status = 'revoked',
        revoke_reason = ${GLOBAL_DISTANCE_UNMET_REVOKE_REASON},
        is_featured = false,
        updated_at = NOW()
    WHERE runner_user_id = ${context.runnerUserId}
      AND event_core_id IS NULL
      AND badge_definition_id = ANY(${unmetIds})
      AND verification_status = 'verified'
      AND source = 'system_auto_award'
    RETURNING *
  `;

  const performedBy = await resolveAppUserId(options.performedBy, { sql });
  for (const row of revoked) {
    await logBadgeAudit({
      badgeDefinitionId: row.badge_definition_id,
      userBadgeId: row.id,
      eventCoreId: null,
      runnerUserId: context.runnerUserId,
      action: 'badge_revoked',
      performedBy,
      reason: GLOBAL_DISTANCE_UNMET_REVOKE_REASON,
      metadata: {
        currentValue: context.currentValue,
        mongoUserId: context.mongoUserId
      }
    }, { sql });
  }
  return revoked;
}

async function awardCompletedGlobalDistanceBadges(context, options = {}) {
  const sql = options.sql || getPostgresClient();
  const badges = await findActiveGlobalBadgeDefinitions(['global_distance'], { sql });
  const awarded = [];
  const awardedByAppUserId = await resolveAppUserId(options.performedBy, { sql });

  for (const badge of badges) {
    if (!checkBadgeRequirement(badge, context)) continue;

    const restoredRows = await sql`
      UPDATE user_badges
      SET verification_status = 'verified',
          revoke_reason = null,
          updated_at = NOW()
      WHERE runner_user_id = ${context.runnerUserId}
        AND badge_definition_id = ${badge.id}
        AND event_core_id IS NULL
        AND verification_status = 'revoked'
        AND source = 'system_auto_award'
        AND revoke_reason = ${GLOBAL_DISTANCE_UNMET_REVOKE_REASON}
      RETURNING *
    `;
    if (restoredRows[0]) {
      await logBadgeAudit({
        badgeDefinitionId: badge.id,
        userBadgeId: restoredRows[0].id,
        eventCoreId: null,
        runnerUserId: context.runnerUserId,
        action: 'badge_restored',
        performedBy: awardedByAppUserId,
        reason: 'Verified lifetime distance reached this milestone again.',
        metadata: { currentValue: context.currentValue, mongoUserId: context.mongoUserId }
      }, { sql });
      awarded.push(restoredRows[0]);
      continue;
    }

    if (await hasRevokedGlobalBadge({
      runnerUserId: context.runnerUserId,
      badgeDefinitionId: badge.id,
      sql
    })) {
      continue;
    }

    const rows = await sql`
      INSERT INTO user_badges (
        runner_user_id,
        badge_definition_id,
        event_core_id,
        registration_id,
        submission_id,
        mongo_user_id,
        mongo_event_id,
        mongo_registration_id,
        mongo_submission_id,
        verification_status,
        source,
        awarded_by
      )
      VALUES (
        ${context.runnerUserId},
        ${badge.id},
        null,
        null,
        null,
        ${context.mongoUserId},
        '',
        '',
        '',
        'verified',
        'system_auto_award',
        ${awardedByAppUserId || null}
      )
      ON CONFLICT (runner_user_id, badge_definition_id)
      WHERE event_core_id IS NULL AND verification_status != 'revoked'
      DO NOTHING
      RETURNING *
    `;

    const userBadge = rows[0];
    if (!userBadge) continue;

    await logBadgeAudit({
      badgeDefinitionId: badge.id,
      userBadgeId: userBadge.id,
      eventCoreId: null,
      runnerUserId: context.runnerUserId,
      action: 'badge_awarded',
      performedBy: awardedByAppUserId,
      metadata: {
        requirementType: badge.requirement_type,
        currentValue: context.currentValue,
        targetValue: badge.requirement_value?.distanceKm || 0,
        mongoUserId: context.mongoUserId
      }
    }, { sql });

    await notifyBadgeEarned(context.mongoUserId, {
      ...badge,
      ...userBadge,
      name: badge.name,
      user_badge_id: userBadge.id
    });
    awarded.push(userBadge);
  }

  return awarded;
}

async function ensureGlobalDistanceMilestoneBadges(options = {}) {
  const sql = options.sql || getPostgresClient();
  const createdBy = await resolveAppUserId(options.performedBy, { sql });
  const definitions = [];

  for (const distanceKm of GLOBAL_DISTANCE_MILESTONES_KM) {
    const name = distanceKm === 5 ? 'First 5K' : `${distanceKm}K Club`;
    const definition = await upsertBadgeDefinition({
      badgeCode: `global-distance-${distanceKm}k`,
      name,
      description: `Awarded after completing ${distanceKm} km of verified HelloRun activity.`,
      badgeScope: 'global',
      badgeType: 'global_distance',
      requirementType: 'global_distance',
      requirementValue: { distanceKm },
      emailNotificationLevel: distanceKm >= 100 ? 'major' : 'none',
      points: distanceKm,
      visibilityState: 'revealed',
      isActive: true,
      isAutoCreated: true,
      isRepeatable: false,
      createdBy: createdBy || null
    }, { sql });
    if (definition) definitions.push(definition);
  }

  return definitions;
}

async function sumApprovedChallengeMetrics(registrationId) {
  const rows = await AccumulatedActivitySubmission.aggregate([
    {
      $match: {
        registrationId: registrationId,
        status: 'approved'
      }
    },
    {
      $group: {
        _id: '$registrationId',
        distanceKm: { $sum: '$distanceKm' },
        steps: { $sum: { $ifNull: ['$steps', 0] } }
      }
    }
  ]);
  return {
    distanceKm: roundKm(rows[0]?.distanceKm),
    steps: Number(rows[0]?.steps || 0)
  };
}

async function sumApprovedLifetimeDistanceKm(mongoUserId) {
  const runnerId = mongoose.Types.ObjectId.isValid(String(mongoUserId))
    ? new mongoose.Types.ObjectId(String(mongoUserId))
    : mongoUserId;
  const [submissionRows, activityRows] = await Promise.all([
    Submission.aggregate([
      {
        $match: {
          runnerId,
          status: 'approved',
          isPersonalRecord: { $ne: true }
        }
      },
      {
        $group: {
          _id: '$runnerId',
          distanceKm: { $sum: '$distanceKm' }
        }
      }
    ]),
    AccumulatedActivitySubmission.aggregate([
      {
        $match: {
          runnerId,
          status: 'approved',
          isPersonalRecord: { $ne: true }
        }
      },
      {
        $group: {
          _id: '$runnerId',
          distanceKm: { $sum: '$distanceKm' }
        }
      }
    ])
  ]);

  return roundKm(Number(submissionRows[0]?.distanceKm || 0) + Number(activityRows[0]?.distanceKm || 0));
}

async function hasRevokedGlobalBadge({ runnerUserId, badgeDefinitionId, sql }) {
  const rows = await sql`
    SELECT id
    FROM user_badges
    WHERE runner_user_id = ${runnerUserId}
      AND badge_definition_id = ${badgeDefinitionId}
      AND event_core_id IS NULL
      AND verification_status = 'revoked'
    LIMIT 1
  `;
  return rows.length > 0;
}

async function findRegistrationRow(registrationId, options = {}) {
  const sql = options.sql || getPostgresClient();
  const rows = await sql`
    SELECT id FROM registrations WHERE mongo_registration_id = ${String(registrationId)} LIMIT 1
  `;
  return rows[0] || null;
}

async function resolveRegistration(registrationOrId) {
  if (typeof registrationOrId === 'string') {
    return Registration.findById(registrationOrId);
  }
  if (!registrationOrId?._id) return registrationOrId;
  if (registrationOrId.status && registrationOrId.eventId && registrationOrId.userId) {
    return registrationOrId;
  }
  return Registration.findById(registrationOrId._id);
}

function isEligibleChallengeEvent(event) {
  return Boolean(
    event &&
    event._id &&
    event.status === 'published' &&
    event.digitalBadgeEnabled === true &&
    isAccumulatedChallenge(event) &&
    (
      resolveChallengeConfig(event).primaryMetric === 'steps'
        ? Number(resolveChallengeConfig(event).targetSteps || 0) > 0
        : Number(event.targetDistanceKm || 0) > 0
    ) &&
    event.isDeleted !== true &&
    event.isPersonalRecord !== true
  );
}

function calculateProgressPercent(currentValue, targetValue) {
  const current = Number(currentValue || 0);
  const target = Number(targetValue || 0);
  if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.min(100, Number(((current / target) * 100).toFixed(2)));
}

async function getRunnerNextMilestones(mongoUserId, options = {}) {
  if (!process.env.DATABASE_URL) return { nextGlobalMilestone: null, challengesInProgress: [] };

  const sql = options.sql || getPostgresClient();
  const [currentKm, progressRows] = await Promise.all([
    sumApprovedLifetimeDistanceKm(mongoUserId).catch(() => 0),
    sql`
      SELECT
        bp.id AS badge_progress_id,
        bp.current_value,
        bp.target_value,
        bp.progress_percent,
        bp.last_calculated_at,
        bd.name,
        bd.badge_type
      FROM badge_progress bp
      JOIN badge_definitions bd ON bd.id = bp.badge_definition_id
      WHERE bp.mongo_user_id = ${String(mongoUserId)}
        AND bp.progress_percent < 100
        AND bd.badge_scope = 'challenge'
      ORDER BY bp.progress_percent DESC
      LIMIT 10
    `.catch(() => [])
  ]);

  const nextMilestoneKm = GLOBAL_DISTANCE_MILESTONES_KM.find((km) => currentKm < km) || null;
  const nextGlobalMilestone = nextMilestoneKm
    ? {
        distanceKm: nextMilestoneKm,
        currentKm: Number(currentKm),
        progressPercent: Math.min(99, Math.round((currentKm / nextMilestoneKm) * 100))
      }
    : null;

  const challengesInProgress = progressRows.map((row) => ({
    badgeProgressId: String(row.badge_progress_id || ''),
    name: row.name || '',
    badgeType: row.badge_type || '',
    currentValue: Number(row.current_value || 0),
    targetValue: Number(row.target_value || 0),
    progressPercent: Number(row.progress_percent || 0),
    lastCalculatedAt: row.last_calculated_at || null
  }));

  return { nextGlobalMilestone, challengesInProgress };
}

function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

module.exports = {
  refreshAccumulatedChallengeProgress,
  refreshGlobalDistanceMilestoneProgress,
  refreshGlobalDistanceMilestoneProgressInBackground,
  ensureGlobalDistanceMilestoneBadges,
  sumApprovedLifetimeDistanceKm,
  GLOBAL_DISTANCE_MILESTONES_KM,
  GLOBAL_DISTANCE_UNMET_REVOKE_REASON,
  revokeUnmetGlobalDistanceBadges,
  awardCompletedGlobalDistanceBadges,
  getRunnerBadgeProgress,
  getRunnerNextMilestones,
  calculateProgressPercent,
  isEligibleChallengeEvent,
  resolveSelectedRaceDistance,
  isActiveQuestCategoryBadgeEligible,
  isCompletionBadgeEligible,
  awardCompletedActiveQuestCategoryBadge,
  revokeInvalidActiveQuestCategoryBadges,
  ACTIVE_QUEST_CATEGORY_UNMET_REVOKE_REASON
};
