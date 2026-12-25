'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { CAPABILITIES, PROVIDERS } = require('../src/config/activity-providers');
const policy = require('../src/services/provider-policy.service');
const { applyRestrictedProviderScope } = require('../src/utils/restricted-provider-scope');
const Submission = require('../src/models/Submission');
const AccumulatedActivitySubmission = require('../src/models/AccumulatedActivitySubmission');

const ALL_FLAGS_ON = { STRAVA_PRIVATE_VIEWER_ENABLED: 'true', COROS_DIRECT_INTEGRATION_ENABLED: 'true' };

test('only Strava connect and private view are permitted, even with every flag on', () => {
  const allowed = [];
  for (const providerId of Object.keys(PROVIDERS)) {
    for (const capability of CAPABILITIES) {
      if (policy.isCapabilityAllowed(providerId, capability, { env: ALL_FLAGS_ON })) allowed.push(`${providerId}.${capability}`);
      else assert.throws(() => policy.assertCapability(providerId, capability, { env: ALL_FLAGS_ON }), { status: 403, code: 'external_use_blocked' });
    }
  }
  assert.deepEqual(allowed, ['strava.connect', 'strava.privateView']);
});

test('everything is denied while release flags are unset or not exactly true', () => {
  for (const env of [{}, { STRAVA_PRIVATE_VIEWER_ENABLED: 'false' }, { STRAVA_PRIVATE_VIEWER_ENABLED: 'yes' }]) {
    assert.deepEqual(policy.evaluateCapability('strava', 'privateView', { env }), { allowed: false, reason: 'release_flag_off' });
    assert.throws(() => policy.assertCapability('strava', 'connect', { env }), { status: 503, code: 'integration_disabled' });
  }
});

test('unknown names and inherited object keys are denied', () => {
  for (const id of ['garmin', '', null, undefined, '__proto__', 'constructor', 'toString', 'STRAVA']) {
    assert.equal(policy.evaluateCapability(id, 'connect', { env: ALL_FLAGS_ON }).reason, 'unknown_provider');
  }
  for (const capability of ['sync', '', null, undefined, '__proto__', 'constructor']) {
    assert.equal(policy.evaluateCapability('strava', capability, { env: ALL_FLAGS_ON }).reason, 'unknown_capability');
  }
});

test('a grant without complete evidence, review date or scopes is denied', () => {
  const grant = { evidence: 'doc', purpose: 'p', retention: 'r', scopes: ['s'] };
  const build = (provider = {}, override = {}) => ({
    demo: { id: 'demo', releaseFlag: 'DEMO', policyReviewedOn: '2026-01-01', allowed: { connect: { ...grant, ...override } }, ...provider }
  });
  const reason = (providers) => policy.evaluateCapability('demo', 'connect', { env: { DEMO: 'true' }, providers }).reason;
  assert.equal(reason(build()), 'permitted');
  assert.equal(reason(build({ policyReviewedOn: null })), 'missing_evidence');
  for (const field of ['evidence', 'purpose', 'retention']) assert.equal(reason(build({}, { [field]: '' })), 'missing_evidence');
  assert.equal(reason(build({}, { scopes: [] })), 'missing_evidence');
  assert.equal(reason(build({ releaseFlag: '' })), 'release_flag_off');
});

test('a connection without the needed scope is denied', () => {
  const check = (grantedScopes) => policy.evaluateCapability('strava', 'privateView', { env: ALL_FLAGS_ON, grantedScopes });
  assert.equal(check('activity:read,read').allowed, true);
  assert.equal(check('activity:read_all,read').allowed, true);
  assert.equal(check('read').reason, 'missing_scope');
  assert.equal(check('').reason, 'missing_scope');
  assert.equal(check(null).reason, 'missing_scope');
});

test('the registry cannot be changed at runtime', () => {
  assert.throws(() => { PROVIDERS.strava.allowed.eventProof = {}; }, TypeError);
  assert.throws(() => { PROVIDERS.other = {}; }, TypeError);
  assert.throws(() => { PROVIDERS.strava.allowed.connect.scopes.push('activity:write'); }, TypeError);
});

test('submissions cannot name any connected provider as their source', () => {
  for (const source of ['strava', ' STRAVA ', 'coros', 'coros_mcp', 'coros_partner', 'coros_strava_bridge']) {
    assert.throws(() => policy.assertSubmissionSourcePermitted(source, { env: ALL_FLAGS_ON }), { status: 403, code: 'external_use_blocked' });
  }
  for (const source of ['manual_upload', '', undefined, null]) assert.doesNotThrow(() => policy.assertSubmissionSourcePermitted(source));
});

test('a new submission source needs a policy decision before it can be stored', () => {
  // The restricted-provider filter excludes `strava` only. Adding a source here means
  // deciding whether organizer, ranking and certificate queries may see it.
  for (const Model of [Submission, AccumulatedActivitySubmission]) {
    assert.deepEqual(Model.schema.path('source').enumValues, ['manual_upload', 'strava']);
  }
  assert.equal(typeof applyRestrictedProviderScope, 'function');
});
