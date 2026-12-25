#!/usr/bin/env node
'use strict';

/**
 * Local COROS MCP feasibility check. Not an application feature.
 *
 *   node src/scripts/coros-mcp-harness.js discover   Reads public metadata. No sign-in.
 *   node src/scripts/coros-mcp-harness.js live       One supervised sign-in and one read.
 *
 * `live` needs owner task O1 and a completed terms review. It keeps the token in memory,
 * prints only the shape of the reply, then revokes the token.
 */

const http = require('node:http');
const { createClient } = require('../integrations/coros-mcp/client');
const { beginFlow, consumeFlow } = require('../utils/oauth-flow');

const PORT = 8976;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/callback`;
const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000;

function assertMayRun(mode, env = process.env) {
  if (!['discover', 'live'].includes(mode)) throw new Error('Usage: coros-mcp-harness.js <discover|live>');
  if (String(env.NODE_ENV || '').toLowerCase() === 'production') throw new Error('This check must not run in production.');
  if (mode === 'live' && env.COROS_MCP_LIVE_TEST_APPROVED !== 'yes') {
    throw new Error('Complete owner task O1 and the terms review, then set COROS_MCP_LIVE_TEST_APPROVED=yes for this one command.');
  }
}

function waitForCallback(session) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, REDIRECT_URI);
      if (url.pathname !== '/callback') { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': 'text/plain', Connection: 'close' }).end('You can close this tab and return to the terminal.');
      finish(() => {
        const flow = consumeFlow(session, 'coros', { provider: 'coros_mcp', userId: 'local', state: url.searchParams.get('state') });
        const code = url.searchParams.get('code');
        if (!code) throw new Error('COROS did not return an authorization code.');
        return { code, codeVerifier: flow.codeVerifier };
      });
    });
    const timer = setTimeout(() => finish(() => { throw new Error('Sign-in was not completed in time.'); }), SIGN_IN_TIMEOUT_MS);
    function finish(read) {
      clearTimeout(timer);
      server.close();
      try { resolve(read()); } catch (error) { reject(error); }
    }
    server.on('error', (error) => { clearTimeout(timer); reject(error); });
    server.listen(PORT, '127.0.0.1');
  });
}

/** Describe a reply without its contents. */
function describeResult(result) {
  return {
    contentTypes: (Array.isArray(result.content) ? result.content : []).map((item) => String(item?.type || 'unknown')),
    hasStructuredContent: Boolean(result.structuredContent)
  };
}

async function run(mode, { env = process.env, client = createClient(), log = console.log } = {}) {
  assertMayRun(mode, env);
  const metadata = await client.discover();
  log(JSON.stringify(metadata, null, 2));
  if (mode === 'discover') return;

  const { clientId } = await client.register(metadata, { redirectUri: REDIRECT_URI });
  const session = {};
  const { state, codeChallenge } = beginFlow(session, 'coros', { provider: 'coros_mcp', userId: 'local', pkce: true });
  const callback = waitForCallback(session);
  log(`Open this address and sign in:\n${client.buildAuthorizationUrl(metadata, { clientId, redirectUri: REDIRECT_URI, state, codeChallenge })}`);
  const { code, codeVerifier } = await callback;
  const { accessToken } = await client.exchangeCode(metadata, { clientId, redirectUri: REDIRECT_URI, code, codeVerifier });
  try {
    const mcp = await client.openSession({ accessToken });
    log(JSON.stringify(describeResult(await mcp.callTool('querySportRecords', { limit: 1 })), null, 2));
  } finally {
    await client.revoke(metadata, { clientId, token: accessToken });
    log('The access token was revoked.');
  }
}

if (require.main === module) {
  run(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { assertMayRun, describeResult, run };
