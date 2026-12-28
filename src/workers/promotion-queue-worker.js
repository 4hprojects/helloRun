'use strict';

const logger = require('../utils/logger');
const { START_HOUR, getPromotionDay, runPromotionQueue } = require('../services/promotion-queue.service');

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000;

async function runScheduledPromotionBatch({ now = new Date(), run = runPromotionQueue } = {}) {
  if (getPromotionDay(now).hour < START_HOUR) return null;
  const result = await run();
  if (result.sent) logger.info(`[promotion-queue-worker] Sent ${result.sent} promotion email(s)`);
  return result;
}

function startPromotionQueueWorker({ intervalMs = DEFAULT_INTERVAL_MS } = {}) {
  if (process.env.NODE_ENV === 'test') return null;
  const run = () => runScheduledPromotionBatch().catch((error) => {
    logger.error('[promotion-queue-worker] Batch failed:', error?.message || String(error));
  });
  const startup = setTimeout(run, 20000); if (startup.unref) startup.unref();
  const timer = setInterval(run, intervalMs); if (timer.unref) timer.unref();
  logger.info(`[promotion-queue-worker] Started — interval: ${intervalMs}ms`);
  return timer;
}

module.exports = { runScheduledPromotionBatch, startPromotionQueueWorker };
