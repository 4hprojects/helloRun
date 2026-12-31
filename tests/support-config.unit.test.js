const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getSupportConfig,
  getSupportConfigWarnings,
  shouldShowSupportLink
} = require('../src/config/support');
const { validateEnv } = require('../src/config/validate-env');

const MOCK = Object.freeze({
  SUPPORT_PAGE_ENABLED: 'true',
  SUPPORT_BUYMEACOFFEE_ENABLED: 'true',
  SUPPORT_BUYMEACOFFEE_URL: 'https://buymeacoffee.com/mock-account',
  SUPPORT_GCASH_ENABLED: 'true',
  SUPPORT_GCASH_QR_ASSET: 'support/mock-qr.png',
  SUPPORT_GCASH_RECIPIENT_LABEL: 'Mock R.',
  SUPPORT_GCASH_PUBLIC_IDENTIFIER: '0900 000 0000',
  SUPPORT_PAYPAL_ENABLED: 'true',
  SUPPORT_PAYPAL_URL: 'https://paypal.me/mockaccount',
  R2_PUBLIC_BASE_URL: 'https://assets.example.test/'
});

test('everything is off and empty by default', () => {
  const config = getSupportConfig({});
  assert.equal(config.pageEnabled, false);
  assert.equal(config.hasMethods, false);
  assert.deepEqual(config.methods, { buymeacoffee: null, gcash: null, paypal: null });
  assert.deepEqual(getSupportConfigWarnings({}), []);
});

test('a fully configured environment exposes only publishable fields', () => {
  assert.deepEqual(getSupportConfig({ ...MOCK, SESSION_SECRET: 'secret' }), {
    pageEnabled: true,
    hasMethods: true,
    methods: {
      buymeacoffee: { url: 'https://buymeacoffee.com/mock-account' },
      gcash: {
        qrUrl: 'https://assets.example.test/support/mock-qr.png',
        identifier: '09000000000',
        recipientLabel: 'Mock R.'
      },
      paypal: { url: 'https://paypal.me/mockaccount' }
    }
  });
});

test('each method is enabled independently', () => {
  for (const method of ['buymeacoffee', 'gcash', 'paypal']) {
    const env = { ...MOCK };
    for (const other of ['buymeacoffee', 'gcash', 'paypal']) {
      if (other !== method) env[`SUPPORT_${other.toUpperCase()}_ENABLED`] = 'false';
    }
    const { methods } = getSupportConfig(env);
    assert.deepEqual(Object.keys(methods).filter((key) => methods[key]), [method]);
  }
});

test('unsafe Buy Me a Coffee and PayPal addresses fail closed', () => {
  const cases = {
    SUPPORT_BUYMEACOFFEE_URL: [
      '', 'http://buymeacoffee.com/a1', '//buymeacoffee.com/a1', 'javascript:alert(1)',
      'https://buymeacoffee.com.evil.test/a1', 'https://evil.test/buymeacoffee.com/a1',
      'https://user:pass@buymeacoffee.com/a1', 'https://buymeacoffee.com:8443/a1',
      'https://buymeacoffee.com/', 'https://buymeacoffee.com/a1/b2',
      'https://buymeacoffee.com/a1?redirect=https://evil.test', 'https://buymeacoffee.com/a1#x',
      'https://127.0.0.1/a1', 'https://buymeacoffee.com\\@evil.test/a1'
    ],
    SUPPORT_PAYPAL_URL: [
      'https://paypal.com/signin', 'https://www.paypal.com/cgi-bin/webscr?cmd=_xclick',
      'https://paypal.me.evil.test/a1', 'https://paypal.me/a1/500', 'https://paypal.me/a1?amount=5',
      'https://www.paypal.com/donate?hosted_button_id=ABCDE12345&return=https://evil.test',
      'https://www.paypal.com/donate?business=a@example.test', 'https://paypaI.com/paypalme/a1'
    ]
  };
  for (const [key, values] of Object.entries(cases)) {
    const method = key === 'SUPPORT_PAYPAL_URL' ? 'paypal' : 'buymeacoffee';
    for (const value of values) {
      assert.equal(getSupportConfig({ ...MOCK, [key]: value }).methods[method], null, value);
    }
  }
});

test('the documented PayPal address forms are accepted', () => {
  for (const value of [
    'https://www.paypal.com/paypalme/mockaccount',
    'https://www.paypal.com/ncp/payment/ABCDE12345',
    'https://www.paypal.com/donate?hosted_button_id=ABCDE12345',
    'https://www.paypal.com/donate/?hosted_button_id=ABCDE12345'
  ]) {
    assert.ok(getSupportConfig({ ...MOCK, SUPPORT_PAYPAL_URL: value }).methods.paypal, value);
  }
});

test('GCash shows only the parts that validate', () => {
  for (const key of [
    'https://evil.test/qr.png', 'support/qr.svg', 'support/../private/qr.png',
    'receipts/qr.png', 'support/a/b.png', 'support/qr.png?x=1'
  ]) {
    const { gcash } = getSupportConfig({ ...MOCK, SUPPORT_GCASH_QR_ASSET: key }).methods;
    assert.equal(gcash.qrUrl, null, key);
    assert.equal(gcash.identifier, '09000000000');
  }
  const qrOnly = getSupportConfig({ ...MOCK, SUPPORT_GCASH_PUBLIC_IDENTIFIER: 'not a number' }).methods.gcash;
  assert.equal(qrOnly.identifier, null);
  assert.ok(qrOnly.qrUrl);
  const neither = { ...MOCK, SUPPORT_GCASH_PUBLIC_IDENTIFIER: '', SUPPORT_GCASH_QR_ASSET: '' };
  assert.equal(getSupportConfig(neither).methods.gcash, null);
  assert.equal(getSupportConfig({ ...MOCK, R2_PUBLIC_BASE_URL: 'http://assets.example.test', SUPPORT_GCASH_PUBLIC_IDENTIFIER: '' }).methods.gcash, null);
  const markup = getSupportConfig({ ...MOCK, SUPPORT_GCASH_RECIPIENT_LABEL: '<script>x</script>' }).methods.gcash;
  assert.equal(markup.recipientLabel, '');
});

test('boot warnings name the key and never the value', () => {
  const env = { ...MOCK, SUPPORT_PAYPAL_URL: 'https://evil.test/private-value', SESSION_SECRET: 's', MONGODB_URI: 'm' };
  const { warnings, errors } = validateEnv(env);
  const support = warnings.filter((warning) => warning.startsWith('SUPPORT_'));
  assert.equal(support.length, 1);
  assert.match(support[0], /SUPPORT_PAYPAL_URL/);
  assert.doesNotMatch(warnings.join(' '), /private-value/);
  assert.deepEqual(errors.filter((error) => /SUPPORT_/.test(error)), []);
});

test('the support link is hidden when off and inside registration or payment steps', () => {
  assert.equal(shouldShowSupportLink('/', {}), false);
  for (const path of ['/', '/events', '/events/fun-run', '/about', '/shop', '/my-registrations']) {
    assert.equal(shouldShowSupportLink(path, MOCK), true, path);
  }
  for (const path of [
    '/events/fun-run/register', '/events/fun-run/register/guest', '/shop/cart', '/shop/checkout',
    '/orders/HR-1/payment', '/my-registrations/abc/payment', '/guest/registrations/token/payment',
    '/my-registrations/abc/merch'
  ]) {
    assert.equal(shouldShowSupportLink(path, MOCK), false, path);
  }
});
