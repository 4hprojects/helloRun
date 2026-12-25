const crypto = require('crypto');
const StravaConnection = require('../models/StravaConnection');
const StravaRevocationJob = require('../models/StravaRevocationJob');
const StravaDeletionReceipt = require('../models/StravaDeletionReceipt');
const CorosStravaBridge = require('../models/CorosStravaBridge');
const User = require('../models/User');
const { encryptToken, decryptToken } = require('./token-encryption.service');
const { assertCapability } = require('./provider-policy.service');
const { providerRequest } = require('../utils/provider-http');
const communicationService = require('./communication.service');
const logger = require('../utils/logger');

const STRAVA_AUTHORIZE_URL = 'https://www.strava.com/oauth/authorize';
const STRAVA_TOKEN_URL = 'https://www.strava.com/oauth/token';
const STRAVA_API_BASE_URL = 'https://www.strava.com/api/v3';
const DEFAULT_SCOPE = 'read,activity:read';
const REFRESH_SKEW_SECONDS = 300;
const MAX_ACTIVITY_PAGE_SIZE = 30;
const REVOCATION_JOB_TTL_MS = 24 * 60 * 60 * 1000;
const REVOCATION_JOB_LEASE_MS = 5 * 60 * 1000;
const REVOCATION_JOB_MAX_ATTEMPTS = 8;
const STRAVA_HOSTS = Object.freeze(['www.strava.com']);
// Must outlast one token request, so a slow refresh cannot be started twice.
const REFRESH_LEASE_MS = 30 * 1000;
const REFRESH_WAIT_MS = 12 * 1000;
const REFRESH_POLL_MS = 200;
let providerBackoffUntil = 0;
let lastQuota = null;

class StravaApiError extends Error {
  constructor(message, { status = 500, code = 'strava_api_error', retryAfter = null, rejectedResources = [] } = {}) {
    super(message);
    this.name = 'StravaApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
    this.rejectedResources = rejectedResources;
  }
}

function assertConfigured() {
  if (!process.env.STRAVA_CLIENT_ID || !process.env.STRAVA_CLIENT_SECRET || !process.env.STRAVA_REDIRECT_URI) {
    throw new Error('Strava integration is not configured.');
  }
}

function buildAuthorizationUrl(state) {
  assertCapability('strava', 'connect');
  assertConfigured();
  const params = new URLSearchParams({
    client_id: process.env.STRAVA_CLIENT_ID,
    redirect_uri: process.env.STRAVA_REDIRECT_URI,
    response_type: 'code',
    approval_prompt: 'auto',
    scope: DEFAULT_SCOPE,
    state: String(state || '')
  });
  return `${STRAVA_AUTHORIZE_URL}?${params.toString()}`;
}

async function exchangeCodeForToken(code) {
  assertConfigured();
  const payload = await postStravaToken({
    client_id: process.env.STRAVA_CLIENT_ID,
    client_secret: process.env.STRAVA_CLIENT_SECRET,
    code,
    grant_type: 'authorization_code'
  });
  return payload;
}

async function saveConnectionFromTokenResponse(userId, tokenPayload, acceptedScopes = '') {
  const athlete = tokenPayload?.athlete || {};
  const stravaAthleteId = Number(athlete.id || 0);
  if (!stravaAthleteId) {
    throw new Error('Strava did not return an athlete account.');
  }

  const athleteName = [athlete.firstname, athlete.lastname].filter(Boolean).join(' ').trim();
  const now = new Date();
  const update = {
    $set: {
      userId,
      stravaAthleteId,
      athleteName,
      accessTokenEncrypted: encryptToken(tokenPayload.access_token),
      refreshTokenEncrypted: encryptToken(tokenPayload.refresh_token),
      expiresAt: Number(tokenPayload.expires_at || 0),
      scope: normalizeAcceptedScopes(acceptedScopes || tokenPayload.scope),
      status: 'connected',
      disconnectedAt: null,
      refreshLeaseId: '',
      refreshLeaseUntil: null,
      updatedAt: now
    },
    $setOnInsert: {
      connectedAt: now
    }
  };

  const existingOwner = await StravaConnection.findOne({
    stravaAthleteId,
    userId: { $ne: userId }
  }).select('_id').lean();
  if (existingOwner) {
    throw new StravaApiError('This Strava account is already connected to another HelloRun account.', {
      status: 409,
      code: 'strava_athlete_conflict'
    });
  }

  try {
    return await StravaConnection.findOneAndUpdate(
      { userId },
      update,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error?.code === 11000) {
      throw new StravaApiError('This Strava account is already connected to another HelloRun account.', {
        status: 409,
        code: 'strava_athlete_conflict'
      });
    }
    throw error;
  }
}

