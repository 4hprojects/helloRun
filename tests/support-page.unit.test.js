const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const { getSupport } = require('../src/controllers/page/support.controller');
const { getSupportConfig } = require('../src/config/support');

const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const viewPath = path.join(ROOT, 'src/views/pages/support.ejs');

// The shared head, nav and footer have their own tests; this renders the page body.
const pageSource = read('src/views/pages/support.ejs').replace(/<%- include\([\s\S]*?%>/g, '');

function renderPage(env) {
  return ejs.render(pageSource, {
    title: 'Support HelloRun',
    seo: {},
    support: getSupportConfig(env),
    shareUrl: 'https://hellorun.online/support'
  }, { filename: viewPath });
}

const MOCK = {
  SUPPORT_PAGE_ENABLED: 'true',
  SUPPORT_BUYMEACOFFEE_ENABLED: 'true',
  SUPPORT_BUYMEACOFFEE_URL: 'https://buymeacoffee.com/mock-account',
  SUPPORT_GCASH_ENABLED: 'true',
  SUPPORT_GCASH_QR_ASSET: 'support/mock-qr.png',
  SUPPORT_GCASH_PUBLIC_IDENTIFIER: '09000000000',
  SUPPORT_PAYPAL_ENABLED: 'true',
  SUPPORT_PAYPAL_URL: 'https://paypal.me/mockaccount',
  R2_PUBLIC_BASE_URL: 'https://assets.example.test'
};

function withEnv(values, run) {
  const names = [...new Set([...Object.keys(MOCK), 'APP_URL', ...Object.keys(values)])];
  const before = names.map((name) => [name, process.env[name]]);
  names.forEach((name) => delete process.env[name]);
  Object.assign(process.env, values);
  try {
    return run();
  } finally {
    before.forEach(([name, value]) => {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    });
  }
}

function call() {
  const result = { nextCalled: false, view: null, locals: null };
  getSupport({}, { render: (view, locals) => Object.assign(result, { view, locals }) }, () => { result.nextCalled = true; });
  return result;
}

test('the route falls through to the standard 404 while the page is off', () => {
  withEnv({}, () => {
    const result = call();
    assert.equal(result.nextCalled, true);
    assert.equal(result.view, null);
  });
});

test('the enabled route renders with its canonical address and no account data', () => {
  withEnv({ ...MOCK, APP_URL: 'https://hellorun.online' }, () => {
    const { view, locals, nextCalled } = call();
    assert.equal(nextCalled, false);
    assert.equal(view, 'pages/support');
    assert.equal(locals.seo.canonicalUrl, 'https://hellorun.online/support');
    assert.deepEqual(Object.keys(locals).sort(), ['seo', 'shareUrl', 'support', 'title']);
  });
});

test('the page route is registered', () => {
  assert.match(read('src/routes/pageRoutes.js'), /router\.get\('\/support', pageController\.getSupport\);/);
  assert.equal(typeof require('../src/controllers/page.controller').getSupport, 'function');
});

test('with no methods the page offers free help and no payment actions', () => {
  const html = renderPage({ SUPPORT_PAGE_ENABLED: 'true' });
  assert.match(html, /Financial support options are not available right now/);
  assert.match(html, /href="\/events"/);
  assert.match(html, /href="\/contact"/);
  assert.doesNotMatch(html, /buymeacoffee|paypal\.|support-gcash|data-support-qr|GCash number|Suggested contributions/i);
});

test('configured methods render exact destinations with safe link attributes', () => {
  const html = renderPage(MOCK);
  for (const url of ['https://buymeacoffee.com/mock-account', 'https://paypal.me/mockaccount']) {
    assert.ok(html.includes(`href="${url}" target="_blank" rel="noopener noreferrer"`), url);
  }
  assert.match(html, /src="https:\/\/assets\.example\.test\/support\/mock-qr\.png" alt="GCash QR code/);
  assert.match(html, /GCash number: <strong class="support-identifier">09000000000<\/strong>/);
  assert.match(html, /Suggested contributions/);
  assert.doesNotMatch(html, /payment (was )?successful/i);
  assert.doesNotMatch(html, /<form/);
});

test('a QR-only setup tells same-phone visitors about the limit', () => {
  const html = renderPage({ ...MOCK, SUPPORT_GCASH_PUBLIC_IDENTIFIER: '' });
  assert.match(html, /A phone cannot scan its own screen/);
  assert.doesNotMatch(html, /GCash number:/);
});

test('footer and homepage link to support only behind the gate', () => {
  const footerPath = path.join(ROOT, 'src/views/layouts/footer.ejs');
  const footer = read('src/views/layouts/footer.ejs').replace(/<%- include\([\s\S]*?%>/g, '');
  assert.match(ejs.render(footer, { supportPageEnabled: true }, { filename: footerPath }), /href="\/support"/);
  assert.doesNotMatch(ejs.render(footer, { supportPageEnabled: false }, { filename: footerPath }), /href="\/support"/);
  assert.doesNotMatch(ejs.render(footer, { supportPageEnabled: true, minimalFooter: true }, { filename: footerPath }), /href="\/support"/);

  const home = read('src/views/pages/home.ejs');
  assert.match(home, /if \(locals\.supportPageEnabled\) \{ %>\s*<aside class="support-cta"/);
  assert.match(read('src/server.js'), /res\.locals\.supportPageEnabled = shouldShowSupportLink\(pathname\);/);
});

test('the sitemap lists support only when enabled, and env keys stay commented', () => {
  assert.match(read('src/controllers/page/sitemap.controller.js'), /\.\.\.\(isSupportPageEnabled\(\) \? \['\/support'\] : \[\]\)/);
  assert.doesNotMatch(read('.env.example'), /^SUPPORT_/m);
});
