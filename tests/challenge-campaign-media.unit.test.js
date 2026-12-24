const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const sharp = require('sharp');
const { buildPublicEventSeo, renderEventDetailsContent } = require('../src/utils/event-public-view');
const { getCreateEventFormDataFromEvent } = require('../src/services/event-form.service');
const { get2026KCreateEventDefaults } = require('../src/utils/event-template');
const copy2026 = require('../src/content/events/2026k-hellorun-challenge');
const copy2027 = require('../src/content/events/2027k-hellorun-challenge');
const { TARGETS } = require('../src/scripts/update-challenge-media');

const root = path.resolve(__dirname, '..');
const target = (name) => TARGETS.find((item) => item.name === name);

test('builder form data gives the rich editor HTML, so saving keeps Markdown structure', () => {
  const html = getCreateEventFormDataFromEvent({ eventDetailsMarkdown: '## Rules\n\n- One\n- Two' }).eventDetailsMarkdown;
  assert.match(html, /<h2>Rules<\/h2>[\s\S]*<ul>[\s\S]*<li>One<\/li>[\s\S]*<li>Two<\/li>/);
  // A second open and save does not change it.
  assert.equal(renderEventDetailsContent(html), html);
  assert.equal(getCreateEventFormDataFromEvent({}).eventDetailsMarkdown, '');
  assert.match(get2026KCreateEventDefaults().eventDetailsMarkdown, /<h2>/);
});

test('link previews prefer the social image and never claim a size for posters', () => {
  const poster = buildPublicEventSeo({ slug: 'x', posterImageUrl: 'https://cdn.example/p.webp' }, 'https://example.com');
  assert.equal(poster.ogImage, 'https://cdn.example/p.webp');
  assert.equal(poster.ogImageWidth, null);
  const social = buildPublicEventSeo({ slug: 'x', posterImageUrl: 'https://cdn.example/p.webp', socialImageUrl: 'https://cdn.example/s.jpg' }, 'https://example.com');
  assert.equal(social.ogImage, 'https://cdn.example/s.jpg');
  assert.deepEqual([social.ogImageWidth, social.ogImageHeight], [1200, 630]);
});

test('head omits size tags only when the size is unknown', async () => {
  const render = (seo) => ejs.renderFile(path.join(root, 'src/views/layouts/head.ejs'), { title: 'T', seo, locals: {} });
  assert.doesNotMatch(await render({ ogImage: 'https://c/x.webp', ogImageWidth: null, ogImageHeight: null }), /og:image:width/);
  assert.match(await render({ ogImage: 'https://c/x.webp' }), /og:image:width" content="1200"/);
});

test('guide text is replaced only when it is the known defective version', () => {
  const t26 = target('2026k');
  const broken = { description: '2026k HelloRun Challenge is a HelloRun virtual event scheduled from Jan 1', eventDetailsMarkdown: '<p># 2026k HelloRun Challenge ## Event Window - Registration opens: Jan 1</p>' };
  assert.deepEqual(t26.text(broken), { description: copy2026.EVENT_DESCRIPTION, eventDetailsMarkdown: copy2026.EVENT_DETAILS_MARKDOWN });
  assert.deepEqual(t26.text({ description: 'Edited', eventDetailsMarkdown: '<h2>Edited</h2>' }), {});

  const t27 = target('2027k');
  const wrapped = copy2027.EVENT_DETAILS_MARKDOWN.replace('Every approved kilometer', 'Every approved\nkilometer');
  assert.deepEqual(t27.text({ eventDetailsMarkdown: wrapped }), { eventDetailsMarkdown: copy2027.EVENT_DETAILS_MARKDOWN });
  assert.deepEqual(t27.text({ eventDetailsMarkdown: `${wrapped}\n\nEdited` }), {});
  assert.deepEqual(t27.text({ eventDetailsMarkdown: copy2027.EVENT_DETAILS_MARKDOWN }), {});
});

test('published assets exist at their declared sizes', async () => {
  const expected = { logoFile: [2048, 2048], bannerImageFile: [2172, 724], posterImageFile: [2160, 2700], social: [1200, 630] };
  for (const item of TARGETS) {
    for (const [key, name] of Object.entries(item.files)) {
      const meta = await sharp(fs.readFileSync(path.join(root, item.dir, name))).metadata();
      assert.deepEqual([meta.width, meta.height], expected[key], name);
    }
  }
});
