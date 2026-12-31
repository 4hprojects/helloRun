const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const logger = require('../utils/logger');
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const User = require('../models/User');
const communicationService = require('./communication.service');
const { notifyWithRetry } = require('./reliable-communication.service');
const { createNotificationSafe } = require('./notification.service');
const { recordCriticalAuditEventInBackground } = require('./critical-audit.service');
const { assertNoPendingSuggestion, isHeldForSuggestion, supersedeSuggestions } = require('./edit-suggestion-gate.service');
const { recordReviewDecisionInBackground } = require('./review-decision.service');
const { applyLinkedReview } = require('./linked-entry-review.service');
const { resolveRejectionReason, formatRejectionAuditNote } = require('../utils/rejection-reasons');
const { validateReviewChecklist } = require('../utils/run-proof-review');
const { resolveEventAccess } = require('./event-access.service');
const { isManualSubmissionReview } = require('../utils/submission-review-mode');
const { assertEntryNotHeldForPayment, isEntryHeldForPayment } = require('./payment-hold.service');
const { buildOcrVerification } = require('../utils/ocr/reviewer-verification');
const { assertLinkCheckedForApproval } = require('../utils/activity-link-check');
const {
  refreshAccumulatedChallengeProgress,
  refreshGlobalDistanceMilestoneProgressInBackground
} = require('./badge-progress.service');
const { resolveAccumulatedTargetDistanceKm, resolveAccumulatedTargetSteps } = require('./accumulated-target.service');
const {
  isAccumulatedChallenge,
  resolveChallengeConfig
} = require('../utils/challenge-metrics');
const { roundKm } = require('../utils/round-distance');

const APPROVABLE_STATUS = new Set(['submitted', 'rejected', 'needs_clarification']);
const REJECTABLE_STATUS = new Set(['submitted', 'approved', 'needs_clarification']);
const CLARIFIABLE_STATUS = new Set(['submitted', 'rejected']);

async function createAccumulatedActivitySubmission(input) {
  const {
    buildSubmissionPayload,
    getEligibleRunnerRegistration,
    assertPermittedSubmissionSource,
    claimRemediationGrant,
    releaseRemediationGrant
  } = getSubmissionServiceHelpers();
  assertPermittedSubmissionSource(input.source);
  const registration = await getEligibleRunnerRegistration({
    registrationId: input.registrationId,
    runnerId: input.runnerId
  });
  const event = await Event.findById(registration.eventId)
    .select('virtualCompletionMode challengeMetrics primaryChallengeMetric targetSteps targetDistanceKm minimumActivityDistanceKm acceptedRunTypes raceCategories title slug requireActivityScreenshot requireTrackingAppDevice submissionReviewMode')
    .lean();

  assertAccumulatedEvent(event);
  validateActivityAgainstEvent(input, event);

  const payload = buildSubmissionPayload(registration, {
    ...input,
    submissionCount: 1
  }, { event });
  delete payload.isPersonalRecord;
  delete payload.submissionCount;
  payload.validation = {
    ...(payload.validation || {}),
    submissionMode: 'accumulated'
  };

  const claimedGrant = await claimRemediationGrant(registration._remediationGrantId);
  let activity;
  try {
    activity = await AccumulatedActivitySubmission.create(payload);
  } catch (error) {
    await releaseRemediationGrant(claimedGrant?._id);
    throw error;
  }
  const saved = await applyAccumulatedAutoApprovalIfEligible(activity, event);
  return saved;
}

