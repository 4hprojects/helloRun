'use strict';

/**
 * COROS MCP feasibility client. NOT part of the running application.
 *
 * COROS has not confirmed that a multi-user service may use MCP, so the server must never
 * load this file (a test enforces that). It exists to learn how the protocol behaves,
 * using mocks and, once the owner approves, one local supervised test.
 *
 * Tokens and results live in memory only. Protocol: MCP 2025-11-25, Streamable HTTP.
 */

const { providerRequest } = require('../../utils/provider-http');
const { createPkcePair } = require('../../utils/oauth-flow');

const PROTOCOL_VERSION = '2025-11-25';
// mcp.coros.com is left out: its metadata names mcpus.coros.com as the resource, so a
// token requested there would be for a different host than the one being called.
const ALLOWED_HOSTS = Object.freeze(['mcpus.coros.com', 'mcpeu.coros.com']);
const DEFAULT_ENDPOINT = 'https://mcpus.coros.com/mcp';
const SCOPES = Object.freeze(['openid', 'mcp.tools']);
// Read-only, and without health metrics. queryActivitySummary returns heart rate.
const ALLOWED_TOOLS = Object.freeze(['querySportRecords']);
const ALLOWED_ARGUMENTS = Object.freeze(['startDate', 'endDate', 'sportTypeCodes', 'limit']);
const MAX_RECORDS = 20;

class CorosMcpError extends Error {
  constructor(code, status = 0) {
    super(`COROS MCP request failed: ${code}`);
    this.name = 'CorosMcpError';
    this.code = code;
    this.status = status;
  }
}

