'use strict';

/**
 * Outbound requests to activity providers.
 *
 * Only named HTTPS hosts are reachable, redirects are refused, and time and size are
 * bounded. Errors carry a code and a host, never the URL, body or credentials.
 */

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;

const MESSAGES = {
  provider_url_blocked: 'This provider address is not allowed.',
  provider_redirect_blocked: 'The provider tried to redirect this request.',
  provider_timeout: 'The provider did not respond in time. Please try again.',
  provider_unreachable: 'The provider could not be reached. Please try again.',
  provider_response_too_large: 'The provider sent more data than expected.'
};

class ProviderHttpError extends Error {
  constructor(code, host = '') {
    super(MESSAGES[code]);
    this.name = 'ProviderHttpError';
    this.code = code;
    this.host = host;
    this.status = code === 'provider_timeout' ? 504 : 502;
  }
}

function assertAllowedUrl(value, allowedHosts) {
  let url;
  try {
    url = new URL(value);
  } catch (_error) {
    throw new ProviderHttpError('provider_url_blocked');
  }
  const allowed = url.protocol === 'https:' && !url.port && !url.username && !url.password &&
    Array.isArray(allowedHosts) && allowedHosts.includes(url.hostname);
  if (!allowed) throw new ProviderHttpError('provider_url_blocked', url.hostname);
  return url;
}

async function readBounded(response, maxBytes, host) {
  if (Number(response.headers?.get?.('content-length')) > maxBytes) {
    await response.body?.cancel?.().catch(() => {});
    throw new ProviderHttpError('provider_response_too_large', host);
  }
  if (!response.body) return '';
  const chunks = [];
  let size = 0;
  // Leaving the loop early cancels the stream.
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) throw new ProviderHttpError('provider_response_too_large', host);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch (_error) {
    return null;
  }
}

async function providerRequest(target, {
  allowedHosts,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxBytes = DEFAULT_MAX_BYTES,
  fetchImpl = globalThis.fetch,
  ...init
}) {
  const url = assertAllowedUrl(target, allowedHosts);
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetchImpl(url, { ...init, redirect: 'manual', signal });
    if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
      throw new ProviderHttpError('provider_redirect_blocked', url.hostname);
    }
    const text = await readBounded(response, maxBytes, url.hostname);
    return { ok: response.ok, status: response.status, headers: response.headers, text, payload: parseJson(text) };
  } catch (error) {
    if (error instanceof ProviderHttpError) throw error;
    throw new ProviderHttpError(signal.aborted ? 'provider_timeout' : 'provider_unreachable', url.hostname);
  }
}

module.exports = { ProviderHttpError, providerRequest, assertAllowedUrl, DEFAULT_TIMEOUT_MS, DEFAULT_MAX_BYTES };