async function getConnectionSummary(userId) {
  const connection = await StravaConnection.findOne({ userId, status: { $in: ['connected', 'revoked'] } })
    .select('stravaAthleteId athleteName scope connectedAt updatedAt lastSyncAt status')
    .lean();
  if (!connection) {
    return { connected: false };
  }
  // Strava refused the saved access. Local data remains until the runner acts.
  if (connection.status === 'revoked') {
    return { connected: false, needsReconnect: true };
  }
  return {
    connected: true,
    stravaAthleteId: connection.stravaAthleteId,
    athleteName: connection.athleteName || '',
    scope: connection.scope || '',
    connectedAt: connection.connectedAt || null,
    updatedAt: connection.updatedAt || null,
    lastSyncAt: connection.lastSyncAt || null
  };
}

async function disconnect(userId, { reason = 'user_disconnect' } = {}) {
  const connection = await StravaConnection.findOne({ userId });
  if (!connection) {
    await CorosStravaBridge.deleteOne({ userId });
    const receipt = await createDeletionReceipt(userId, reason, 'not_needed');
    await sendDeletionConfirmation(userId, receipt);
    return receipt;
  }

  let remoteRevocationStatus = 'completed';
  let queuedToken = '';
  try {
    await revokeToken(decryptToken(connection.refreshTokenEncrypted), 'refresh_token');
  } catch (_error) {
    // Strava answers 200 even for a token it no longer knows. A 400 or 401 means the
    // request or app credentials were wrong, so access may still be live: retry it.
    remoteRevocationStatus = 'queued';
    queuedToken = connection.refreshTokenEncrypted;
  }

  await Promise.all([
    StravaConnection.deleteOne({ _id: connection._id }),
    CorosStravaBridge.deleteOne({ userId })
  ]);
  const receipt = await createDeletionReceipt(userId, reason, remoteRevocationStatus);
  if (queuedToken) await queueRevocation(userId, receipt, queuedToken);
  await sendDeletionConfirmation(userId, receipt);
  return receipt;
}

async function queueRevocation(userId, receipt, encryptedToken) {
  try {
    await StravaRevocationJob.create({
      userId,
      deletionReceiptId: receipt._id,
      encryptedToken,
      tokenType: 'refresh_token',
      retryAt: new Date(),
      expiresAt: new Date(Date.now() + REVOCATION_JOB_TTL_MS)
    });
  } catch (error) {
    receipt.remoteRevocationStatus = 'manual_action_required';
    receipt.remoteRevocationLastErrorCode = String(error.code || 'queue_persistence_failed').slice(0, 80);
    await receipt.save();
  }
}

/**
 * Remove Strava access for accounts that are about to be deleted. Provider revocation is
 * queued, so deleting many users never waits on Strava. No message is sent: the
 * recipient's account is going away.
 */
async function removeConnectionsForDeletedUsers(userIds) {
  const connections = await StravaConnection.find({ userId: { $in: userIds } })
    .select('userId refreshTokenEncrypted')
    .lean();
  for (const connection of connections) {
    const receipt = await createDeletionReceipt(connection.userId, 'account_deletion', 'queued');
    await queueRevocation(connection.userId, receipt, connection.refreshTokenEncrypted);
    await StravaConnection.deleteOne({ _id: connection._id });
  }
  return connections.length;
}

async function disconnectByAthleteId(stravaAthleteId) {
  const connection = await StravaConnection.findOne({ stravaAthleteId });
  if (!connection) return null;
  const userId = connection.userId;
  await Promise.all([
    StravaConnection.deleteOne({ _id: connection._id }),
    CorosStravaBridge.deleteOne({ userId })
  ]);
  const receipt = await createDeletionReceipt(userId, 'provider_deauthorization', 'not_needed');
  await sendDeletionConfirmation(userId, receipt);
  return receipt;
}

async function getConnectedAccount(userId) {
  const connection = await StravaConnection.findOne({ userId, status: 'connected' });
  if (!connection) {
    throw new Error('Connect Strava before importing activities.');
  }
  return connection;
}

