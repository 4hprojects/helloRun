'use strict';

const Submission = require('../models/Submission');
const Activity = require('../models/AccumulatedActivitySubmission');
const Registration = require('../models/Registration');
const { getPostgresClient } = require('../db/postgres');
const { isAccumulatedChallenge } = require('../utils/challenge-metrics');
const { resolveAccumulatedTargetDistanceKm, resolveAccumulatedTargetSteps } = require('./accumulated-target.service');
const { exclusionReason } = require('./year-in-motion-aggregate.service');
const { resolveBadgeImageUrl } = require('../utils/badge-artwork');
const LIMIT = 10000;
const FIELDS = '_id runnerId registrationId eventId canonicalActivityId activityIdentityReview activityAttribution activityTiming activityProvenance distanceKm elapsedMs runDate runType status source stravaActivity.id stravaActivity.importedAt validation.method validation.reviewRequired proof.key proof.hash proof.url activityFile.hash activityFile.elapsedMs activityUrl.provider activityUrl.providerActivityId activityUrl.normalizedUrl activityUrlVerification.method submissionAttemptId reviewedAt submittedAt suspiciousFlag duplicateSignals isPersonalRecord isSmokeTest isTestData isDeleted deletedAt testRunId createdByTest updatedAt';
// Return only a residue boolean, never legacy provider metric/name payloads.
const SOURCE_PROJECTION = { ...Object.fromEntries(FIELDS.split(' ').map((field) => [field, 1])), steps: 1,
  yimRestrictedProviderResidue: { $cond: [{ $eq: [{ $type: '$stravaActivity' }, 'object'] }, { $gt: [{ $size: { $filter: {
    input: { $objectToArray: '$stravaActivity' },
    as: 'entry', cond: { $not: [{ $in: ['$$entry.v', [null, '']] }] }
  } } }, 0] }, { $not: [{ $in: [{ $type: '$stravaActivity' }, ['missing', 'null']] }] }] } };

function registrationContext(registration) {
  const event = registration?.eventId;
  return { eventId: String(event?._id || ''), fixture: Boolean(registration?.isSmokeTest || event?.isTestData || event?.isSmokeTest),
    cancelled: !event || Boolean(event.isDeleted) || ['cancelled', 'refunded'].includes(registration.status) };
}

function completionRecords(rows, registrations, owner, timezone = 'Asia/Manila') {
  const result = [];
  for (const registration of registrations) {
    const event = registration.eventId;
    const context = registrationContext(registration);
    if (context.cancelled || context.fixture || event?.isPersonalRecord) continue;
    const approved = rows.filter((row) => String(row.registrationId) === String(registration._id)
      && !exclusionReason({ ...row, runType: 'run', distanceKm: row.distanceKm || 0.001 }, owner, context));
    if (!approved.length) continue;
    const ordered = approved.slice().sort((a, b) => new Date(a.reviewedAt || a.submittedAt) - new Date(b.reviewedAt || b.submittedAt) || String(a._id).localeCompare(String(b._id)));
    let completing;
    if (isAccumulatedChallenge(event)) {
      const distanceTarget = resolveAccumulatedTargetDistanceKm(registration, event);
      const stepsTarget = resolveAccumulatedTargetSteps(registration, event) || 0;
      if (!(distanceTarget > 0 || stepsTarget > 0)) continue;
      let distance = 0;
      let steps = 0;
      for (const row of ordered) {
        distance += Number(row.distanceKm || 0);
        steps += Number(row.steps || 0);
        if (distance >= distanceTarget && steps >= stepsTarget) { completing = row; break; }
      }
    } else completing = ordered[0];
    if (!completing) continue;
    const date = completing.reviewedAt || completing.submittedAt;
    if (!date || !Number.isFinite(new Date(date).getTime())) continue;
    const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: timezone }).format(new Date(date)));
    result.push({ key: String(registration._id), year, date: new Date(date).toISOString(), attribution: completing.reviewedAt ? 'reviewed_at' : 'submitted_at_fallback', title: event.title || 'Completed event', href: /^[a-z0-9-]+$/i.test(event.slug || '') ? `/events/${event.slug}` : '/my-registrations' });
  }
  return result;
}

