'use strict';

const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { Window } = require('happy-dom');
const { SHIRT_SIZES } = require('../src/content/shirt-sizes');
const { getChosenPackageId, isMerchOrdered } = require('../src/utils/package-shipping');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const PARTIAL = path.join(__dirname, '../src/views/partials/event-register-packages.ejs');
const ENTRY = '2027k-participation';
const MEDAL = '2027k-medal';

const item = (id, name, currentAmount, extra = {}) => ({
  id, name, currentAmount, isAvailableNow: true, includedItems: [], shirtSizes: [],
  currentAmountLabel: currentAmount ? `PHP ${currentAmount}.00` : 'Free', ...extra
});
const merch = (id, name, amount, extra = {}) => item(id, name, amount, {
  isShipped: true, shirtSizes: [...SHIRT_SIZES], notes: `${name} notes`, shippingLabel: 'Ships later', ...extra
});
const PACKAGES = [
  item(ENTRY, 'Participation', 0),
  merch('2027k-challenger-shirt', 'Participant shirt', 599),
  merch(MEDAL, 'Medal', 599),
  merch('2027k-medal-shirt', 'Medal + finisher shirt', 1099)
];

const render = (packages, formData = { registrationPackageId: ENTRY }, errors = {}) => (
  ejs.renderFile(PARTIAL, { packages, formData, errors, isClosed: false })
);
const parse = (html) => {
  const { document } = new Window();
  document.body.innerHTML = html;
  return document;
};

test('the merch box appears beside one entry package only while merch is offered', async () => {
  const off = parse(await render(PACKAGES.slice(0, 1)));
  assert.equal(off.getElementById('orderMerch'), null);
  assert.equal(off.querySelectorAll('input[type="radio"]').length, 1);

  const on = parse(await render(PACKAGES));
  assert.equal(on.getElementById('orderMerch').checked, false);
  assert.equal(on.querySelectorAll('input[type="radio"]').length, 0);
  assert.equal(on.querySelector('input[name="registrationPackageId"]').value, ENTRY);
  assert.deepEqual(Array.from(on.querySelectorAll('#merchPackageId option'), (option) => option.textContent), [
    'Select an item', 'Participant shirt — PHP 599.00', 'Medal — PHP 599.00', 'Medal + finisher shirt — PHP 1099.00'
  ]);
  assert.equal(on.getElementById('merchPackageId').value, '');
});

test('other package setups keep the cards', async () => {
  const setups = {
    'add merch after registering': PACKAGES.slice(1),
    'two entry packages': [item('early', 'Early', 100), ...PACKAGES],
    'an entry package that is not on sale': [{ ...PACKAGES[0], isAvailableNow: false }, ...PACKAGES.slice(1)]
  };
  for (const [name, packages] of Object.entries(setups)) {
    const page = parse(await render(packages));
    assert.equal(page.getElementById('orderMerch'), null, name);
    assert.equal(page.querySelectorAll('input[type="radio"]').length, packages.length, name);
  }
});

test('the choice survives an error, and an item that is not on sale cannot be chosen', async () => {
  const kept = parse(await render(PACKAGES, {
    registrationPackageId: MEDAL, orderMerch: true, packageShippingForm: { shirtSize: 'M', shippingCity: 'Baguio' }
  }));
  assert.equal(kept.getElementById('orderMerch').checked, true);
  // happy-dom ignores a parsed `selected`, so the attribute is checked.
  assert.equal(kept.querySelector('#merchPackageId option[selected]').value, MEDAL);
  assert.equal(kept.querySelector('#packageShirtSize option[selected]').value, 'M');
  assert.equal(kept.getElementById('shippingCity').value, 'Baguio');
  assert.equal(kept.querySelector('[data-package-shipping]').hasAttribute('hidden'), false);
  assert.equal(kept.querySelector('input[name="registrationPackageId"]').value, ENTRY);

  const missing = parse(await render(PACKAGES, { registrationPackageId: '', orderMerch: true }, { registrationPackageId: 'Choose a merch item.' }));
  assert.equal(missing.getElementById('orderMerch').checked, true);
  assert.equal(missing.getElementById('merchPackageIdError').textContent, 'Choose a merch item.');

  const sold = parse(await render([PACKAGES[0], { ...PACKAGES[1], isAvailableNow: false }]));
  assert.equal(sold.querySelector('option[value="2027k-challenger-shirt"]').disabled, true);
});

