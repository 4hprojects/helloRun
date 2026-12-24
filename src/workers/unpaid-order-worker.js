'use strict';

const logger = require('../utils/logger');
const { processUnpaidOrders } = require('../services/unpaid-order.service');
const { processUnpaidUpgrades } = require('../services/package-upgrade.service');

function startUnpaidOrderWorker({ intervalMs = 5 * 60 * 1000 } = {}) {
  let isRunning = false;
  const run = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      for (const [label, process] of [['registrations', processUnpaidOrders], ['merch orders', processUnpaidUpgrades]]) {
        // eslint-disable-next-line no-await-in-loop
        const { reminded, closed, failed } = await process();
        if (reminded || closed || failed) {
          logger.info(`[unpaid-order-worker] ${label}: reminded ${reminded}, closed ${closed}, failed ${failed}`);
        }
      }
    } catch (error) {
      logger.error('[unpaid-order-worker] Batch failed:', error.message);
    } finally {
      isRunning = false;
    }
  };
  const startup = setTimeout(run, 5000); if (startup.unref) startup.unref();
  const timer = setInterval(run, intervalMs); if (timer.unref) timer.unref();
  logger.info(`[unpaid-order-worker] Started — interval: ${intervalMs}ms`);
  return timer;
}

module.exports = { startUnpaidOrderWorker };
