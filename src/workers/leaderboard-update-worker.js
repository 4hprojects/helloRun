'use strict';

const logger = require('../utils/logger');
const { processDueJobs, reconcile } = require('../services/leaderboard-update.service');
const { isReadModelEnabled } = require('../services/leaderboard-dirty.service');

function startLeaderboardUpdateWorker({ intervalMs = 5000, reconcileMs = 60 * 60 * 1000 } = {}) {
  if (!isReadModelEnabled()) return null;
  let isRunning = false;
  const guard = (task, label) => async () => {
    if (isRunning) return false;
    isRunning = true;
    try {
      await task();
    } catch (error) {
      logger.error(`[leaderboard-update-worker] ${label} failed:`, error.message);
    } finally {
      isRunning = false;
    }
    return true;
  };
  const drain = guard(() => processDueJobs(), 'Batch');
  const check = guard(async () => {
    const summary = await reconcile();
    logger.info(`[leaderboard-update-worker] Reconciled ${summary.checked}, marked ${summary.dirtied}, removed ${summary.removed}`);
  }, 'Reconciliation');
  // Readers trust nothing until this first check has run, so retry until it gets a turn.
  const first = async () => {
    if (!await check()) setTimeout(first, intervalMs).unref?.();
  };
  setTimeout(first, 3000).unref?.();
  const timers = [setInterval(drain, intervalMs), setInterval(check, reconcileMs)];
  timers.forEach((timer) => timer.unref?.());
  logger.info(`[leaderboard-update-worker] Started — interval: ${intervalMs}ms`);
  return timers;
}

module.exports = { startLeaderboardUpdateWorker };
