'use strict';

const { CAPABILITIES, PROVIDERS } = require('../config/activity-providers');

class ProviderPolicyError extends Error {
  constructor(message, { providerId, capability, reason, status = 403, code = 'external_use_blocked' }) {
    super(message);
    this.name = 'ProviderPolicyError';
    this.status = status;
    this.code = code;
    this.providerId = providerId;
    this.capability = capability;
    this.reason = reason;
  }
}

function ownEntry(object, key) {
  return typeof key === 'string' && Object.hasOwn(object, key) ? object[key] : null;
}

function isFlagOn(name, env) {
  return Boolean(name) && String(env[name] || '').trim().toLowerCase() === 'true';
}

function hasCompleteEvidence(provider, grant) {
  return Boolean(provider.policyReviewedOn && grant.evidence && grant.purpose && grant.retention && grant.scopes?.length);
}

/**
 * Decide whether a provider capability may be used. Denies by default.
 *
 * `grantedScopes` is optional: pass it when a runner's connection is known, so a
 * connection without the needed scope is refused too.
 */
function evaluateCapability(providerId, capability, { env = process.env, grantedScopes, providers = PROVIDERS } = {}) {
  const provider = ownEntry(providers, providerId);
  if (!provider) return { allowed: false, reason: 'unknown_provider' };
  if (!CAPABILITIES.includes(capability)) return { allowed: false, reason: 'unknown_capability' };
  const grant = ownEntry(provider.allowed, capability);
  if (!grant) return { allowed: false, reason: 'not_permitted' };
  if (!hasCompleteEvidence(provider, grant)) return { allowed: false, reason: 'missing_evidence' };
  if (!isFlagOn(provider.releaseFlag, env)) return { allowed: false, reason: 'release_flag_off' };
  if (grantedScopes !== undefined) {
    const held = new Set(String(grantedScopes || '').split(/[\s,]+/).filter(Boolean));
    // `activity:read_all` includes everything `activity:read` does.
    if (held.has('activity:read_all')) held.add('activity:read');
    if (!grant.scopes.every((scope) => held.has(scope))) return { allowed: false, reason: 'missing_scope' };
  }
  return { allowed: true, reason: 'permitted' };
}

function isCapabilityAllowed(providerId, capability, options) {
  return evaluateCapability(providerId, capability, options).allowed;
}

function assertCapability(providerId, capability, options) {
  const decision = evaluateCapability(providerId, capability, options);
  if (decision.allowed) return;
  const disabled = decision.reason === 'release_flag_off';
  throw new ProviderPolicyError(
    disabled ? 'This integration is currently unavailable.' : 'This use of connected activity data is not permitted.',
    {
      providerId,
      capability,
      reason: decision.reason,
      status: disabled ? 503 : 403,
      code: disabled ? 'integration_disabled' : 'external_use_blocked'
    }
  );
}

/** True when a submission's source names a connected provider rather than a manual upload. */
function isConnectedProviderSource(source) {
  const value = String(source || '').trim().toLowerCase();
  if (!value) return false;
  // A bare "coros" source would mean direct sync, whichever COROS route supplied it.
  return Object.hasOwn(PROVIDERS, value) || value === 'coros';
}

/** Refuse a submission that claims to come from a connected provider without permission. */
function assertSubmissionSourcePermitted(source, options) {
  if (!isConnectedProviderSource(source)) return;
  const providerId = String(source).trim().toLowerCase();
  if (isCapabilityAllowed(providerId, 'eventProof', options)) return;
  const label = PROVIDERS[providerId]?.label || 'COROS';
  throw new ProviderPolicyError(`Connected ${label} activities cannot be used as HelloRun event submissions.`, {
    providerId,
    capability: 'eventProof',
    reason: 'not_permitted'
  });
}

module.exports = {
  ProviderPolicyError,
  evaluateCapability,
  isCapabilityAllowed,
  assertCapability,
  isConnectedProviderSource,
  assertSubmissionSourcePermitted
};
