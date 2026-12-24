'use strict';
const mongoose = require('mongoose');
const Submission = require('../models/Submission');
const Activity = require('../models/AccumulatedActivitySubmission');
const { hasRestrictedResidue, hash } = require('../utils/year-in-motion-identity');
const { fail } = require('./year-in-motion.service');
const audit = require('./critical-audit.service');

async function reviewIdentity({ firstId, secondId, decision, reason, actor }) {
  if (![firstId, secondId, actor].every((id) => mongoose.isValidObjectId(id)) || firstId === secondId || !['linked', 'distinct'].includes(decision)) throw fail('Choose two different source references and a supported decision.');
  if (typeof reason !== 'string' || reason.trim().length < 5 || reason.length > 500) throw fail('Give a reason of 5–500 characters.');
  const ids = [firstId, secondId].map((id) => new mongoose.Types.ObjectId(id));
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const standard = await Submission.find({ _id: { $in: ids } }).session(session).lean();
      const accumulated = await Activity.find({ _id: { $in: ids } }).session(session).lean();
      const pair = [...standard, ...accumulated];
      if (pair.length !== 2 || !pair[0].runnerId || String(pair[0].runnerId) !== String(pair[1].runnerId) || pair.some(hasRestrictedResidue)) throw fail('Sources must be permitted records owned by the same runner.', 409);
      const owner = pair[0].runnerId;
      const canonicalIds = pair.map((row) => row.canonicalActivityId).filter(Boolean);
      const match = { runnerId: owner, $or: [{ _id: { $in: ids } }, { canonicalActivityId: { $in: canonicalIds } }] };
      const groups = [await Submission.find(match).session(session).limit(101).lean(), await Activity.find(match).session(session).limit(101).lean()];
      if (groups.some((rows) => rows.length > 100)) throw fail('This identity group requires a bounded operator review.', 409);
      const all = groups.flat();
      if (all.some(hasRestrictedResidue)) throw fail('Restricted source groups cannot be changed.', 409);
      if (decision === 'distinct' && all.length !== 2) throw fail('Review this complete identity group before separating an activity.', 409);
      if (decision === 'linked' && new Set(all.map((row) => hash([row.runDate, row.distanceKm, row.elapsedMs, row.runType, row.activityTiming || 'unknown']))).size !== 1) throw fail('Source metrics conflict. Correct them through the existing submission review first.', 409);
      await audit.recordCriticalAuditEvent({ actorMongoUserId: actor, action: 'year_in_motion.identity_review_requested', targetType: 'year_in_motion', targetId: firstId, notes: `${decision}; related=${secondId}; ${reason.trim()}`, occurredAt: new Date() });
      const canonical = hash([String(owner), ...all.map((row) => String(row._id)).sort(), 'moderation']);
      for (let index = 0; index < groups.length; index += 1) {
        const Model = index === 0 ? Submission : Activity;
        for (const row of groups[index]) {
          await Model.updateOne({ _id: row._id, runnerId: owner }, { $set: {
            canonicalActivityId: decision === 'linked' ? canonical : hash([String(owner), String(row._id), 'distinct']),
            activityIdentityReview: { resolvedWith: all.filter((other) => String(other._id) !== String(row._id)).map((other) => other._id), decision, decidedBy: actor, decidedAt: new Date() }
          } }, { session });
        }
      }
    });
    audit.recordCriticalAuditEventInBackground({ actorMongoUserId: actor, action: 'year_in_motion.identity_reviewed', targetType: 'year_in_motion', targetId: firstId, notes: `${decision}; related=${secondId}; ${reason.trim()}`, occurredAt: new Date() });
  } finally { await session.endSession(); }
}
module.exports = { reviewIdentity };