async function reviewAccumulatedActivitySubmission({
  activityId,
  organizerId,
  reviewerRole,
  action,
  reviewNotes,
  rejectionReason,
  rejectionCode,
  checklistVersion,
  verifiedCriteria,
  ocrVerificationStatus,
  requireVerification = false,
  // Set only by linked-entry-review.service when this activity follows a decision made on
  // an entry submitted together with it. See applyLinkedReview.
  linkedFrom = null
}) {
  const safeAction = String(action || '').trim().toLowerCase();
  if (safeAction !== 'approve' && safeAction !== 'reject' && safeAction !== 'clarify') {
    throw new Error('Invalid review action.');
  }

  const activity = await AccumulatedActivitySubmission.findById(activityId);
  if (!activity) {
    const error = new Error('Activity submission not found.');
    error.code = 'activity_submission_not_found';
    throw error;
  }
  if (safeAction === 'approve' && !APPROVABLE_STATUS.has(activity.status)) {
    throw new Error('Only submitted, rejected, or needs-clarification activities can be approved.');
  }
  if (safeAction === 'reject' && !REJECTABLE_STATUS.has(activity.status)) {
    throw new Error('Only submitted, approved, or needs-clarification activities can be rejected.');
  }
  if (safeAction === 'clarify' && !CLARIFIABLE_STATUS.has(activity.status)) {
    throw new Error('Only submitted or rejected activities can be marked as needing clarification.');
  }

  const normalizedReviewerRole = String(reviewerRole || '').trim().toLowerCase();
  const isAdminReviewer = normalizedReviewerRole === 'admin';
  const event = await Event.findById(activity.eventId)
    .select('organizerId title slug targetDistanceKm targetSteps challengeMetrics primaryChallengeMetric virtualCompletionMode acceptedRunTypes submissionReviewMode')
    .lean();
  if (!event || !isAccumulatedChallenge(event)) {
    throw new Error('Activity submission not found or inaccessible.');
  }
  if (linkedFrom && isManualSubmissionReview(event)) {
    throw new Error('This event requires its own manual review.');
  }
  // Every target keeps its own event boundary. A linked proof never grants review access.
  if (!isAdminReviewer && !await resolveEventAccess({ eventId: event._id, userId: organizerId, userRole: normalizedReviewerRole })) {
    throw new Error('Activity submission not found or inaccessible.');
  }
  // Organisers and co-organisers may join events they manage, so a reviewer can be the
  // runner. Blocking that deadlocked a sole organiser with no co-organiser, so self-review
  // is allowed and recorded instead. See the extra audit event below.
  const isSelfReview = Boolean(activity.runnerId)
    && String(activity.runnerId) === String(organizerId || '');

  // An approved activity was already rejectable here, unlike the standard path. Naming
  // the case lets it be audited and announced as a reversal rather than a plain rejection.
  const isApprovalReversal = safeAction === 'reject' && activity.status === 'approved';
  await assertNoPendingSuggestion(activity);
  const previousStatus = activity.status;
  const reviewedAt = new Date();
  const safeReviewNotes = String(reviewNotes || '').trim().slice(0, 1200);
  const update = {
    reviewedAt,
    reviewedBy: organizerId,
    reviewNotes: safeReviewNotes,
    rejectionReason: '',
    rejectionCode: ''
  };
  if (!linkedFrom && !isApprovalReversal && safeAction !== 'clarify') {
    const ocrVerification = buildOcrVerification(activity, ocrVerificationStatus, organizerId, reviewedAt);
    if (ocrVerification) update.ocrVerification = ocrVerification;
  }

  if (safeAction === 'approve') {
    await assertEntryNotHeldForPayment(activity);
    if (!linkedFrom) assertLinkCheckedForApproval(activity, safeReviewNotes);
    // The checklist was confirmed on the source entry of a linked decision.
    if (requireVerification && !linkedFrom) {
      const checklist = validateReviewChecklist({
        event,
        submission: activity,
        version: checklistVersion,
        verifiedCriteria
      });
      update.manualReviewChecklist = {
        ...checklist,
        confirmedAt: reviewedAt,
        confirmedBy: organizerId
      };
    }
    update.status = 'approved';
    // Manual approval is the trusted reviewer decision, so clear automated suspicion metadata.
    update.suspiciousFlag = false;
    update.suspiciousFlagReason = '';
  } else if (safeAction === 'reject') {
    const reason = resolveRejectionReason('run', rejectionCode, rejectionReason, { allowLegacyDetail: true });
    update.status = 'rejected';
    update.rejectionCode = reason.code;
    update.rejectionReason = reason.runnerMessage;
  } else {
    if (!safeReviewNotes) {
      throw new Error('Explain what needs clarification so the runner knows what to fix.');
    }
    update.status = 'needs_clarification';
    update.clarification = {
      question: safeReviewNotes,
      requestedAt: reviewedAt,
      requestedBy: organizerId,
      response: '',
      respondedAt: null
    };
  }

  const reviewMutation = { $set: update };
  if (safeAction !== 'approve') reviewMutation.$unset = { manualReviewChecklist: 1 };
  const reviewedActivity = await AccumulatedActivitySubmission.findOneAndUpdate(
    { _id: activity._id, status: previousStatus },
    reviewMutation,
    { new: true, runValidators: true }
  );
  if (!reviewedActivity) {
    throw new Error('This submission was already reviewed by someone else. Refresh and try again.');
  }
  await supersedeSuggestions(reviewedActivity._id);

  invalidateAccumulatedLeaderboard(event.slug);

  const auditActionByAction = {
    approve: 'submission.approved',
    reject: 'submission.rejected',
    clarify: 'submission.needs_clarification'
  };
  recordCriticalAuditEventInBackground({
    actorMongoUserId: organizerId,
    action: isApprovalReversal ? 'submission.approval_reversed' : auditActionByAction[safeAction],
    targetType: 'accumulated_activity_submission',
    targetId: String(reviewedActivity._id),
    statusFrom: previousStatus,
    statusTo: reviewedActivity.status,
    notes: safeAction === 'reject'
      ? formatRejectionAuditNote(reviewedActivity)
      : reviewedActivity.reviewNotes,
    occurredAt: reviewedActivity.reviewedAt
  });
  // Snapshot the pre-update document: approval clears the suspicion flag, and that flag is
  // part of what the reviewer decided on.
  const decisionByAction = { approve: 'approved', reject: 'rejected', clarify: 'needs_clarification' };
  recordReviewDecisionInBackground({
    kind: 'accumulated_activity',
    entry: activity,
    event,
    decision: isApprovalReversal ? 'approval_reversed' : decisionByAction[safeAction],
    statusFrom: previousStatus,
    statusTo: reviewedActivity.status,
    decidedBy: organizerId,
    reviewerRole: normalizedReviewerRole,
    isSelfReview,
    decidedAt: reviewedActivity.reviewedAt,
    rejectionCode: reviewedActivity.rejectionCode,
    rejectionReason: reviewedActivity.rejectionReason,
    reviewNotes: reviewedActivity.reviewNotes,
    manualReviewChecklist: reviewedActivity.manualReviewChecklist,
    linkedFrom
  });

  if (isSelfReview) {
    recordCriticalAuditEventInBackground({
      actorMongoUserId: organizerId,
      action: 'submission.self_reviewed',
      targetType: 'accumulated_activity_submission',
      targetId: String(reviewedActivity._id),
      statusFrom: previousStatus,
      statusTo: reviewedActivity.status,
      notes: `Reviewer is the runner on this activity (${safeAction}).`,
      occurredAt: reviewedActivity.reviewedAt
    });
  }

  refreshAccumulatedChallengeProgress(reviewedActivity.registrationId, {
    performedBy: organizerId
  }).catch((error) => {
    logger.error('Accumulated challenge badge progress refresh failed:', {
      activityId: String(reviewedActivity._id || ''),
      registrationId: String(reviewedActivity.registrationId || ''),
      error: error.message
    });
  });

  if (safeAction === 'approve') {
    refreshGlobalDistanceMilestoneProgressInBackground(reviewedActivity.runnerId, {
      performedBy: organizerId
    });
  }

  reconcileAccumulatedCertificateAfterReview(reviewedActivity.registrationId, event).catch((error) => {
    logger.error('Accumulated challenge certificate reconciliation failed:', {
      activityId: String(reviewedActivity._id || ''),
      registrationId: String(reviewedActivity.registrationId || ''),
      error: error.message
    });
  });

  await sendActivityReviewNotifications({
    activity: reviewedActivity,
    eventTitle: event.title || 'Event',
    action: isApprovalReversal ? 'reverse' : safeAction,
    certificateWasIssued: false
  });

  // Clarification is a conversation with the runner about this activity, and a reversal is
  // its own audited capability, so neither applies to linked entries.
  if (!linkedFrom && !isApprovalReversal && safeAction !== 'clarify') {
    reviewedActivity.$locals.linkedReview = await applyLinkedReview({
      sourceEntry: reviewedActivity,
      sourceKind: 'accumulated_activity',
      sourceEvent: event,
      action: safeAction,
      organizerId,
      reviewerRole: normalizedReviewerRole,
      reviewNotes: safeReviewNotes,
      rejectionCode,
      rejectionReason
    });
  }

  return reviewedActivity;
}

