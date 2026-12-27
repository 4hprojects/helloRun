'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { Window } = require('happy-dom');
const { formatPlaceName } = require('../src/scripts/build-ph-address-data');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'src/public/data/ph-address');
const places = JSON.parse(fs.readFileSync(path.join(DATA, 'places.json'), 'utf8'));
const cityByCode = new Map(places.cities.map((city) => [city[0], city]));
const provinceByCode = new Map(places.provinces);
const lookup = (zip) => (places.zips[zip] || []).map((code) => {
  const [, name, province] = cityByCode.get(code);
  return `${name}, ${provinceByCode.get(province)}`;
});

test('postal codes resolve to the right city and province', () => {
  assert.deepEqual(lookup('2600'), ['Baguio City, Benguet']);
  assert.deepEqual(lookup('6000'), ['Cebu City, Cebu']);
  assert.deepEqual(lookup('8000'), ['Davao City, Davao del Sur']);
  assert.deepEqual(lookup('1000'), ['Manila, Metro Manila']);
  assert.deepEqual(lookup('1101'), ['Quezon City, Metro Manila']);
  assert.deepEqual(lookup('1635'), ['Taguig City, Metro Manila']);
  assert.deepEqual(lookup('7300'), ['Isabela City, Basilan']);
  assert.equal(lookup('4034').length, 2);
});

test('every city has a province and a barangay list, and every postal code a known city', () => {
  for (const [code, name, province] of places.cities) {
    assert.ok(provinceByCode.has(province), name);
    const list = JSON.parse(fs.readFileSync(path.join(DATA, 'barangays', `${province}.json`), 'utf8'))[code];
    assert.ok(list?.length, `${name} has no barangays`);
  }
  for (const [zip, codes] of Object.entries(places.zips)) {
    assert.match(zip, /^\d{4}$/);
    codes.forEach((code) => assert.ok(cityByCode.has(code), zip));
  }
  assert.match(places.source, /GeoNames.*CC BY 4\.0/);
});

test('place names read the way people write addresses', () => {
  assert.equal(formatPlaceName('City of Baguio'), 'Baguio City');
  assert.equal(formatPlaceName('City of Manila'), 'Manila');
  assert.equal(formatPlaceName('City of Cagayan De Oro'), 'Cagayan de Oro City');
  assert.equal(formatPlaceName('Tagoloan Ii'), 'Tagoloan II');
});

const settle = async () => { for (let i = 0; i < 12; i += 1) await new Promise((resolve) => { setImmediate(resolve); }); };

async function openForm(form = {}, { offline = false } = {}) {
  const window = new Window({ url: 'https://hellorun.test/' });
  const html = ejs.render(fs.readFileSync(path.join(ROOT, 'src/views/partials/event-register-packages.ejs'), 'utf8'), {
    packages: [{ id: 'shirt', name: 'Shirt', isShipped: true, isAvailableNow: true, shirtSizes: [], includedItems: [] }],
    formData: { registrationPackageId: 'shirt', packageShippingForm: form }, errors: {}, isClosed: false
  }, { filename: path.join(ROOT, 'src/views/partials/event-register-packages.ejs') });
  window.document.body.innerHTML = `<form>${html}</form>`;
  window.fetch = async (url) => {
    if (offline) throw new Error('offline');
    const file = path.join(ROOT, 'src/public', new URL(url, 'https://hellorun.test').pathname);
    return { ok: true, json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) };
  };
  const source = fs.readFileSync(path.join(ROOT, 'src/public/js/ph-address-fields.js'), 'utf8');
  new Function('window', 'document', 'fetch', 'Event', 'Option', 'MutationObserver', source)(
    window, window.document, window.fetch, window.Event,
    function Option(text, value) {
      const option = window.document.createElement('option');
      option.textContent = text;
      option.value = value;
      return option;
    },
    window.MutationObserver
  );
  await settle();
  const get = (id) => window.document.getElementById(id);
  const set = async (id, value) => {
    get(id).value = value;
    get(id).dispatchEvent(new window.Event('input', { bubbles: true }));
    get(id).dispatchEvent(new window.Event('change', { bubbles: true }));
    await settle();
  };
  return { get, set, status: () => window.document.querySelector('[data-ph-status]').textContent };
}

test('the postal code comes first and fills the province, city, and barangay list', async () => {
  const page = await openForm();
  await page.set('shippingPostalCode', '2600');
  assert.equal(page.get('shippingProvince').value, 'Benguet');
  assert.equal(page.get('shippingCity').value, 'Baguio City');
  assert.equal(page.get('shippingBarangay').tagName, 'SELECT');
  assert.ok(page.get('shippingBarangay').options.length > 100);
});

test('a postal code shared by two cities asks which one', async () => {
  const page = await openForm();
  await page.set('shippingPostalCode', '4034');
  assert.equal(page.get('shippingProvince').value, 'Laguna');
  assert.equal(page.get('shippingCity').value, '');
  assert.match(page.status(), /covers .* or .*Choose yours/);
});

test('an unknown postal code is explained and does not block the lists', async () => {
  const page = await openForm();
  await page.set('shippingPostalCode', '9999');
  assert.match(page.status(), /could not find this postal code/);
  await page.set('shippingProvince', 'Siquijor');
  assert.ok(page.get('shippingCity').options.length > 2);
});

test('a mismatch is pointed out without changing the runner\'s choice', async () => {
  const page = await openForm({ shippingPostalCode: '2600', shippingProvince: 'Cebu', shippingCity: 'Cebu City', shippingBarangay: 'Lahug' });
  assert.equal(page.get('shippingCity').value, 'Cebu City');
  assert.equal(page.get('shippingBarangay').value, 'Lahug');
  assert.match(page.status(), /2600 is usually for Baguio City, Benguet/);
});

test('saved answers that are not in the lists stay as typed', async () => {
  const page = await openForm({ shippingPostalCode: '2600', shippingProvince: 'Benguet', shippingCity: 'Baguio City', shippingBarangay: 'Purok Uno' });
  assert.equal(page.get('shippingBarangay').tagName, 'INPUT');
  assert.equal(page.get('shippingBarangay').value, 'Purok Uno');
});

test('a barangay that is not listed can be typed', async () => {
  const page = await openForm();
  await page.set('shippingPostalCode', '2600');
  await page.set('shippingBarangay', '__other');
  assert.equal(page.get('shippingBarangay').tagName, 'INPUT');
  assert.equal(page.get('shippingBarangay').value, '');
});

test('the plain text fields still work when the lists cannot load', async () => {
  const page = await openForm({ shippingProvince: 'Benguet' }, { offline: true });
  assert.equal(page.get('shippingProvince').tagName, 'INPUT');
  assert.equal(page.get('shippingProvince').value, 'Benguet');
  assert.equal(page.get('shippingBarangay').tagName, 'INPUT');
});
