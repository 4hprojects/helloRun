const mongoose = require('mongoose');

// Emails used from the shared admin promotion allowance on one platform-local day.
// The day is the _id, so the limit holds across processes without waiting for an index build.
// DailyEmailUsage is separate: it counts all provider email by UTC day.
const promotionDailyUsageSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    count: { type: Number, default: 0, min: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('PromotionDailyUsage', promotionDailyUsageSchema);