async function reconcileAccumulatedCertificateAfterReview(registrationId, event) {
  const registration = await Registration.findById(registrationId);
  if (!registration) return;
  const { finalizeRegistrationCertificate } = require('./accumulated-certificate-finalization.service');
  await finalizeRegistrationCertificate({ registration, event, now: new Date() });
}

async function respondToAccumulatedClarification({ activityId, runnerId, response }) {
  const safeResponse = String(response || '').trim().slice(0, 1200);
  if (safeResponse.length < 10) {
    throw new Error('Your clarification response must be at least 10 characters.');
  }
  const activity = await AccumulatedActivitySubmission.findOne({
    _id: activityId,
    runnerId,
    status: 'needs_clarification'
  });
  if (!activity) throw new Error('Clarification request not found or already answered.');

  const event = await Event.findById(activity.eventId)
    .select('title slug organizerId')
    .lean();
  if (!event) throw new Error('Event not found.');

  const respondedAt = new Date();
  activity.clarification = {
    question: activity.clarification?.question || activity.reviewNotes || '',
    requestedAt: activity.clarification?.requestedAt || activity.reviewedAt,
    requestedBy: activity.clarification?.requestedBy || activity.reviewedBy,
    response: safeResponse,
    respondedAt
  };
  activity.status = 'submitted';
  activity.reviewNotes = '';
  activity.reviewedAt = null;
  activity.reviewedBy = null;
  activity.submittedAt = respondedAt;
  await activity.save();

  recordCriticalAuditEventInBackground({
    actorMongoUserId: runnerId,
    action: 'submission.clarification_responded',
    targetType: 'accumulated_activity_submission',
    targetId: String(activity._id),
    statusFrom: 'needs_clarification',
    statusTo: 'submitted',
    notes: safeResponse,
    occurredAt: respondedAt
  });
  invalidateAccumulatedLeaderboard(event.slug);

  const [runner, organizer] = await Promise.all([
    User.findById(runnerId).select('firstName lastName email').lean(),
    User.findById(event.organizerId).select('firstName email').lean()
  ]);
  await createNotificationSafe({
    userId: event.organizerId,
    type: 'result_clarification_response',
    title: 'Runner Responded to Clarification',
    message: `${[runner?.firstName, runner?.lastName].filter(Boolean).join(' ') || 'A runner'} responded about ${event.title}.`,
    href: `/organizer/events/${String(event._id)}/submissions/${String(activity._id)}/review`,
    metadata: { activityId: String(activity._id), eventId: String(event._id), runnerId: String(runnerId) }
  }, 'clarification response notification');
  if (organizer?.email) {
    await communicationService.notify('organiser.runner_contact', {
      email: {
        to: organizer.email,
        firstName: organizer.firstName || 'Organizer',
        subject: `[HelloRun] Clarification response for ${event.title}`,
        senderName: [runner?.firstName, runner?.lastName].filter(Boolean).join(' ') || 'A HelloRun runner',
        senderEmail: runner?.email || '',
        eventTitle: event.title,
        message: safeResponse,
        replyTo: runner?.email || undefined,
        recipientUserId: event.organizerId,
        metadata: { activityId: String(activity._id), eventId: String(event._id), runnerId: String(runnerId) }
      }
    }).catch((error) => logger.error('Clarification response email failed:', { activityId: String(activity._id), error: error.message }));
  }
  return activity;
}