function createClient({ endpoint = DEFAULT_ENDPOINT, fetchImpl, timeoutMs } = {}) {
  const endpointUrl = new URL(endpoint);
  const request = (url, init = {}) => providerRequest(url, {
    allowedHosts: ALLOWED_HOSTS,
    ...(fetchImpl ? { fetchImpl } : {}),
    ...(timeoutMs ? { timeoutMs } : {}),
    ...init
  });

  async function getMetadata(url) {
    const response = await request(url, { headers: { Accept: 'application/json' } });
    if (!response.ok || !response.payload) throw new CorosMcpError('metadata_unavailable', response.status);
    return response.payload;
  }

  /** Read public metadata and refuse anything that does not match what we connected to. */
  async function discover() {
    const resource = await getMetadata(`${endpointUrl.origin}/.well-known/oauth-protected-resource`);
    if (originOf(resource.resource) !== endpointUrl.origin) throw new CorosMcpError('resource_mismatch');
    const issuer = resource.authorization_servers?.[0];
    const issuerOrigin = originOf(issuer);
    if (!issuerOrigin || !ALLOWED_HOSTS.includes(new URL(issuer).hostname)) throw new CorosMcpError('issuer_not_allowed');

    const server = await getMetadata(`${issuerOrigin}/.well-known/oauth-authorization-server`);
    if (server.issuer !== issuer) throw new CorosMcpError('issuer_mismatch');
    if (!server.code_challenge_methods_supported?.includes('S256')) throw new CorosMcpError('pkce_not_supported');
    for (const name of ['authorization_endpoint', 'token_endpoint', 'registration_endpoint', 'revocation_endpoint']) {
      if (originOf(server[name]) !== issuerOrigin) throw new CorosMcpError('endpoint_not_allowed');
    }
    return {
      resource: resource.resource,
      issuer,
      authorizationEndpoint: server.authorization_endpoint,
      tokenEndpoint: server.token_endpoint,
      registrationEndpoint: server.registration_endpoint,
      revocationEndpoint: server.revocation_endpoint
    };
  }

  async function register(metadata, { redirectUri }) {
    const response = await request(metadata.registrationEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_name: 'HelloRun local feasibility test',
        redirect_uris: [redirectUri],
        grant_types: ['authorization_code'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: SCOPES.join(' ')
      })
    });
    if (!response.ok || !response.payload?.client_id) throw new CorosMcpError('registration_failed', response.status);
    return { clientId: String(response.payload.client_id) };
  }

  function buildAuthorizationUrl(metadata, { clientId, redirectUri, state, codeChallenge }) {
    const url = new URL(metadata.authorizationEndpoint);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: SCOPES.join(' '),
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      resource: metadata.resource
    }).toString();
    return url.toString();
  }

  async function exchangeCode(metadata, { clientId, redirectUri, code, codeVerifier }) {
    const response = await request(metadata.tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        redirect_uri: redirectUri,
        code,
        code_verifier: codeVerifier,
        resource: metadata.resource
      }).toString()
    });
    if (!response.ok || !response.payload?.access_token) {
      throw new CorosMcpError(response.payload?.error === 'invalid_grant' ? 'invalid_grant' : 'token_request_failed', response.status);
    }
    return { accessToken: response.payload.access_token };
  }

  async function revoke(metadata, { clientId, token }) {
    const response = await request(metadata.revocationEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token, client_id: clientId }).toString()
    });
    if (!response.ok) throw new CorosMcpError('revocation_failed', response.status);
  }

  async function openSession({ accessToken }) {
    let nextId = 1;
    let sessionId = '';
    let version = '';

    async function send(message) {
      const response = await request(endpointUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          ...(sessionId ? { 'MCP-Session-Id': sessionId } : {}),
          ...(version ? { 'MCP-Protocol-Version': version } : {})
        },
        body: JSON.stringify({ jsonrpc: '2.0', ...message })
      });
      if (!response.ok) throw new CorosMcpError(errorCodeForStatus(response.status), response.status);
      return response;
    }

    async function call(method, params) {
      const id = nextId;
      nextId += 1;
      const response = await send({ id, method, params });
      const reply = readReply(response, id);
      if (reply.error) throw new CorosMcpError('rpc_error');
      return { result: reply.result || {}, headers: response.headers };
    }

    const opened = await call('initialize', {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'hellorun-feasibility', version: '0.0.0' }
    });
    if (opened.result.protocolVersion !== PROTOCOL_VERSION) throw new CorosMcpError('protocol_version_unsupported');
    version = PROTOCOL_VERSION;
    sessionId = readSessionId(opened.headers);
    await send({ method: 'notifications/initialized' });

    return {
      async callTool(name, args = {}) {
        // Checked before anything is sent, so a write tool can never reach COROS.
        if (!ALLOWED_TOOLS.includes(name)) throw new CorosMcpError('tool_not_allowed');
        if (Object.keys(args).some((key) => !ALLOWED_ARGUMENTS.includes(key))) throw new CorosMcpError('argument_not_allowed');
        const limit = Math.min(Math.max(Number.parseInt(args.limit, 10) || MAX_RECORDS, 1), MAX_RECORDS);
        const { result } = await call('tools/call', { name, arguments: { ...args, limit } });
        if (result.isError) throw new CorosMcpError('tool_error');
        return result;
      }
    };
  }

  return { discover, register, buildAuthorizationUrl, exchangeCode, revoke, openSession };
}

function originOf(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.origin : '';
  } catch (_error) {
    return '';
  }
}

function errorCodeForStatus(status) {
  return { 401: 'unauthorized', 403: 'insufficient_scope', 404: 'session_expired', 429: 'rate_limited' }[status] || 'http_error';
}

function readSessionId(headers) {
  const value = headers?.get?.('mcp-session-id') || '';
  if (value && !/^[\x21-\x7e]{1,512}$/.test(value)) throw new CorosMcpError('invalid_session_id');
  return value;
}

/** A reply is one JSON object, or an event stream that contains it. */
function readReply(response, id) {
  const messages = String(response.headers.get('content-type') || '').startsWith('text/event-stream')
    ? response.text.split(/\r?\n\r?\n/).map(readEventData)
    : [response.payload];
  const reply = messages.find((message) => message?.id === id && ('result' in message || 'error' in message));
  if (!reply) throw new CorosMcpError('invalid_reply');
  return reply;
}

function readEventData(event) {
  const data = event.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
  try {
    return JSON.parse(data);
  } catch (_error) {
    return null;
  }
}

module.exports = { createClient, createPkcePair, CorosMcpError, ALLOWED_TOOLS, ALLOWED_HOSTS, SCOPES, DEFAULT_ENDPOINT };
