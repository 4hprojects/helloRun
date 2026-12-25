'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { createClient, createPkcePair, ALLOWED_TOOLS } = require('../src/integrations/coros-mcp/client');
const harness = require('../src/scripts/coros-mcp-harness');

const HOST = 'https://mcpus.coros.com';
const TOKEN = 'synthetic-access-token';
const WRITE_TOOLS = ['saveWeight', 'uploadActivityFile', 'uploadRouteFile', 'createTrainingPlan', 'updateTrainingPlan', 'createSingleWorkout', 'updateWorkoutDetails', 'scheduleWorkout', 'createScheduledWorkout', 'updateScheduledWorkout', 'submitFeedback'];
const RESOURCE = { resource: HOST, authorization_servers: [HOST] };
const SERVER = {
  issuer: HOST,
  authorization_endpoint: `${HOST}/oauth2/authorize`,
  token_endpoint: `${HOST}/oauth2/token`,
  registration_endpoint: `${HOST}/connect/register`,
  revocation_endpoint: `${HOST}/oauth2/revoke`,
  code_challenge_methods_supported: ['S256']
};
const json = (payload, init) => new Response(JSON.stringify(payload), { headers: { 'content-type': 'application/json' }, ...init });

/** A mock COROS built from its public metadata and the MCP specification. */
function mockCoros({ resource = RESOURCE, server = SERVER, stream = false, rpc = {} } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const { pathname } = new URL(url);
    calls.push({ pathname, headers: init.headers || {}, body: init.body });
    if (pathname === '/.well-known/oauth-protected-resource') return json(resource);
    if (pathname === '/.well-known/oauth-authorization-server') return json(server);
    if (pathname === '/connect/register') return json({ client_id: 'synthetic-client' }, { status: 201 });
    if (pathname === '/oauth2/token') return new URLSearchParams(init.body).get('code') === 'good' ? json({ access_token: TOKEN }) : json({ error: 'invalid_grant' }, { status: 400 });
    if (pathname === '/oauth2/revoke') return new Response('');
    const message = JSON.parse(init.body);
    if (message.method === 'notifications/initialized') return new Response(null, { status: 202 });
    if (message.method === 'initialize') {
      return json({ jsonrpc: '2.0', id: message.id, result: { protocolVersion: rpc.version || '2025-11-25' } }, { headers: { 'content-type': 'application/json', 'mcp-session-id': 'session-1' } });
    }
    if (rpc.status) return new Response('', { status: rpc.status });
    const reply = { jsonrpc: '2.0', id: message.id, result: rpc.result || { content: [{ type: 'text', text: 'Sport Records' }] } };
    if (!stream) return json(reply);
    return new Response(`id: 1\ndata:\n\ndata: {"jsonrpc":"2.0","method":"notifications/progress"}\n\ndata: ${JSON.stringify(reply)}\n\n`, { headers: { 'content-type': 'text/event-stream' } });
  };
  return { client: createClient({ fetchImpl }), calls };
}

test('the whole flow works against a mock and sends PKCE and resource', async () => {
  const { client, calls } = mockCoros();
  const metadata = await client.discover();
  const redirectUri = 'http://127.0.0.1:8976/callback';
  const { clientId } = await client.register(metadata, { redirectUri });
  const pkce = createPkcePair();
  const url = new URL(client.buildAuthorizationUrl(metadata, { clientId, redirectUri, state: 'st', codeChallenge: pkce.codeChallenge }));
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('resource'), HOST);
  assert.equal(url.searchParams.get('scope'), 'openid mcp.tools');
  const { accessToken } = await client.exchangeCode(metadata, { clientId, redirectUri, code: 'good', codeVerifier: pkce.codeVerifier });
  const tokenBody = new URLSearchParams(calls.at(-1).body);
  assert.equal(tokenBody.get('code_verifier'), pkce.codeVerifier);
  assert.equal(tokenBody.get('resource'), HOST);
  const session = await client.openSession({ accessToken });
  assert.equal((await session.callTool('querySportRecords', { limit: 500 })).content[0].type, 'text');
  const last = calls.at(-1);
  assert.equal(last.headers.Authorization, `Bearer ${TOKEN}`);
  assert.equal(last.headers['MCP-Session-Id'], 'session-1');
  assert.equal(last.headers['MCP-Protocol-Version'], '2025-11-25');
  assert.equal(JSON.parse(last.body).params.arguments.limit, 20);
  await client.revoke(metadata, { clientId, token: accessToken });
});

test('an event-stream reply is matched to its request', async () => {
  const { client } = mockCoros({ stream: true });
  const session = await client.openSession({ accessToken: TOKEN });
  assert.equal((await session.callTool('querySportRecords')).content[0].text, 'Sport Records');
});