async function getRegistrationAccumulatedProgress(registrationId) {
  const registration = await Registration.findById(registrationId).lean();
  if (!registration) return buildEmptyProgress();
  const event = await Event.findById(registration.eventId)
    .select('targetDistanceKm targetSteps challengeMetrics primaryChallengeMetric raceCategories virtualCompletionMode')
    .lean();
  if (!event || !isAccumulatedChallenge(event)) {
    return buildEmptyProgress();
  }
  const activities = await AccumulatedActivitySubmission.find({ registrationId })
    .sort({ submittedAt: 1, createdAt: 1 })
    .lean();
  return buildAccumulatedProgress({
    activities,
    targetDistanceKm: resolveAccumulatedTargetDistanceKm(registration, event),
    targetSteps: resolveAccumulatedTargetSteps(registration, event),
    primaryMetric: resolveChallengeConfig(event).primaryMetric
  });
}

async function getAccumulatedActivitiesForRegistrations(registrationIds = [], options = {}) {
  const ids = registrationIds.map((item) => String(item || '').trim()).filter(Boolean);
  if (!ids.length) return [];
  const filter = { registrationId: { $in: ids } };
  if (options.status) filter.status = options.status;
  return AccumulatedActivitySubmission.find(filter)
    .sort({ submittedAt: -1, createdAt: -1 })
    .populate('reviewedBy', 'firstName lastName')
    .lean();
}

