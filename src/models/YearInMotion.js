'use strict';
const mongoose = require('mongoose');
const { Schema } = mongoose;
function model(name, schema) {
  if (process.env.NODE_ENV === 'production') { schema.set('autoIndex', false); schema.set('autoCreate', false); }
  return mongoose.models[name] || mongoose.model(name, schema);
}
const owned = { runnerId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, year: { type: Number, min: 2026, max: 9999, required: true }, version: { type: Number, min: 0, default: 1 } };
const goal = new Schema({ ...owned, targetMeters: { type: Number, min: 100, max: 100000000, default: null } }, { timestamps: true });
goal.index({ runnerId: 1, year: 1 }, { unique: true });
const design = new Schema({ ...owned, settings: { type: Schema.Types.Mixed, default: null } }, { timestamps: true });
design.index({ runnerId: 1, year: 1 }, { unique: true });
const settings = new Schema({ key: { type: String, unique: true, default: 'year-in-motion' }, enabled: { type: Boolean, default: false },
  exportEnabled: { type: Boolean, default: false }, campaignEnabled: { type: Boolean, default: false }, analyticsEnabled: { type: Boolean, default: false },
  publicCopy: { type: String, maxlength: 500, default: 'Your approved HelloRun activity, one year at a time.' },
  version: { type: Number, default: 1 }, changedBy: { type: Schema.Types.ObjectId, ref: 'User' }, reason: { type: String, maxlength: 500 }
}, { timestamps: true });
const telemetry = new Schema({ key: { type: String, required: true, unique: true }, campaign: { type: String, maxlength: 64, required: true },
  event: { type: String, maxlength: 40, required: true }, year: Number, bucket: String,
  expiresAt: { type: Date, required: true }
}, { timestamps: true });
telemetry.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
telemetry.index({ campaign: 1, bucket: 1, event: 1 });
const job = new Schema({ key: { type: String, unique: true, required: true }, runnerId: { type: Schema.Types.ObjectId, required: true }, year: Number,
  state: { type: String, enum: ['pending', 'running', 'succeeded', 'failed'], default: 'pending' }, attempts: { type: Number, default: 0 },
  leaseUntil: Date, completedAt: Date, errorCode: { type: String, maxlength: 60, default: '' }, requestedBy: Schema.Types.ObjectId
}, { timestamps: true });
job.index({ state: 1, leaseUntil: 1, updatedAt: 1 });
module.exports = { Goal: model('AnnualGoal', goal), Design: model('SummaryDesign', design), Settings: model('YearInMotionSettings', settings),
  Telemetry: model('YearInMotionTelemetry', telemetry), Job: model('YearInMotionJob', job) };