async function readAwards(owner, rows, registrations, timezone, options = {}) {
  if (!options.sql && !process.env.DATABASE_URL) return null;
  const byId = new Map(rows.map((row) => [String(row._id), row]));
  const byRegistration = new Map(registrations.map((row) => [String(row._id), row]));
  try {
    const sql = options.sql || getPostgresClient();
    const awards = await sql`SELECT ub.id, ub.earned_at, ub.mongo_submission_id, ub.mongo_registration_id,
      bd.badge_code, bd.name, bd.image_url AS definition_image_url, eb.badge_name_override, eb.badge_image_url
      FROM user_badges ub
      LEFT JOIN badge_definitions bd ON bd.id = ub.badge_definition_id
      LEFT JOIN event_badges eb ON eb.event_core_id = ub.event_core_id AND eb.badge_definition_id = ub.badge_definition_id
      WHERE ub.mongo_user_id = ${String(owner)} AND ub.verification_status = 'verified'
      ORDER BY ub.id LIMIT ${LIMIT + 1}`;
    if (awards.length > LIMIT) return null;
    const result = [];
    for (const award of awards) {
      const row = byId.get(String(award.mongo_submission_id || ''));
      const registration = byRegistration.get(String(award.mongo_registration_id || row?.registrationId || ''));
      // Global/legacy awards without a qualifying source cannot establish permitted provenance.
      const evidence = row ? [row] : rows.filter((entry) => String(entry.registrationId) === String(registration?._id));
      const earnedAt = award.earned_at ? new Date(award.earned_at) : null;
      const year = earnedAt && Number.isFinite(earnedAt.getTime()) ? Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: timezone }).format(earnedAt)) : null;
      const unavailable = year === null || !registration || !evidence.length
        || Boolean(award.mongo_submission_id && !row)
        || Boolean(row && String(row.registrationId) !== String(registration?._id))
        || evidence.some((entry) => exclusionReason({ ...entry, runType: 'run', distanceKm: entry.distanceKm || 0.001 }, owner, registrationContext(registration)));
      result.push({ id: String(award.id), year, ...(unavailable ? { unavailable: true } : { name: award.badge_name_override || award.name || 'HelloRun badge', imageUrl: resolveBadgeImageUrl(award), badgeCode: award.badge_code || '', earnedAt: earnedAt.toISOString() }) });
    }
    return result;
  } catch (_) { return null; }
}

async function loadSources(owner, timezone) {
  const [standard, accumulated, registrations] = await Promise.all([
    Submission.find({ runnerId: owner }).select(SOURCE_PROJECTION).sort({ _id: 1 }).limit(LIMIT + 1).maxTimeMS(3000).lean(),
    Activity.find({ runnerId: owner }).select(SOURCE_PROJECTION).sort({ _id: 1 }).limit(LIMIT + 1).maxTimeMS(3000).lean(),
    Registration.find({ userId: owner }).select('_id eventId status isSmokeTest updatedAt pricingSnapshot raceDistance').populate({ path: 'eventId', select: 'title slug isDeleted isTestData isSmokeTest isPersonalRecord virtualCompletionMode challengeMetrics primaryChallengeMetric targetDistanceKm targetSteps raceCategories updatedAt' }).limit(LIMIT + 1).maxTimeMS(3000).lean()
  ]);
  if ([standard, accumulated, registrations].some((items) => items.length > LIMIT)) {
    const error = new Error('Your summary needs support review before it can be prepared. Please contact support.'); error.status = 503; throw error;
  }
  const rows = standard.map((row) => ({ ...row, kind: 'submission' })).concat(accumulated.map((row) => ({ ...row, kind: 'activity' })));
  const contextByRegistration = Object.fromEntries(registrations.map((row) => [String(row._id), registrationContext(row)]));
  for (const row of rows) if (!contextByRegistration[String(row.registrationId)]) contextByRegistration[String(row.registrationId)] = { cancelled: true };
  return { rows, registrations, contextByRegistration, completions: completionRecords(rows, registrations, owner, timezone), awards: await readAwards(owner, rows, registrations, timezone) };
}
module.exports = { loadSources, readAwards, completionRecords, registrationContext, LIMIT };