async function getAccumulatedLeaderboardRows(filters = {}) {
  const match = { status: 'approved' };
  if (filters.eventId) match.eventId = filters.eventId;
  if (filters.mode) match.participationMode = filters.mode;
  if (filters.distance) match.raceDistance = filters.distance;
  if (filters.submittedAt) match.submittedAt = filters.submittedAt;

  return AccumulatedActivitySubmission.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$registrationId',
        eventId: { $first: '$eventId' },
        runnerId: { $first: '$runnerId' },
        raceDistance: { $first: '$raceDistance' },
        participationMode: { $first: '$participationMode' },
        approvedDistanceKm: { $sum: '$distanceKm' },
        approvedSteps: { $sum: { $ifNull: ['$steps', 0] } },
        approvedActivityCount: { $sum: 1 },
        lastApprovedAt: { $max: '$reviewedAt' },
        firstSubmittedAt: { $min: '$submittedAt' }
      }
    },
    { $sort: { approvedDistanceKm: -1, lastApprovedAt: 1, firstSubmittedAt: 1 } },
    { $limit: clampInt(filters.limit, 1, 200, 100) }
  ]);
}

function buildAccumulatedProgress({ activities = [], targetDistanceKm, targetSteps, primaryMetric = 'distance' }) {
  const distanceTarget = Number(targetDistanceKm || 0);
  const stepsTarget = Number(targetSteps || 0);
  const safePrimaryMetric = primaryMetric === 'steps' ? 'steps' : 'distance';
  const primaryTarget = safePrimaryMetric === 'steps' ? stepsTarget : distanceTarget;
  const approved = activities.filter((item) => item.status === 'approved');
  const pending = activities.filter((item) => item.status === 'submitted');
  const rejected = activities.filter((item) => item.status === 'rejected');
  const needsClarification = activities.filter((item) => item.status === 'needs_clarification');
  const approvedDistanceKm = sumDistance(approved);
  const pendingDistanceKm = sumDistance(pending);
  const rejectedDistanceKm = sumDistance(rejected);
  const needsClarificationDistanceKm = sumDistance(needsClarification);
  const approvedSteps = sumSteps(approved);
  const pendingSteps = sumSteps(pending);
  const rejectedSteps = sumSteps(rejected);
  const needsClarificationSteps = sumSteps(needsClarification);
  const approvedElevationGain = sumElevation(approved);
  const pendingElevationGain = sumElevation(pending);
  const needsClarificationElevationGain = sumElevation(needsClarification);
  const approvedPrimaryValue = safePrimaryMetric === 'steps' ? approvedSteps : approvedDistanceKm;
  const pendingPrimaryValue = safePrimaryMetric === 'steps' ? pendingSteps : pendingDistanceKm;
  // A registration may carry both a distance goal and a steps goal at once
  // (a "dual challenge" category) — completion requires every goal that is
  // actually set to be met, not just the primary/ranking metric.
  const completed = (distanceTarget > 0 || stepsTarget > 0) &&
    (distanceTarget <= 0 || approvedDistanceKm >= distanceTarget) &&
    (stepsTarget <= 0 || approvedSteps >= stepsTarget);
  const progressPercent = primaryTarget > 0 ? (approvedPrimaryValue / primaryTarget) * 100 : 0;
  const potentialDistanceKm = approvedDistanceKm + pendingDistanceKm;
  const potentialSteps = approvedSteps + pendingSteps;
  const potentialPrimaryValue = approvedPrimaryValue + pendingPrimaryValue;
  const potentialProgressPercent = primaryTarget > 0 ? (potentialPrimaryValue / primaryTarget) * 100 : 0;
  const overGoalDistanceKm = distanceTarget > 0 ? Math.max(0, approvedDistanceKm - distanceTarget) : 0;
  const overGoalSteps = stepsTarget > 0 ? Math.max(0, approvedSteps - stepsTarget) : 0;
  const certificateActivity = approved.find((item) =>
    item.certificate?.url &&
    !['revoked', 'failed', 'pending'].includes(item.certificate?.status) &&
    !item.certificate?.revokedAt
  );

  let completionTimestamp = null;
  if (completed) {
    let total = 0;
    const orderedApproved = approved
      .slice()
      .sort((a, b) => new Date(a.reviewedAt || a.submittedAt || 0) - new Date(b.reviewedAt || b.submittedAt || 0));
    for (const activity of orderedApproved) {
      total += safePrimaryMetric === 'steps' ? Number(activity.steps || 0) : Number(activity.distanceKm || 0);
      if (total >= primaryTarget) {
        completionTimestamp = activity.reviewedAt || activity.submittedAt || null;
        break;
      }
    }
  }

  return {
    primaryMetric: safePrimaryMetric,
    primaryTarget: primaryTarget > 0 ? primaryTarget : null,
    rankingOnly: !(primaryTarget > 0),
    targetDistanceKm: distanceTarget,
    targetSteps: stepsTarget > 0 ? stepsTarget : null,
    approvedDistanceKm,
    pendingDistanceKm,
    rejectedDistanceKm,
    needsClarificationDistanceKm,
    approvedSteps,
    pendingSteps,
    rejectedSteps,
    needsClarificationSteps,
    approvedElevationGain,
    pendingElevationGain,
    needsClarificationElevationGain,
    approvedActivityCount: approved.length,
    pendingActivityCount: pending.length,
    rejectedActivityCount: rejected.length,
    needsClarificationActivityCount: needsClarification.length,
    totalActivityCount: activities.length,
    completed,
    progressPercent,
    progressBarPercent: Math.min(100, Math.max(0, progressPercent)),
    potentialDistanceKm,
    potentialSteps,
    potentialProgressPercent,
    overGoalDistanceKm,
    overGoalSteps,
    remainingDistanceKm: distanceTarget > 0 ? Math.max(0, distanceTarget - approvedDistanceKm) : 0,
    remainingSteps: stepsTarget > 0 ? Math.max(0, stepsTarget - approvedSteps) : 0,
    completionTimestamp,
    certificateEligible: completed,
    certificateActivityId: certificateActivity ? String(certificateActivity._id) : '',
    certificateUrl: certificateActivity?.certificate?.url || '',
    progressLabel: safePrimaryMetric === 'steps'
      ? (stepsTarget > 0
          ? `${formatSteps(approvedSteps)} / ${formatSteps(stepsTarget)} steps`
          : `${formatSteps(approvedSteps)} steps`)
      : (distanceTarget > 0
          ? `${formatDistance(approvedDistanceKm)} km / ${formatDistance(distanceTarget)} km`
          : `${formatDistance(approvedDistanceKm)} km`)
  };
}

