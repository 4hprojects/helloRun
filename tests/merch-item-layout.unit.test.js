'use strict';

const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { Window } = require('happy-dom');

const ROOT = path.join(__dirname, '..');
const PARTIAL = path.join(ROOT, 'src/views/partials/event-register-packages.ejs');
const CHART = [{ size: 'M', chestInches: 20, lengthInches: 27 }];
const entry = { id: 'entry', name: 'Participation', isAvailableNow: true, includedItems: [], shirtSizes: [], currentAmountLabel: 'Free' };
const merch = (id, name, extra = {}) => ({
  id, name, isAvailableNow: true, isShipped: true, includedItems: [], shirtSizes: ['M'], currentAmountLabel: 'PHP 599.00',
  notes: `${name} notes`, shippingLabel: 'Ships later', imageUrl: `https://cdn.example.test/${id}.webp`, ...extra
});
const SHIRT = merch('shirt', 'Participant shirt');
const MEDAL = merch('medal', 'Medal');

async function open(packages, registrationPackageId = 'entry', errors = {}) {
  const window = new Window({ url: 'https://hellorun.test/' });
  window.document.body.innerHTML = await ejs.renderFile(PARTIAL, {
    packages, errors, isClosed: false, shirtSizeChart: CHART, formData: { registrationPackageId }
  });
  return window;
}

test('each item has its photo, description, and price in one row with the size', async () => {
  const { document } = await open([entry, SHIRT, MEDAL], 'shirt');
  const links = Array.from(document.querySelectorAll('[data-merch-photo]'));
  assert.deepEqual(links.map((link) => link.getAttribute('href')), [SHIRT.imageUrl, MEDAL.imageUrl]);
  assert.equal(links[0].getAttribute('aria-label'), 'View larger photo of Participant shirt');
  // Without the script the photo still opens, in a new tab.
  assert.equal(links[0].getAttribute('target'), '_blank');
  assert.match(document.querySelector('[data-merch-details="shirt"]').textContent, /Participant shirt\s+PHP 599\.00\s+Participant shirt notes\s+Ships later\./);
  assert.ok(document.querySelector('.registration-merch-item [data-package-size] .registration-size-chart').hasAttribute('open'));
});

test('the size and its error stay together below the item, apart from the chart', async () => {
  const { document } = await open([entry, SHIRT, MEDAL], 'shirt', { packageShirtSize: 'Choose a shirt size.' });
  const choice = document.querySelector('[data-package-size] > .registration-size-choice');
  // The form script adds its own message to the closest .form-group.
  assert.equal(choice.querySelector('#packageShirtSize').closest('.form-group'), choice);
  assert.ok(choice.querySelector('label[for="packageShirtSize"]'));
  assert.ok(choice.querySelector('#packageShirtSize'));
  assert.equal(choice.querySelector('.error-text').textContent, 'Choose a shirt size.');
  assert.equal(choice.querySelector('.registration-size-chart'), null);
  assert.ok(document.querySelector('[data-package-size] > .registration-size-chart'));

  const css = fs.readFileSync(path.join(ROOT, 'src/public/css/event-register.css'), 'utf8');
  assert.match(css, /\.registration-package-size:not\(\[hidden\]\) \{\s*display: contents;/);
  assert.match(css, /\.registration-size-choice \{\s*grid-area: 2 \/ 1;/);
  assert.match(css, /\.registration-size-chart \{\s*grid-area: 1 \/ 2 \/ span 2;/);
});

test('the size field appears once in both layouts, and only when it is needed', async () => {
  const checkbox = (await open([entry, SHIRT])).document;
  assert.equal(checkbox.querySelectorAll('#packageShirtSize').length, 1);
  assert.equal(checkbox.querySelector('[data-package-size]').hidden, true);

  const cards = (await open([SHIRT, MEDAL], 'shirt')).document;
  assert.equal(cards.querySelectorAll('#packageShirtSize').length, 1);
  assert.equal(cards.querySelector('.registration-size-chart').hasAttribute('open'), false);
  // A card's photo selects the item, so it does not open the viewer.
  assert.equal(cards.querySelector('[data-merch-photo]'), null);

  const noSizes = (await open([entry, merch('towel', 'Towel', { shirtSizes: [] })], 'towel')).document;
  assert.equal(noSizes.querySelector('[data-package-size]'), null);
});

test('the viewer opens the chosen photo, zooms, and closes', async () => {
  const window = await open([entry, SHIRT, MEDAL], 'medal');
  const { document } = window;
  window.HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  window.HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  const source = fs.readFileSync(path.join(ROOT, 'src/public/js/merch-photo-viewer.js'), 'utf8');
  new Function('document', 'HTMLDialogElement', source)(document, window.HTMLDialogElement);
  const click = (target, init = {}) => {
    const event = new window.MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };

  const [shirt, medal] = document.querySelectorAll('[data-merch-photo]');
  assert.equal(click(medal, { ctrlKey: true }).defaultPrevented, false);
  assert.equal(document.querySelector('dialog'), null);

  assert.equal(click(medal).defaultPrevented, true);
  const dialog = document.querySelector('dialog');
  const zoom = dialog.querySelector('[data-photo-zoom]');
  assert.equal(dialog.hasAttribute('open'), true);
  assert.equal(dialog.querySelector('img').getAttribute('src'), MEDAL.imageUrl);
  assert.equal(dialog.querySelector('h2').textContent, 'Medal');
  click(zoom);
  assert.equal(zoom.getAttribute('aria-pressed'), 'true');
  click(dialog.querySelector('[data-photo-close]'));
  assert.equal(dialog.hasAttribute('open'), false);

  // The next photo opens fitted, in the same dialog.
  click(shirt);
  assert.equal(document.querySelectorAll('dialog').length, 1);
  assert.equal(zoom.getAttribute('aria-pressed'), 'false');
  assert.equal(dialog.querySelector('h2').textContent, 'Participant shirt');
});