test('write tools, health tools and unknown arguments never reach COROS', async () => {
  const { client, calls } = mockCoros();
  const session = await client.openSession({ accessToken: TOKEN });
  const before = calls.length;
  for (const tool of [...WRITE_TOOLS, 'queryActivitySummary', 'queryDailyHealthData', 'querySleepOverview', 'queryRoutes', 'downloadActivityFitFiles', 'unknown', '__proto__']) {
    await assert.rejects(session.callTool(tool), { code: 'tool_not_allowed' });
  }
  await assert.rejects(session.callTool('querySportRecords', { locationKeyword: 'home' }), { code: 'argument_not_allowed' });
  assert.equal(calls.length, before);
  assert.deepEqual(ALLOWED_TOOLS, ['querySportRecords']);
});

test('discovery refuses a mismatched resource, issuer, endpoint or missing PKCE', async () => {
  const cases = [
    [{ resource: { ...RESOURCE, resource: 'https://mcp.coros.com' } }, 'resource_mismatch'],
    [{ resource: { ...RESOURCE, authorization_servers: ['https://evil.example'] } }, 'issuer_not_allowed'],
    [{ resource: { ...RESOURCE, authorization_servers: [] } }, 'issuer_not_allowed'],
    [{ server: { ...SERVER, issuer: 'https://evil.example' } }, 'issuer_mismatch'],
    [{ server: { ...SERVER, code_challenge_methods_supported: undefined } }, 'pkce_not_supported'],
    [{ server: { ...SERVER, code_challenge_methods_supported: ['plain'] } }, 'pkce_not_supported'],
    [{ server: { ...SERVER, token_endpoint: 'https://evil.example/token' } }, 'endpoint_not_allowed'],
    [{ server: { ...SERVER, revocation_endpoint: 'http://mcpus.coros.com/oauth2/revoke' } }, 'endpoint_not_allowed']
  ];
  for (const [options, code] of cases) await assert.rejects(mockCoros(options).client.discover(), { code });
  const other = createClient({ endpoint: 'https://127.0.0.1/mcp', fetchImpl: async () => assert.fail('must not be called') });
  await assert.rejects(other.discover(), { code: 'provider_url_blocked' });
});

test('provider failures map to codes and never include the token', async () => {
  for (const [status, code] of [[401, 'unauthorized'], [403, 'insufficient_scope'], [404, 'session_expired'], [429, 'rate_limited'], [500, 'http_error']]) {
    const session = await mockCoros({ rpc: { status } }).client.openSession({ accessToken: TOKEN });
    await assert.rejects(session.callTool('querySportRecords'), (error) => error.code === code && !JSON.stringify([error, error.message, error.stack]).includes(TOKEN));
  }
  await assert.rejects(mockCoros({ rpc: { version: '1999-01-01' } }).client.openSession({ accessToken: TOKEN }), { code: 'protocol_version_unsupported' });
  const failed = await mockCoros({ rpc: { result: { isError: true } } }).client.openSession({ accessToken: TOKEN });
  await assert.rejects(failed.callTool('querySportRecords'), { code: 'tool_error' });
  const { client } = mockCoros();
  await assert.rejects(client.exchangeCode(await client.discover(), { clientId: 'c', redirectUri: 'x', code: 'bad', codeVerifier: 'v' }), { code: 'invalid_grant' });
});

test('the local harness refuses production and an unapproved live run', () => {
  assert.throws(() => harness.assertMayRun('discover', { NODE_ENV: 'production' }), /must not run in production/);
  assert.throws(() => harness.assertMayRun('live', { NODE_ENV: 'production', COROS_MCP_LIVE_TEST_APPROVED: 'yes' }), /must not run in production/);
  assert.throws(() => harness.assertMayRun('live', {}), /owner task O1/);
  assert.throws(() => harness.assertMayRun(undefined, {}), /Usage/);
  assert.doesNotMatch(JSON.stringify(harness.describeResult({ content: [{ type: 'text', text: 'Morning run 5 km' }] })), /Morning|5 km/);
});

test('no application code loads the feasibility client', () => {
  const root = path.join(__dirname, '../src');
  const offenders = fs.readdirSync(root, { recursive: true })
    .filter((file) => file.endsWith('.js') && !file.startsWith(path.join('integrations', 'coros-mcp')) && file !== path.join('scripts', 'coros-mcp-harness.js'))
    .filter((file) => /coros-mcp|mcp(?:us|eu|cn)?\.coros\.com/.test(fs.readFileSync(path.join(root, file), 'utf8')));
  assert.deepEqual(offenders, []);
});