test('the server reads the merch item only when the box is ticked, and never falls back to free entry', () => {
  const posted = { registrationPackageId: ENTRY, merchPackageId: MEDAL };
  assert.equal(getChosenPackageId(posted, ENTRY), ENTRY);
  assert.equal(getChosenPackageId({ ...posted, orderMerch: '1' }, ENTRY), MEDAL);
  assert.equal(getChosenPackageId({ ...posted, orderMerch: '1', merchPackageId: '' }, ENTRY), '');
  assert.equal(getChosenPackageId({}, ENTRY), ENTRY);
  assert.equal(getChosenPackageId({}, undefined), '');
  assert.equal(isMerchOrdered({}), false);
  assert.match(read('src/controllers/page/registration.controller.js'), /registrationPackageId: getChosenPackageId\(req\.body,/);
});

test('ticking the box asks for an item and its details, and unticking returns to free entry', async () => {
  const window = new Window({ url: 'https://hellorun.test/events/sample/register' });
  const { document } = window;
  document.body.innerHTML = `
    <form id="eventRegisterForm">
      <input type="hidden" name="participationMode" value="virtual"><input type="hidden" name="raceDistance" value="2027K">
      ${await render(PACKAGES)}
      <input type="checkbox" id="waiverAccepted" checked><input id="waiverSignature" value="Jamie Runner">
    </form>
    <span data-review-package></span><span data-review-total></span>
    <script type="application/json" id="registrationReviewData">${JSON.stringify({
      feeMode: 'paid', currency: 'PHP', expectedSignatureName: 'Jamie Runner',
      packages: PACKAGES.map((option) => ({
        id: option.id, label: option.name, amount: option.currentAmount, shirtSizes: option.shirtSizes, isShipped: Boolean(option.isShipped)
      }))
    })}</script>`;
  window.eval(read('src/public/js/event-register.js'));
  document.dispatchEvent(new window.Event('DOMContentLoaded'));

  const get = (id) => document.getElementById(id);
  const change = (element) => element.dispatchEvent(new window.Event('change', { bubbles: true }));
  const total = () => document.querySelector('[data-review-total]').textContent;
  const submit = () => {
    get('eventRegisterForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    return Array.from(document.querySelectorAll('.registration-client-field-error'), (error) => error.textContent);
  };
  const box = get('orderMerch');
  const select = get('merchPackageId');
  assert.equal(total(), 'Free');

  box.checked = true;
  change(box);
  assert.equal(box.getAttribute('aria-expanded'), 'true');
  assert.equal(total(), 'Choose an item');
  assert.deepEqual(submit(), ['Choose a merch item.']);

  select.value = MEDAL;
  change(select);
  assert.equal(total(), 'PHP 599.00');
  assert.equal(document.querySelector('[data-review-package]').textContent, 'Medal');
  const shown = Array.from(document.querySelectorAll('[data-merch-details]')).filter((details) => !details.hidden);
  assert.deepEqual(shown.map((details) => details.dataset.merchDetails), [MEDAL]);
  assert.equal(document.querySelector('[data-package-shipping]').hidden, false);
  assert.ok(submit().includes('Choose a shirt size.'));

  box.checked = false;
  change(box);
  assert.equal(total(), 'Free');
  assert.equal(document.querySelector('[data-package-shipping]').hidden, true);
  assert.equal(document.querySelector('[data-package-size]').hidden, true);
  assert.deepEqual(submit(), []);
});

test('a saved draft keeps the merch choice and never overwrites a hidden field', () => {
  const source = read('src/public/js/main.js');
  assert.match(source, /'orderMerch',\s*'merchPackageId'/);
  assert.match(source, /field\.type !== 'hidden'/);
});