function buildEmptyProgress() {
  return buildAccumulatedProgress({ activities: [], targetDistanceKm: 0, targetSteps: null });
}

async function applyAccumulatedAutoApprovalIfEligible(activity, event = null) {
  const {
    isAutoApprovableSubmission,
    getAutoApprovalReviewNote
  } = getSubmissionServiceHelpers();
  if (!isAutoApprovableSubmission(activity) || await isEntryHeldForPayment(activity)
    || await isHeldForSuggestion(activity)) {
    return activity;
  }

  const eventDoc = event || await Event.findById(activity.eventId)
    .select('title slug targetDistanceKm targetSteps challengeMetrics primaryChallengeMetric virtualCompletionMode submissionReviewMode')
    .lean();
  if (!eventDoc || !isAccumulatedChallenge(eventDoc)) {
    return activity;
  }
  // The organizer chose to review every submission: leave it pending. Validation results are
  // already stored on the activity, so the reviewer still sees every signal.
  if (isManualSubmissionReview(eventDoc)) {
    return activity;
  }
  const challengeConfig = resolveChallengeConfig(eventDoc);
  if (challengeConfig.tracksSteps) {
    const extractedSteps = Number(activity.ocrData?.extractedSteps || 0);
    if (!(extractedSteps > 0) || activity.ocrData?.stepsMismatch) {
      return activity;
    }
  }

  const autoApprovalReviewNote = getAutoApprovalReviewNote(activity);
  activity.status = 'approved';
  activity.reviewedAt = new Date();
  activity.reviewedBy = null;
  activity.reviewNotes = autoApprovalReviewNote;
  activity.rejectionReason = '';
  activity.rejectionCode = '';
  await activity.save();

  invalidateAccumulatedLeaderboard(eventDoc.slug);

  recordCriticalAuditEventInBackground({
    actorMongoUserId: '',
    action: 'submission.auto_approved',
    targetType: 'accumulated_activity_submission',
    targetId: String(activity._id),
    statusFrom: 'submitted',
    statusTo: 'approved',
    notes: autoApprovalReviewNote,
    occurredAt: activity.reviewedAt
  });
  recordReviewDecisionInBackground({
    kind: 'accumulated_activity',
    entry: activity,
    event: eventDoc,
    decision: 'auto_approved',
    statusFrom: 'submitted',
    statusTo: 'approved',
    decidedAt: activity.reviewedAt,
    reviewNotes: autoApprovalReviewNote
  });

  refreshAccumulatedChallengeProgress(activity.registrationId, {
    performedBy: ''
  }).catch((error) => {
    logger.error('Accumulated challenge badge progress refresh failed:', {
      activityId: String(activity._id || ''),
      registrationId: String(activity.registrationId || ''),
      error: error.message
    });
  });
  refreshGlobalDistanceMilestoneProgressInBackground(activity.runnerId, {
    performedBy: ''
  });

  await sendActivityReviewNotifications({
    activity,
    eventTitle: eventDoc.title || 'Event',
    action: 'approve',
    certificateWasIssued: false
  });

  return activity;
}

