'use strict';

// Wrong-password attempts in one session, shared by every form that asks for the current password.

function checkPasswordUpdateThrottle(session) {
  const WINDOW_MS = 15 * 60 * 1000;
  const MAX_ATTEMPTS = 5;
  const now = Date.now();
  if (!session) return { allowed: true, retryMinutes: 0 };

  const state = session.passwordUpdateThrottle || { windowStartedAt: now, attempts: 0 };
  if ((now - Number(state.windowStartedAt || 0)) > WINDOW_MS) {
    session.passwordUpdateThrottle = { windowStartedAt: now, attempts: 0 };
    return { allowed: true, retryMinutes: 0 };
  }

  if (Number(state.attempts || 0) >= MAX_ATTEMPTS) {
    const retryMs = WINDOW_MS - (now - Number(state.windowStartedAt || now));
    return { allowed: false, retryMinutes: Math.max(1, Math.ceil(retryMs / 60000)) };
  }

  return { allowed: true, retryMinutes: 0 };
}

function registerPasswordUpdateAttempt(session, success) {
  if (!session) return;
  const WINDOW_MS = 15 * 60 * 1000;
  const now = Date.now();
  const state = session.passwordUpdateThrottle || { windowStartedAt: now, attempts: 0 };

  if ((now - Number(state.windowStartedAt || 0)) > WINDOW_MS) {
    session.passwordUpdateThrottle = { windowStartedAt: now, attempts: success ? 0 : 1 };
    return;
  }

  if (success) {
    session.passwordUpdateThrottle = { windowStartedAt: now, attempts: 0 };
    return;
  }

  session.passwordUpdateThrottle = {
    windowStartedAt: Number(state.windowStartedAt || now),
    attempts: Number(state.attempts || 0) + 1
  };
}

module.exports = { checkPasswordUpdateThrottle, registerPasswordUpdateAttempt };
