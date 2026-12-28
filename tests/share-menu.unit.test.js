'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { Window } = require('happy-dom');
const { buildShareLinks, buildShareMenu, getShareImagePath } = require('../src/utils/share-links');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const partialPath = path.join(root, 'src/views/partials/share-menu.ejs');
const LABELS = ['Instagram', 'Facebook', 'X', 'LinkedIn', 'WhatsApp', 'Email', 'Copy link'];
const share = { url: 'https://hellorun.test/events/run?a=1&b=2', title: 'Run & Walk "2027"', text: 'Join me & run' };
const render = (extra = {}) => ejs.renderFile(partialPath, { buildShareMenu, instanceId: 'test', ...share, ...extra });

const SPOTS = {
  'src/views/pages/badge-verification.ejs': 1,
  'src/views/pages/runner-badge-collection.ejs': 1,
  'src/views/pages/runner-profile.ejs': 1,
  'src/views/certificates/verification-result.ejs': 1,
  'src/views/runner/partials/dashboard-latest-achievement.ejs': 1,
  'src/views/pages/events.ejs': 2,
  'src/views/pages/event-details.ejs': 2,
  'src/views/pages/blog-post.ejs': 2
};

test('share links are encoded and carry the page address', () => {
  const links = buildShareLinks(share);
  const url = encodeURIComponent(share.url);
  assert.equal(links.facebook, `https://www.facebook.com/sharer/sharer.php?u=${url}`);
  assert.equal(links.x, `https://twitter.com/intent/tweet?text=Join%20me%20%26%20run&url=${url}`);
  assert.equal(links.linkedin, `https://www.linkedin.com/sharing/share-offsite/?url=${url}`);
  assert.equal(links.whatsapp, `https://api.whatsapp.com/send?text=${encodeURIComponent(`${share.text} ${share.url}`)}`);
  assert.equal(links.email, `mailto:?subject=${encodeURIComponent(share.title)}&body=${encodeURIComponent(`${share.text}\n\n${share.url}`)}`);
});

test('the share image address is on this site and ignores the query', () => {
  assert.equal(getShareImagePath(share.url), '/events/run/share-image.jpg');
  assert.equal(getShareImagePath('/events?q=trail'), '/events/share-image.jpg');
  assert.equal(getShareImagePath('https://other.test/badges/1'), '/badges/1/share-image.jpg');
  assert.equal(getShareImagePath(''), '');
});

test('the drop-down and the row offer the same seven options in the same order', async () => {
  for (const variant of ['menu', 'row']) {
    const window = new Window();
    window.document.body.innerHTML = await render({ variant });
    const options = Array.from(window.document.querySelectorAll('.share-option'));
    assert.deepEqual(options.map((option) => option.textContent.trim()), LABELS);
    assert.ok(options.every((option) => option.querySelector('svg')));
    assert.ok(options.filter((option) => option.target === '_blank').every((option) => option.rel === 'noopener noreferrer'));
    assert.equal(window.document.querySelector('[data-share]').dataset.shareTitle, share.title);
  }
});