function assertAccumulatedEvent(event) {
  if (!event || !isAccumulatedChallenge(event)) {
    throw new Error('This registration is not for an accumulated challenge.');
  }
}

function validateActivityAgainstEvent(input, event) {
  const config = resolveChallengeConfig(event);
  const distance = Number(input.distanceKm || 0);
  const steps = Number(input.steps || 0);
  if (config.tracksDistance && (!(distance > 0) || distance > 500)) {
    throw new Error('Distance is required for this competition and must be between 0.1 and 500 km.');
  }
  if (config.tracksSteps && (!Number.isInteger(steps) || steps < 1 || steps > 200000)) {
    throw new Error('Steps are required for this competition and must be between 1 and 200,000.');
  }
  if (config.tracksSteps && String(input.source || '').trim().toLowerCase() === 'strava') {
    throw new Error('Strava-only activities cannot enter a steps competition. Upload tracker proof with verified steps.');
  }
  const minimum = Number(event.minimumActivityDistanceKm || 0);
  if (config.tracksDistance && minimum > 0 && distance < minimum) {
    throw new Error(`Activity distance must be at least ${formatDistance(minimum)} km.`);
  }

  const acceptedRunTypes = Array.isArray(event.acceptedRunTypes) ? event.acceptedRunTypes : [];
  if (acceptedRunTypes.length) {
    const runType = String(input.runType || 'run').trim().toLowerCase();
    if (!acceptedRunTypes.includes(runType)) {
      throw new Error('Activity type is not accepted for this event.');
    }
  }
  if (event.requireTrackingAppDevice && !String(input.trackingAppDevice || '').trim()) {
    throw new Error('Tracking app or device is required for this event.');
  }
  if (event.requireActivityScreenshot) {
    const proofUrl = String(input.proof?.url || '').trim();
    const proofMimeType = String(input.proof?.mimeType || '').trim().toLowerCase();
    if (!proofUrl || !proofMimeType.startsWith('image/')) {
      throw new Error('An activity screenshot is required for this event.');
    }
  }
}

function sumSteps(items = []) {
  return items.reduce((sum, item) => sum + Number(item.steps || 0), 0);
}

function formatSteps(value) {
  return Math.max(0, Number(value || 0)).toLocaleString('en-US');
}

