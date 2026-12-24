'use strict';

const logger = require('../utils/logger');
const { processMerchFollowUps } = require('../services/merch-offer.service');

function startMerchOfferWorker({ intervalMs = 60 * 60 * 1000 } = {}) {
  let isRunning = false;
  const run = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      const { sent } = await processMerchFollowUps();
      if (sent) logger.info(`[merch-offer-worker] Sent ${sent} offer(s)`);
    } catch (error) {
      logger.error('[merch-offer-worker] Batch failed:', error.message);
    } finally {
      isRunning = false;
    }
  };
  const startup = setTimeout(run, 30000); if (startup.unref) startup.unref();
  const timer = setInterval(run, intervalMs); if (timer.unref) timer.unref();
  logger.info(`[merch-offer-worker] Started — interval: ${intervalMs}ms`);
  return timer;
}

module.exports = { startMerchOfferWorker };