async function getValidAccessToken(connection) {
  if (hasFreshToken(connection)) return decryptToken(connection.accessTokenEncrypted);
  return refreshAccessToken(connection);
}

function hasFreshToken(connection, now = Date.now()) {
  return Number(connection.expiresAt || 0) > Math.floor(now / 1000) + REFRESH_SKEW_SECONDS;
}

/**
 * Strava invalidates the old refresh token when it issues a new one, so only one request
 * may refresh a connection at a time, across every server process.
 */
async function refreshAccessToken(connection, { waitMs = REFRESH_WAIT_MS, pollMs = REFRESH_POLL_MS } = {}) {
  assertConfigured();
  const deadline = Date.now() + waitMs;
  for (;;) {
    const now = new Date();
    const leaseId = crypto.randomUUID();
    const leased = await StravaConnection.findOneAndUpdate(
      {
        _id: connection._id,
        status: 'connected',
        // Someone who already refreshed has moved expiresAt forward.
        expiresAt: { $lte: Math.floor(now.getTime() / 1000) + REFRESH_SKEW_SECONDS },
        $or: [{ refreshLeaseUntil: null }, { refreshLeaseUntil: { $lte: now } }]
      },
      { $set: { refreshLeaseId: leaseId, refreshLeaseUntil: new Date(now.getTime() + REFRESH_LEASE_MS) } },
      { new: true }
    );
    if (leased) return refreshWithLease(leased, leaseId);

    const current = await StravaConnection.findById(connection._id);
    if (!current || current.status !== 'connected') {
      throw new StravaApiError('Reconnect Strava to view your activities.', { status: 409, code: 'strava_reconnect_required' });
    }
    if (hasFreshToken(current)) return decryptToken(current.accessTokenEncrypted);
    if (Date.now() >= deadline) {
      throw new StravaApiError('Strava is still being contacted. Please try again in a moment.', { status: 503, code: 'strava_refresh_busy', retryAfter: 5 });
    }
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

async function refreshWithLease(connection, leaseId) {
  const ownLease = { _id: connection._id, refreshLeaseId: leaseId };
  const releaseLease = { refreshLeaseId: '', refreshLeaseUntil: null };
  let payload;
  try {
    payload = await postStravaToken({
      client_id: process.env.STRAVA_CLIENT_ID,
      client_secret: process.env.STRAVA_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: decryptToken(connection.refreshTokenEncrypted)
    });
  } catch (error) {
    const revoked = isRefreshTokenRejected(error);
    await StravaConnection.updateOne(ownLease, {
      $set: { ...releaseLease, ...(revoked ? { status: 'revoked', updatedAt: new Date() } : {}) }
    }).catch(() => {});
    if (revoked) {
      throw new StravaApiError('Reconnect Strava to view your activities.', { status: 409, code: 'strava_reconnect_required' });
    }
    throw error;
  }

  const saved = await StravaConnection.updateOne(ownLease, {
    $set: {
      ...releaseLease,
      accessTokenEncrypted: encryptToken(payload.access_token),
      refreshTokenEncrypted: encryptToken(payload.refresh_token),
      expiresAt: Number(payload.expires_at || 0),
      updatedAt: new Date()
    }
  });
  if (saved.matchedCount === 0) {
    // The runner disconnected meanwhile: do not leave this token live. After a reconnect
    // there is a newer grant, and revoking here could end that one too.
    const reconnected = await StravaConnection.exists({ _id: connection._id });
    if (!reconnected) await revokeToken(payload.refresh_token).catch(() => {});
    throw new StravaApiError('Reconnect Strava to view your activities.', { status: 409, code: 'strava_reconnect_required' });
  }
  return payload.access_token;
}

/** Outages, rate limits and wrong app credentials are not the runner's token failing. */
function isRefreshTokenRejected(error) {
  if (![400, 401].includes(Number(error?.status || 0))) return false;
  return !(error.rejectedResources || []).includes('application');
}

async function fetchRecentActivities(userId, query = {}) {
  const connection = await getConnectedAccount(userId);
  assertCapability('strava', 'privateView', { grantedScopes: connection.scope });
  const accessToken = await getValidAccessToken(connection);
  const params = normalizeActivityQuery(query);

  const payload = await fetchStravaJson(`/athlete/activities?${params.toString()}`, accessToken);
  const viewedAt = new Date();
  // Updates in place: the runner may have disconnected while Strava was answering.
  await StravaConnection.updateOne({ _id: connection._id }, { $set: { lastSyncAt: viewedAt, updatedAt: viewedAt } });
  return {
    connection: {
      stravaAthleteId: connection.stravaAthleteId,
      athleteName: connection.athleteName || ''
    },
    activities: Array.isArray(payload) ? payload.map(normalizeActivitySummary) : []
  };
}

async function postStravaToken(body) {
  const response = await providerRequest(STRAVA_TOKEN_URL, {
    allowedHosts: STRAVA_HOSTS,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = response.payload || {};
  if (!response.ok) {
    throw buildApiError(response, payload, 'Strava token request failed.');
  }
  return payload;
}

async function fetchStravaJson(path, accessToken) {
  assertProviderCapacity();
  const response = await providerRequest(`${STRAVA_API_BASE_URL}${path}`, {
    allowedHosts: STRAVA_HOSTS,
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`
    }
  });
  applyQuotaHeaders(response.headers, response.status);
  const payload = response.payload || {};
  if (!response.ok) {
    throw buildApiError(response, payload, 'Strava API request failed.');
  }
  return payload;
}

function parseQuotaHeader(value) {
  const parts = String(value || '').split(',').map((part) => Number.parseInt(part.trim(), 10));
  return parts.length >= 2 && parts.every((part) => Number.isSafeInteger(part) && part >= 0)
    ? { short: parts[0], daily: parts[1] }
    : null;
}

function applyQuotaHeaders(headers, status = 200, now = Date.now()) {
  const limits = parseQuotaHeader(headers?.get?.('x-ratelimit-limit'));
  const usage = parseQuotaHeader(headers?.get?.('x-ratelimit-usage'));
  lastQuota = limits && usage ? { limits, usage, observedAt: new Date(now) } : lastQuota;
  const retryAfterSeconds = Number.parseInt(headers?.get?.('retry-after'), 10);
  if (Number(status) === 429) {
    providerBackoffUntil = Math.max(providerBackoffUntil, now + ((Number.isSafeInteger(retryAfterSeconds) && retryAfterSeconds > 0 ? retryAfterSeconds : 60) * 1000));
  } else if (limits && usage && (usage.short >= limits.short || usage.daily >= limits.daily)) {
    providerBackoffUntil = Math.max(providerBackoffUntil, now + (15 * 60 * 1000));
  }
  return lastQuota;
}

function assertProviderCapacity(now = Date.now()) {
  if (providerBackoffUntil <= now) return;
  const retryAfter = Math.max(1, Math.ceil((providerBackoffUntil - now) / 1000));
  throw new StravaApiError('Strava request capacity is temporarily exhausted.', {
    status: 429,
    code: 'strava_rate_limited',
    retryAfter
  });
}

async function revokeToken(token, tokenType = 'refresh_token') {
  assertConfigured();
  const basic = Buffer.from(`${process.env.STRAVA_CLIENT_ID}:${process.env.STRAVA_CLIENT_SECRET}`).toString('base64');
  const response = await providerRequest('https://www.strava.com/oauth/revoke', {
    allowedHosts: STRAVA_HOSTS,
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json'
    },
    body: new URLSearchParams({ token, token_type_hint: tokenType }).toString()
  });
  if (!response.ok) {
    const payload = response.payload || {};
    throw buildApiError(response, payload, 'Strava token revocation failed.');
  }
  return true;
}

async function processRevocationJobs({
  limit = 20,
  now = new Date(),
  JobModel = StravaRevocationJob,
  ReceiptModel = StravaDeletionReceipt,
  revoke = revokeToken
} = {}) {
  const staleBefore = new Date(now.getTime() - REVOCATION_JOB_LEASE_MS);
  const recovery = await JobModel.updateMany(
    {
      status: 'processing',
      $or: [{ lockedAt: { $lte: staleBefore } }, { lockedAt: null }, { lockedAt: { $exists: false } }],
      expiresAt: { $gt: now }
    },
    { $set: { status: 'failed', retryAt: now, lockedAt: null, lastErrorCode: 'processing_lease_expired' } }
  );

  const expiredJobs = await JobModel.find({
    status: { $in: ['pending', 'processing', 'failed'] },
    expiresAt: { $lte: now }
  }).limit(100);
  for (const job of expiredJobs) {
    if (job.deletionReceiptId) {
      await ReceiptModel.updateOne(
        { _id: job.deletionReceiptId },
        { $set: { remoteRevocationStatus: 'exhausted', remoteRevocationLastErrorCode: job.lastErrorCode || 'retry_window_expired' } }
      );
    }
    await job.deleteOne();
  }

  const result = {
    processed: 0,
    completed: 0,
    failed: 0,
    exhausted: 0,
    recovered: Number(recovery.modifiedCount || 0)
  };
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  for (let index = 0; index < safeLimit; index += 1) {
    const job = await JobModel.findOneAndUpdate(
      {
        status: { $in: ['pending', 'failed'] },
        attempts: { $lt: REVOCATION_JOB_MAX_ATTEMPTS },
        retryAt: { $lte: now },
        expiresAt: { $gt: now }
      },
      { $set: { status: 'processing', lockedAt: now } },
      { sort: { retryAt: 1, _id: 1 }, new: true }
    );
    if (!job) break;
    result.processed += 1;
    try {
      await revoke(decryptToken(job.encryptedToken), job.tokenType);
      if (job.deletionReceiptId) {
        await ReceiptModel.updateOne(
          { _id: job.deletionReceiptId },
          { $set: { remoteRevocationStatus: 'completed', remoteRevocationCompletedAt: now, remoteRevocationLastErrorCode: '' } }
        );
      }
      await job.deleteOne();
      result.completed += 1;
    } catch (error) {
      job.attempts += 1;
      job.lastErrorCode = String(error.code || error.status || 'revocation_failed').slice(0, 80);
      job.lockedAt = null;
      if (job.attempts >= REVOCATION_JOB_MAX_ATTEMPTS) {
        job.status = 'exhausted';
        if (job.deletionReceiptId) {
          await ReceiptModel.updateOne(
            { _id: job.deletionReceiptId },
            { $set: { remoteRevocationStatus: 'exhausted', remoteRevocationLastErrorCode: job.lastErrorCode } }
          );
        }
        result.exhausted += 1;
      } else {
        job.status = 'failed';
        job.retryAt = new Date(now.getTime() + Math.min(60 * 60 * 1000, 30_000 * (2 ** job.attempts)));
        result.failed += 1;
      }
      await job.save();
    }
  }
  return result;
}

/**
 * MongoDB may expire a revocation job before the worker sees it, which would leave its
 * receipt saying "queued" for ever. Every job is gone by the end of this window.
 */
async function closeStrandedReceipts({ now = new Date(), ReceiptModel = StravaDeletionReceipt } = {}) {
  const result = await ReceiptModel.updateMany(
    { remoteRevocationStatus: 'queued', createdAt: { $lte: new Date(now.getTime() - REVOCATION_JOB_TTL_MS - 60 * 60 * 1000) } },
    { $set: { remoteRevocationStatus: 'exhausted', remoteRevocationLastErrorCode: 'retry_window_expired' } }
  );
  return Number(result.modifiedCount || 0);
}

function getProviderQuota(now = Date.now()) {
  return { ...(lastQuota || {}), backoffUntil: providerBackoffUntil > now ? new Date(providerBackoffUntil) : null };
}

function normalizeActivityQuery(query = {}) {
  const params = new URLSearchParams();
  for (const key of ['after', 'before']) {
    const value = Number.parseInt(query[key], 10);
    if (Number.isSafeInteger(value) && value > 0) params.set(key, String(value));
  }
  const page = Number.parseInt(query.page, 10);
  params.set('page', String(Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100) : 1));
  const perPage = Number.parseInt(query.per_page, 10);
  params.set('per_page', String(Number.isSafeInteger(perPage) ? Math.min(Math.max(perPage, 1), MAX_ACTIVITY_PAGE_SIZE) : MAX_ACTIVITY_PAGE_SIZE));
  return params;
}

function normalizeAcceptedScopes(value) {
  const scopes = String(value || '').split(',').map((scope) => scope.trim()).filter(Boolean);
  if (!scopes.includes('activity:read')) {
    throw new StravaApiError('Strava activity permission was not granted.', {
      status: 400,
      code: 'strava_scope_declined'
    });
  }
  return [...new Set(scopes)].sort().join(',');
}

function buildApiError(response, payload, fallback) {
  const status = Number(response.status || 500);
  const retryAfter = response.headers?.get?.('retry-after');
  const code = status === 429 ? 'strava_rate_limited' : status === 401 ? 'strava_unauthorized' : 'strava_api_error';
  const rejectedResources = (Array.isArray(payload?.errors) ? payload.errors : [])
    .map((item) => String(item?.resource || '').toLowerCase());
  return new StravaApiError(payload?.message || payload?.error || fallback, { status, code, retryAfter, rejectedResources });
}

function createDeletionReceipt(userId, reason, remoteRevocationStatus) {
  return StravaDeletionReceipt.create({
    userId,
    reason,
    localDeletionCompletedAt: new Date(),
    remoteRevocationStatus
  });
}

async function sendDeletionConfirmation(userId, receipt) {
  try {
    const user = await User.findById(userId).select('email firstName').lean();
    if (!user) return null;
    const receiptId = String(receipt._id);
    const completedAt = receipt.localDeletionCompletedAt || receipt.createdAt || new Date();
    const remoteRevocationStatus = String(receipt.remoteRevocationStatus || 'not_needed');
    return communicationService.notify('integration.strava_disconnected', {
      notification: {
        userId,
        type: 'strava_disconnected',
        title: 'Strava connection deleted',
        message: `HelloRun deleted your local Strava connection data. Receipt ${receiptId}. Remote revocation status: ${remoteRevocationStatus}.`,
        href: '/runner/profile#integrations',
        dedupeKey: `strava-deletion:${receiptId}`,
        metadata: { receiptId, completedAt, remoteRevocationStatus }
      },
      email: {
        to: user.email,
        firstName: user.firstName,
        receiptId,
        completedAt,
        remoteRevocationStatus
      }
    });
  } catch (error) {
    logger.error('[strava] Failed to send deletion confirmation:', error.message);
    return null;
  }
}

function normalizeActivitySummary(activity = {}) {
  const distanceMeters = Number(activity.distance || 0);
  const movingTimeSeconds = Number(activity.moving_time || 0);
  const elapsedTimeSeconds = Number(activity.elapsed_time || movingTimeSeconds || 0);
  return {
    id: Number(activity.id || 0),
    name: String(activity.name || 'Untitled activity').trim(),
    type: String(activity.type || activity.sport_type || '').trim(),
    sportType: String(activity.sport_type || activity.type || '').trim(),
    distanceMeters,
    distanceKm: roundDistanceKm(distanceMeters / 1000),
    movingTimeSeconds,
    elapsedTimeSeconds,
    startDate: activity.start_date || '',
    startDateLocal: activity.start_date_local || activity.start_date || '',
    timezone: String(activity.timezone || '').trim(),
    elevationGain: numberOrNull(activity.total_elevation_gain),
    averageSpeed: numberOrNull(activity.average_speed),
    stravaUrl: activity.id ? `https://www.strava.com/activities/${activity.id}` : ''
  };
}

function normalizeActivityDetail(activity = {}) {
  return {
    ...normalizeActivitySummary(activity),
    athleteId: Number(activity.athlete?.id || 0),
    description: String(activity.description || '').trim().slice(0, 500)
  };
}

function roundDistanceKm(value) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(numeric * 100) / 100;
}

function numberOrNull(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

module.exports = {
  buildAuthorizationUrl,
  exchangeCodeForToken,
  saveConnectionFromTokenResponse,
  getConnectionSummary,
  disconnect,
  disconnectByAthleteId,
  removeConnectionsForDeletedUsers,
  closeStrandedReceipts,
  getProviderQuota,
  fetchRecentActivities,
  normalizeActivitySummary,
  normalizeActivityDetail,
  revokeToken,
  processRevocationJobs,
  sendDeletionConfirmation,
  StravaApiError,
  _private: {
    REVOCATION_JOB_LEASE_MS,
    REVOCATION_JOB_MAX_ATTEMPTS,
    getValidAccessToken,
    refreshAccessToken,
    isRefreshTokenRejected,
    normalizeAcceptedScopes,
    normalizeActivityQuery,
    buildApiError,
    parseQuotaHeader,
    applyQuotaHeaders,
    assertProviderCapacity,
    resetProviderThrottleForTests() { providerBackoffUntil = 0; lastQuota = null; }
  }
};