test('every share spot uses the shared menu and no page builds its own links', () => {
  for (const [file, count] of Object.entries(SPOTS)) {
    const source = read(file);
    assert.equal((source.match(/partials\/share-menu'/g) || []).length, count, file);
    assert.doesNotMatch(source, /sharer\.php|intent\/tweet|share-offsite/, file);
  }
  for (const file of Object.keys(SPOTS).filter((name) => !name.includes('/partials/')).concat('src/views/runner/dashboard.ejs')) {
    assert.match(read(file), /\/js\/share-menu\.js/, file);
    assert.match(read(file), /\/css\/share-menu\.css/, file);
  }
});

test('open menus are not hidden or covered on event and article pages', () => {
  assert.match(read('src/public/css/event-details.css'), /\.event-landing-hero:has\(\.share-menu\[open\]\) \{\s*position: relative;\s*z-index: 10/);
  assert.doesNotMatch(read('src/public/css/blog-pages.css'), /\.share-menu-options \{[^}]*display: none/);
});

test('the public runner profile loads the stylesheet that holds its styles', () => {
  assert.match(read('src/views/pages/runner-profile.ejs'), /\/css\/static-pages\.css/);
  assert.match(read('src/public/css/static-pages.css'), /\.runner-profile-badge-art:has\(img\) \{ width: 72px/);
});

async function openPage({ phone, canShare = true, shareResult = async () => {}, fetchOk = true } = {}) {
  const window = new Window({ url: 'https://hellorun.test/events/run' });
  const calls = { shared: [], copied: [], fetched: [] };
  window.matchMedia = () => ({ matches: phone });
  window.HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: async (value) => calls.copied.push(value) } });
  Object.defineProperty(window.navigator, 'canShare', { configurable: true, value: () => canShare });
  Object.defineProperty(window.navigator, 'share', { configurable: true, value: async (data) => { calls.shared.push(data); return shareResult(); } });
  window.fetch = async (address) => {
    calls.fetched.push(address);
    return { ok: fetchOk, blob: async () => new window.Blob(['image'], { type: 'image/jpeg' }) };
  };
  window.document.body.innerHTML = await render();
  window.eval(read('src/public/js/share-menu.js'));
  return {
    window,
    calls,
    async choose(key) {
      window.document.querySelector(`.share-option-${key}`).click();
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  };
}

test('Instagram on a phone passes the image file to the share sheet', async () => {
  const page = await openPage({ phone: true });
  await page.choose('instagram');
  assert.deepEqual(page.calls.fetched, ['/events/run/share-image.jpg']);
  assert.equal(page.calls.shared.length, 1);
  assert.equal(page.calls.shared[0].files[0].type, 'image/jpeg');
  assert.equal(page.window.document.querySelector('.share-viewer'), null);
});

test('closing the phone share sheet does nothing else', async () => {
  const page = await openPage({ phone: true, shareResult: async () => { throw Object.assign(new Error('closed'), { name: 'AbortError' }); } });
  await page.choose('instagram');
  assert.equal(page.window.document.querySelector('.share-viewer'), null);
});

test('an expired tap offers a new share button', async () => {
  const page = await openPage({ phone: true, shareResult: async () => { throw Object.assign(new Error('late'), { name: 'NotAllowedError' }); } });
  await page.choose('instagram');
  assert.equal(page.window.document.querySelector('[data-share-send]').hidden, false);
});

test('Instagram on a computer opens the image window', async () => {
  const page = await openPage({ phone: false });
  await page.choose('instagram');
  const viewer = page.window.document.querySelector('.share-viewer');
  assert.ok(viewer.open);
  assert.equal(viewer.querySelector('[data-share-download]').getAttribute('href'), '/events/run/share-image.jpg');
  assert.equal(viewer.querySelector('[data-share-send]').hidden, true);
  assert.equal(page.calls.shared.length, 0);
  viewer.querySelector('[data-share-copy]').click();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(page.calls.copied, [share.url]);
});

test('a phone that cannot share files gets the image window, and a failed image is reported', async () => {
  const unsupported = await openPage({ phone: true, canShare: false });
  await unsupported.choose('instagram');
  assert.ok(unsupported.window.document.querySelector('.share-viewer').open);

  const failed = await openPage({ phone: true, fetchOk: false });
  await failed.choose('instagram');
  assert.match(failed.window.document.querySelector('[data-share-status]').textContent, /Could not load the image/);
});

test('copy link uses the page address and announces the result', async () => {
  const page = await openPage({ phone: false });
  await page.choose('copy');
  assert.deepEqual(page.calls.copied, [share.url]);
  assert.equal(page.window.document.querySelector('[data-share-status]').textContent, 'Link copied.');
});
