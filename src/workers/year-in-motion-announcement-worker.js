'use strict';
const { runCycle } = require('../services/year-in-motion-announcement.service');
const logger = require('../utils/logger');
let timer;
let running = false;
function startYearInMotionAnnouncementWorker() {
  if (process.env.NODE_ENV === 'test' || timer) return timer;
  const run = async () => {
    if (running) return;
    running = true;
    try { await runCycle(); } catch (error) { logger.error('[year-in-motion-announcement] Cycle failed:', error.message); }
    finally { running = false; }
  };
  const startup = setTimeout(run, 30000);
  startup.unref();
  timer = setInterval(run, 15 * 60 * 1000);
  timer.unref();
  return timer;
}
module.exports = { startYearInMotionAnnouncementWorker };
