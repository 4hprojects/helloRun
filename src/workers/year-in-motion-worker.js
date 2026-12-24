'use strict';
const { Job } = require('../models/YearInMotion');
const { getSettings, operatorEnabled, getSummary } = require('../services/year-in-motion.service');
let timer;
let busy = false;
async function processBatch() {
  if (busy || !operatorEnabled()) return;
  busy = true;
  try {
    if (!(await getSettings()).enabled) return;
    const now = new Date();
    await Job.updateMany({ state: 'running', attempts: { $gte: 3 }, leaseUntil: { $lt: now } }, { $set: { state: 'failed', errorCode: 'lease_exhausted', leaseUntil: null } });
    for (let count = 0; count < 5; count += 1) {
      if (!(await getSettings()).enabled) break;
      const job = await Job.findOneAndUpdate({ attempts: { $lt: 3 }, $or: [{ state: 'pending' }, { state: 'running', leaseUntil: { $lt: now } }] },
        { $set: { state: 'running', leaseUntil: new Date(now.getTime() + 60000) }, $inc: { attempts: 1 } }, { new: true, sort: { updatedAt: 1 } });
      if (!job) break;
      try {
        await getSummary(job.runnerId, job.year);
        await Job.updateOne({ _id: job._id, leaseUntil: job.leaseUntil }, { $set: { state: 'succeeded', completedAt: new Date(), leaseUntil: null } });
      } catch (_) {
        await Job.updateOne({ _id: job._id, leaseUntil: job.leaseUntil }, { $set: { state: job.attempts >= 3 ? 'failed' : 'pending', errorCode: 'recompute_failed', leaseUntil: null } });
      }
    }
  } finally { busy = false; }
}
function startYearInMotionWorker() {
  if (timer) return;
  timer = setInterval(() => processBatch().catch(() => {}), 30000);
  timer.unref();
}
function stopYearInMotionWorker() { clearInterval(timer); timer = null; }
module.exports = { processBatch, startYearInMotionWorker, stopYearInMotionWorker };
