'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const flow = require('../src/utils/oauth-flow');
const { providerRequest } = require('../src/utils/provider-http');

const KEY = 'demoOAuth';
const NOW = 1_800_000_000_000;
const start = (session, extra = {}) => flow.beginFlow(session, KEY, { provider: 'demo', userId: 'u1', returnTo: '/runner/profile', now: NOW, ...extra });
const finish = (session, state, extra = {}) => flow.consumeFlow(session, KEY, { provider: 'demo', userId: 'u1', state, now: NOW + 1000, ...extra });
const invalid = { code: 'oauth_state_invalid', status: 400 };

test('a valid state works exactly once', () => {
  const session = {};
  const { state } = start(session, { returnTo: '/events/fun-run?tab=1' });
  assert.equal(finish(session, state).returnTo, '/events/fun-run?tab=1');
  assert.throws(() => finish(session, state), invalid);
});

test('a failed check also uses up the state', () => {
  const session = {};
  const { state } = start(session);
  assert.throws(() => finish(session, 'wrong'), invalid);
  assert.throws(() => finish(session, state), invalid);
});

test('state is bound to provider, account, session and time', () => {
  const attempt = (extra) => { const session = {}; const { state } = start(session); return () => finish(session, state, extra); };
  assert.throws(attempt({ provider: 'other' }), invalid);
  assert.throws(attempt({ userId: 'u2' }), invalid);
  assert.throws(attempt({ userId: undefined }), invalid);
  assert.throws(attempt({ now: NOW - 1 }), invalid);
  assert.throws(attempt({ now: NOW + flow.OAUTH_STATE_TTL_MS + 1 }), invalid);
  assert.doesNotThrow(attempt({ now: NOW + flow.OAUTH_STATE_TTL_MS }));
  assert.throws(() => finish({}, start({}).state), invalid);
  assert.throws(() => finish(undefined, 'x'), invalid);
  for (const state of ['', undefined, ['a'], { $ne: null }, 'x'.repeat(500)]) {
    const session = {};
    start(session);
    assert.throws(() => finish(session, state), invalid);
  }
});

test('PKCE uses S256 and keeps the verifier in the session only', () => {
  const session = {};
  const started = start(session, { pkce: true });
  const verifier = session[KEY].codeVerifier;
  assert.ok(verifier.length >= 43);
  assert.equal(started.codeChallengeMethod, 'S256');
  assert.equal(started.codeChallenge, crypto.createHash('sha256').update(verifier).digest('base64url'));
  assert.equal(JSON.stringify(started).includes(verifier), false);
  assert.equal(finish(session, started.state).codeVerifier, verifier);
});

test('return paths cannot leave the site or the allowed sections', () => {
  for (const bad of ['//evil.example', 'https://evil.example', '/\\evil.example', '/runner/..//evil.example/x', '/runner/%2e%2e//evil.example', '/runner/../admin', '/admin', '/runnerx', '', null, 'javascript:alert(1)']) {
    assert.equal(flow.getSafeReturnTo(bad), '/runner/profile', String(bad));
  }
  for (const good of ['/runner/profile#integrations', '/my-registrations?x=1', '/events', '/events?q=run']) assert.equal(flow.getSafeReturnTo(good), good);
});

const options = (fetchImpl, extra = {}) => ({ allowedHosts: ['api.example.com'], fetchImpl, ...extra });

test('requests to anything but a named HTTPS host never leave the process', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return new Response('{}'); };
  for (const url of [
    'http://api.example.com/', 'https://api.example.com:8443/', 'https://user:pw@api.example.com/', 'https://api.example.com.evil.test/',
    'https://127.0.0.1/', 'https://[::1]/', 'https://169.254.169.254/latest/meta-data', 'https://localhost/', 'file:///etc/passwd', 'nonsense'
  ]) await assert.rejects(providerRequest(url, options(fetchImpl)), { code: 'provider_url_blocked' }, url);
  await assert.rejects(providerRequest('https://api.example.com/', { fetchImpl }), { code: 'provider_url_blocked' });
  assert.equal(calls, 0);
});

test('redirects, oversized bodies and timeouts are refused', async () => {
  const redirect = async (_url, init) => { assert.equal(init.redirect, 'manual'); return new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/' } }); };
  await assert.rejects(providerRequest('https://api.example.com/', options(redirect)), { code: 'provider_redirect_blocked' });
  await assert.rejects(providerRequest('https://api.example.com/', options(async () => new Response('x'.repeat(50)), { maxBytes: 10 })), { code: 'provider_response_too_large' });
  await assert.rejects(providerRequest('https://api.example.com/', options(async () => new Response('x', { headers: { 'content-length': '999' } }), { maxBytes: 10 })), { code: 'provider_response_too_large' });
  const hang = (_url, { signal }) => new Promise((_resolve, reject) => {
    const keepAlive = setTimeout(() => {}, 5000);
    signal.addEventListener('abort', () => { clearTimeout(keepAlive); reject(signal.reason); });
  });
  await assert.rejects(providerRequest('https://api.example.com/', options(hang, { timeoutMs: 20 })), { code: 'provider_timeout', status: 504 });
});

test('network errors do not carry tokens, query strings or the original message', async () => {
  const failing = async (url) => { throw new Error(`connect failed ${url} Bearer secret-token`); };
  await assert.rejects(providerRequest('https://api.example.com/a?code=secret-code', options(failing)), (error) => {
    const seen = `${error.message} ${error.stack} ${JSON.stringify(error)} ${String(error.cause)}`;
    return error.code === 'provider_unreachable' && !/secret|\?code/.test(seen);
  });
});

test('a non-JSON error page is returned as status with a null payload', async () => {
  const result = await providerRequest('https://api.example.com/', options(async () => new Response('<html>', { status: 503 })));
  assert.deepEqual([result.ok, result.status, result.payload], [false, 503, null]);
});
