'use strict';

const { createHash } = require('node:crypto');
const { Schema } = require('mongoose');
const { isConnectedProviderSource } = require('../services/provider-policy.service');

const POLICY_VERSION = 'yim-1.3.0';
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function legacyIdentityId(row) {
  if (!row.submissionAttemptId) return '';
  if (row.proof?.key && /^[a-f0-9]{64}$/i.test(row.proof?.hash || '')) return hash([String(row.runnerId), row.submissionAttemptId, row.proof.key, row.proof.hash, 'legacy-linked']);
  return /^[a-f0-9]{64}$/i.test(row.activityFile?.hash || '')
    ? hash([String(row.runnerId), row.submissionAttemptId, 'manual-file', row.activityFile.hash, 'legacy-linked']) : '';
}

function hasRestrictedResidue(row = {}) {
  const payload = row.stravaActivity?.toObject?.() || row.stravaActivity || {};
  return row.yimRestrictedProviderResidue === true || Object.values(payload).some((value) => value !== null && value !== undefined && value !== '')
    || isConnectedProviderSource(row.source) || row.validation?.method === 'strava'
    || row.activityUrl?.provider === 'strava' || /strava\.com/i.test(row.activityUrl?.normalizedUrl || '')
    || row.activityUrlVerification?.method === 'authorized_api'
    || Boolean(row.stravaActivity?.id || row.stravaActivity?.importedAt)
    || /^strava:/i.test(row.proof?.hash || '')
    || /strava\.com/i.test(row.proof?.url || '')
    || row.activityProvenance?.restricted === true;
}

function identityFields(row) {
  if (hasRestrictedResidue(row) || row.source && row.source !== 'manual_upload'
    || row.activityProvenance?.origin && row.activityProvenance.origin !== 'first_party_submission') return {};
  const proofKey = String(row.proof?.key || '');
  const proofHash = String(row.proof?.hash || '');
  const runner = String(row.runnerId || '');
  const date = row.runDate ? new Date(row.runDate) : null;
  const result = {};
  if (runner && proofKey && /^[a-f0-9]{64}$/i.test(proofHash)) {
    result.canonicalActivityId = hash([runner, proofKey, proofHash]);
  } else if (runner && /^[a-f0-9]{64}$/i.test(row.activityFile?.hash || '')) {
    result.canonicalActivityId = hash([runner, 'manual-file', row.activityFile.hash]);
  }
  if (date && Number.isFinite(date.getTime())) {
    result.activityAttribution = {
      version: 1,
      strategy: date.toISOString().endsWith('T00:00:00.000Z') ? 'calendar_date' : 'instant',
      localDate: date.toISOString().endsWith('T00:00:00.000Z') ? date.toISOString().slice(0, 10) : ''
    };
  }
  result.activityProvenance = { version: 1, origin: 'first_party_submission', restricted: false };
  // New submission forms and onsite results supply elapsed time, never provider moving time.
  result.activityTiming = row.activityUrl?.providerActivityId || row.activityFile && row.elapsedMs !== row.activityFile.elapsedMs ? 'unknown' : 'elapsed';
  return result;
}

function applyYearInMotionIdentity(schema) {
  // Production index/collection writes require the separate owner migration gate.
  if (process.env.NODE_ENV === 'production') { schema.set('autoIndex', false); schema.set('autoCreate', false); }
  schema.add({
    canonicalActivityId: { type: String, maxlength: 64, default: '', index: true },
    activityAttribution: {
      version: Number,
      strategy: { type: String, enum: ['calendar_date', 'instant'] },
      localDate: { type: String, maxlength: 10 }
    },
    activityProvenance: { version: Number, origin: String, restricted: Boolean },
    activityTiming: { type: String, enum: ['elapsed', 'moving', 'unknown'], default: 'unknown' },
    activityIdentityReview: {
      resolvedWith: [{ type: Schema.Types.ObjectId }],
      decision: { type: String, enum: ['linked', 'distinct'] },
      decidedBy: { type: Schema.Types.ObjectId },
      decidedAt: Date
    }
  });
  schema.index({ runnerId: 1, status: 1, runDate: 1 });
  schema.index({ runnerId: 1, _id: 1 });
  schema.pre('validate', function assignIdentity(next) {
    if (this.isNew || this.isModified('proof.key') || this.isModified('proof.hash') || this.isModified('activityFile.hash')) {
      const fields = identityFields(this);
      if (this.activityAttribution?.strategy === 'instant' || this.isNew && this.activityAttribution?.strategy) delete fields.activityAttribution;
      Object.assign(this, fields);
    } else if (this.isModified('runDate') && this.activityAttribution?.strategy !== 'instant') this.activityAttribution = identityFields(this).activityAttribution;
    next();
  });
  schema.pre('findOneAndUpdate', function refreshAttribution(next) {
    const update = this.getUpdate() || {};
    const runDate = update.$set?.runDate;
    if (runDate && !update.$set.activityAttribution?.strategy) update.$set.activityAttribution = identityFields({ runDate }).activityAttribution;
    next();
  });
}

module.exports = { POLICY_VERSION, hash, legacyIdentityId, hasRestrictedResidue, identityFields, applyYearInMotionIdentity };
