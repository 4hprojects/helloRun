'use strict';

const logger = require('../utils/logger');
const { processEditSuggestions } = require('../services/edit-suggestion-schedule.service');

function startEditSuggestionWorker({ intervalMs = 10 * 60 * 1000 } = {}) {
  let isRunning = false;
  const run = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      const { reminded, expired, superseded, failed } = await processEditSuggestions();
      if (reminded || expired || superseded || failed) {
        logger.info(`[edit-suggestion-worker] reminded ${reminded}, expired ${expired}, superseded ${superseded}, failed ${failed}`);
      }
    } catch (error) {
      logger.error('[edit-suggestion-worker] Batch failed:', error.message);
    } finally {
      isRunning = false;
    }
  };
  const startup = setTimeout(run, 7000); if (startup.unref) startup.unref();
  const timer = setInterval(run, intervalMs); if (timer.unref) timer.unref();
  logger.info(`[edit-suggestion-worker] Started — interval: ${intervalMs}ms`);
  return timer;
}

module.exports = { startEditSuggestionWorker };
