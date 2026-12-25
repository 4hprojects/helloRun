'use strict';

/**
 * Shared OAuth building blocks for connected activity providers.
 *
 * Google sign-in is deliberately separate: it identifies a person, while these flows
 * attach an outside account to someone who is already signed in.
 */

const crypto = require('crypto');

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_RETURN_TO = '/runner/profile';
const RETURN_TO_PATTERN = /^\/(?:runner|my-registrations|events)(?:\/|$)/;
const LOCAL_ORIGIN = 'https://hellorun.local';

class OAuthFlowError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'OAuthFlowError';
    this.status = 400;
    this.code = code;
  }
}

function boundedString(value, maxLength) {
  const text = typeof value === 'string' ? value : '';
  return text.length <= maxLength ? text : '';
}

function safeEqual(left, right) {
  const a = Buffer.from(boundedString(left, 128));
  const b = Buffer.from(boundedString(right, 128));
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Return a same-site path from a short list of sections, or the profile page. */
function getSafeReturnTo(value) {
  const raw = String(value || '').trim();
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return DEFAULT_RETURN_TO;
  let url;
  try {
    url = new URL(raw, LOCAL_ORIGIN);
  } catch (_error) {
    return DEFAULT_RETURN_TO;
  }
  // Check the resolved path: `/runner/..//evil.example` resolves to `//evil.example`.
  if (url.origin !== LOCAL_ORIGIN || !RETURN_TO_PATTERN.test(url.pathname)) return DEFAULT_RETURN_TO;
  return `${url.pathname}${url.search}${url.hash}`;
}

function createPkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge, codeChallengeMethod: 'S256' };
}

/**
 * Start a flow and store its state in the session. The state is bound to the provider,
 * the signed-in user and, by living there, to this session.
 */
function beginFlow(session, sessionKey, { provider, userId, returnTo, pkce = false, now = Date.now() }) {
  if (!provider || !userId) throw new Error('An OAuth flow needs a provider and a signed-in user.');
  const state = crypto.randomBytes(24).toString('hex');
  const pair = pkce ? createPkcePair() : null;
  session[sessionKey] = {
    provider,
    state,
    userId: String(userId),
    createdAt: now,
    returnTo: getSafeReturnTo(returnTo),
    ...(pair ? { codeVerifier: pair.codeVerifier } : {})
  };
  return { state, codeChallenge: pair?.codeChallenge || '', codeChallengeMethod: pair?.codeChallengeMethod || '' };
}

/**
 * Check a callback against the stored flow. The stored flow is removed first, so a state
 * works once whether or not the check passes.
 */
function consumeFlow(session, sessionKey, { provider, userId, state, now = Date.now() }) {
  const flow = session?.[sessionKey];
  if (session) delete session[sessionKey];
  const createdAt = Number(flow?.createdAt);
  const age = now - createdAt;
  const valid = Boolean(flow) &&
    flow.provider === provider &&
    String(userId || '') !== '' &&
    String(flow.userId) === String(userId) &&
    Number.isFinite(createdAt) && age >= 0 && age <= OAUTH_STATE_TTL_MS &&
    safeEqual(flow.state, state);
  if (!valid) throw new OAuthFlowError('Invalid connection state. Please try again.', 'oauth_state_invalid');
  return { returnTo: getSafeReturnTo(flow.returnTo), codeVerifier: flow.codeVerifier || '' };
}

/** Persist the session now, so a consumed state cannot be read by a parallel callback. */
function saveSession(session) {
  if (typeof session?.save !== 'function') return Promise.resolve();
  return new Promise((resolve, reject) => session.save((error) => (error ? reject(error) : resolve())));
}

module.exports = {
  OAUTH_STATE_TTL_MS,
  DEFAULT_RETURN_TO,
  OAuthFlowError,
  boundedString,
  safeEqual,
  getSafeReturnTo,
  createPkcePair,
  beginFlow,
  consumeFlow,
  saveSession
};
