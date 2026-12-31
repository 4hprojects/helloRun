'use strict';

// Voluntary platform support (/support). Configuration comes from the environment only,
// and everything is off until the owner has verified the receiving account. An invalid
// method is dropped on its own; it never breaks the page or another method.
// Operator guide: docs/operations/support-page.md

const MAX_LABEL_LENGTH = 60;

function isOn(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'true' || normalized === '1';
}

function read(env, name) {
  return String(env[name] || '').trim();
}

// HTTPS only, no credentials, port, fragment, whitespace or backslashes.
function parseHttpsUrl(value) {
  if (!value || /[\s\\]/.test(value)) return null;
  let url;
  try {
    url = new URL(value);
  } catch (_) {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return null;
  return url;
}

function buyMeACoffeeUrl(value) {
  const url = parseHttpsUrl(value);
  if (!url || url.search) return null;
  if (!['buymeacoffee.com', 'www.buymeacoffee.com'].includes(url.hostname)) return null;
  return /^\/[A-Za-z0-9_.-]{2,60}\/?$/.test(url.pathname) ? url.href : null;
}

// Accepted forms: paypal.me/<name>, paypal.com/paypalme/<name>,
// www.paypal.com/ncp/payment/<id> and www.paypal.com/donate?hosted_button_id=<id>.
function payPalUrl(value) {
  const url = parseHttpsUrl(value);
  if (!url) return null;
  const { hostname, pathname, search } = url;
  if (['paypal.me', 'www.paypal.me'].includes(hostname)) {
    return !search && /^\/[A-Za-z0-9]{1,50}\/?$/.test(pathname) ? url.href : null;
  }
  if (!['paypal.com', 'www.paypal.com'].includes(hostname)) return null;
  if (/^\/donate\/?$/.test(pathname)) {
    return /^\?hosted_button_id=[A-Za-z0-9]{5,30}$/.test(search) ? url.href : null;
  }
  if (search) return null;
  return /^\/(paypalme\/[A-Za-z0-9]{1,50}|ncp\/payment\/[A-Za-z0-9]{5,30})\/?$/.test(pathname)
    ? url.href
    : null;
}

// The QR is a public image the owner uploads to R2 under support/. SVG is refused.
function gcashQrUrl(key, publicBase) {
  if (!/^support\/[A-Za-z0-9][A-Za-z0-9_-]{0,80}\.(png|jpe?g|webp)$/i.test(key)) return null;
  const base = parseHttpsUrl(publicBase);
  if (!base || base.search) return null;
  return `${base.href.replace(/\/+$/, '')}/${key}`;
}

function gcashNumber(value) {
  const compact = value.replace(/[ -]/g, '');
  return /^(09|\+639)\d{9}$/.test(compact) ? compact : null;
}

function recipientLabel(value) {
  if (!value || value.length > MAX_LABEL_LENGTH || /[\u0000-\u001f\u007f<>]/.test(value)) return '';
  return value;
}

function buildGcash(env) {
  const qrUrl = gcashQrUrl(read(env, 'SUPPORT_GCASH_QR_ASSET'), read(env, 'R2_PUBLIC_BASE_URL'));
  const identifier = gcashNumber(read(env, 'SUPPORT_GCASH_PUBLIC_IDENTIFIER'));
  if (!qrUrl && !identifier) return null;
  return {
    qrUrl,
    identifier,
    recipientLabel: recipientLabel(read(env, 'SUPPORT_GCASH_RECIPIENT_LABEL'))
  };
}

function isSupportPageEnabled(env = process.env) {
  return isOn(env.SUPPORT_PAGE_ENABLED);
}

// The only support data a view receives: publishable fields of enabled, valid methods.
function getSupportConfig(env = process.env) {
  const coffeeUrl = isOn(env.SUPPORT_BUYMEACOFFEE_ENABLED)
    ? buyMeACoffeeUrl(read(env, 'SUPPORT_BUYMEACOFFEE_URL'))
    : null;
  const paypal = isOn(env.SUPPORT_PAYPAL_ENABLED) ? payPalUrl(read(env, 'SUPPORT_PAYPAL_URL')) : null;
  const methods = {
    buymeacoffee: coffeeUrl ? { url: coffeeUrl } : null,
    gcash: isOn(env.SUPPORT_GCASH_ENABLED) ? buildGcash(env) : null,
    paypal: paypal ? { url: paypal } : null
  };
  return {
    pageEnabled: isSupportPageEnabled(env),
    methods,
    hasMethods: Object.values(methods).some(Boolean)
  };
}

// Boot diagnostics. Names keys only, never their values.
function getSupportConfigWarnings(env = process.env) {
  const { methods } = getSupportConfig(env);
  const warnings = [];
  if (isOn(env.SUPPORT_BUYMEACOFFEE_ENABLED) && !methods.buymeacoffee) {
    warnings.push('SUPPORT_BUYMEACOFFEE_URL is missing or not an accepted address; the method stays hidden.');
  }
  if (isOn(env.SUPPORT_GCASH_ENABLED) && !methods.gcash) {
    warnings.push('SUPPORT_GCASH_QR_ASSET and SUPPORT_GCASH_PUBLIC_IDENTIFIER are both missing or invalid; the method stays hidden.');
  }
  if (isOn(env.SUPPORT_PAYPAL_ENABLED) && !methods.paypal) {
    warnings.push('SUPPORT_PAYPAL_URL is missing or not an accepted address; the method stays hidden.');
  }
  return warnings;
}

// The link is never shown inside a registration, cart or payment step.
function shouldShowSupportLink(pathname, env = process.env) {
  if (!isSupportPageEnabled(env)) return false;
  return !/^\/(shop\/(cart|checkout)|orders)(\/|$)|\/(register|payment)(\/|$)|\/merch(\/|$)/.test(String(pathname || '/'));
}

module.exports = {
  getSupportConfig,
  getSupportConfigWarnings,
  isSupportPageEnabled,
  shouldShowSupportLink
};