async function sendActivityReviewNotifications({ activity, eventTitle, action, certificateWasIssued }) {
  try {
    const runner = await User.findById(activity.runnerId).select('firstName email').lean();
    if (!runner) return;

    const approved = action === 'approve';
    const needsClarification = action === 'clarify';
    const reversed = action === 'reverse';
    const notificationTitle = approved
      ? 'Activity Approved'
      : (needsClarification
        ? 'Activity Needs Clarification'
        : reversed ? 'Approved activity withdrawn' : 'Activity Needs Update');
    // "Submit another activity" is the wrong instruction when an activity the runner was
    // already credited for has been withdrawn.
    const notificationMessage = approved
      ? `Your activity for ${eventTitle} was approved.`
      : (needsClarification
        ? `An organizer needs more information about your activity for ${eventTitle}. ${activity.reviewNotes || ''}`.trim()
        : reversed
          ? `Your approved activity for ${eventTitle} was reviewed again and no longer counts toward your total.`
          : `Your activity for ${eventTitle} was rejected. Please review and submit another activity.`);
    // Clarification reuses the organizer-message template so the runner receives
    // the exact question by email as well as in the in-app notification.
    const notificationEvent = approved
      ? 'result.approved'
      : needsClarification ? 'organiser.direct_message' : reversed ? 'result.approval_reversed' : 'result.rejected';
    await notifyWithRetry(notificationEvent, {
      notification: {
        userId: activity.runnerId,
        type: approved
          ? 'result_approved'
          : (needsClarification
            ? 'result_needs_clarification'
            : reversed ? 'result_approval_reversed' : 'result_rejected'),
        title: notificationTitle,
        message: notificationMessage,
        href: needsClarification
          ? `/runner/submissions/${String(activity._id)}`
          : '/my-registrations',
        metadata: {
          activityId: String(activity._id),
          registrationId: String(activity.registrationId),
          eventId: String(activity.eventId),
          eventTitle
        }
      },
      email: runner.email ? {
        to: runner.email,
        firstName: runner.firstName || 'Runner',
        eventTitle,
        confirmationCode: '',
        elapsedLabel: '',
        rejectionReason: activity.rejectionReason || '',
        reviewNotes: activity.reviewNotes || '',
        ...(needsClarification ? {
          organiserName: 'The event organizer',
          message: activity.reviewNotes || 'Please review your activity and respond to the clarification request.'
        } : {}),
        recipientUserId: activity.runnerId,
        metadata: {
          activityId: String(activity._id),
          registrationId: String(activity.registrationId),
          eventId: String(activity.eventId)
        }
      } : null
    }, {
      source: approved
        ? 'accumulated_activity.review_approve'
        : (needsClarification ? 'accumulated_activity.review_clarify' : 'accumulated_activity.review_reject')
    });

    if (certificateWasIssued) {
      await communicationService.notify('certificate.issued', {
        notification: {
          userId: activity.runnerId,
          type: 'certificate_issued',
          title: 'Certificate Available',
          message: `Your certificate for ${eventTitle} is now available.`,
          href: '/my-registrations',
          metadata: {
            activityId: String(activity._id),
            registrationId: String(activity.registrationId),
            eventId: String(activity.eventId),
            eventTitle
          }
        },
        email: runner.email ? {
          to: runner.email,
          firstName: runner.firstName || 'Runner',
          eventTitle,
          confirmationCode: '',
          certificateUrl: activity.certificate?.url || '',
          recipientUserId: activity.runnerId,
          metadata: {
            activityId: String(activity._id),
            registrationId: String(activity.registrationId),
            eventId: String(activity.eventId)
          }
        } : null
      });
    }
  } catch (error) {
    logger.error('Accumulated activity review notification failed:', {
      error: error.message,
      activityId: String(activity?._id || '')
    });
  }
}

function sumDistance(items) {
  return roundKm(items.reduce((sum, item) => sum + Number(item.distanceKm || 0), 0));
}

function sumElevation(items = []) {
  return items.reduce((sum, item) => sum + Number(item.elevationGain || 0), 0);
}

function formatDistance(value) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return '0';
  return Number(numeric.toFixed(2)).toString();
}

function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function getSubmissionServiceHelpers() {
  return require('./submission.service');
}

function invalidateAccumulatedLeaderboard(eventSlug) {
  if (!eventSlug) return;
  // leaderboard.service imports this module, so load it lazily to avoid a require cycle.
  require('./leaderboard.service').invalidateLeaderboardCache(eventSlug);
}

module.exports = {
  applyAccumulatedAutoApprovalIfEligible,
  createAccumulatedActivitySubmission,
  reviewAccumulatedActivitySubmission,
  respondToAccumulatedClarification,
  reconcileAccumulatedCertificateAfterReview,
  getRegistrationAccumulatedProgress,
  getAccumulatedActivitiesForRegistrations,
  getAccumulatedLeaderboardRows,
  buildAccumulatedProgress,
  validateActivityAgainstEvent
};
