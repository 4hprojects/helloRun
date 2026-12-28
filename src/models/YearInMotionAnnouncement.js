'use strict';
const mongoose = require('mongoose');
const { Schema } = mongoose;
const delivery = new Schema({
  runnerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  year: { type: Number, required: true },
  period: { type: String, enum: ['preview', 'recap'], required: true },
  state: { type: String, enum: ['pending', 'sending', 'sent', 'suppressed', 'review'], default: 'pending' },
  claimUntil: Date, firstAttemptAt: Date, lastAttemptAt: Date, sentAt: Date,
  lastError: { type: String, default: '', maxlength: 500 }
}, { timestamps: true });
delivery.index({ runnerId: 1, year: 1, period: 1 }, { unique: true });
delivery.index({ state: 1, claimUntil: 1, createdAt: 1 });
const quota = new Schema({ date: { type: String, unique: true, required: true }, attempts: { type: Number, default: 0 } });
module.exports = {
  Delivery: mongoose.models.YearInMotionAnnouncementDelivery || mongoose.model('YearInMotionAnnouncementDelivery', delivery),
  DailyQuota: mongoose.models.YearInMotionAnnouncementQuota || mongoose.model('YearInMotionAnnouncementQuota', quota)
};
