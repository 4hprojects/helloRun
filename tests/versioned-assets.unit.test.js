'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { addAssetVersions, createVersionedEjsEngine } = require('../src/utils/versioned-assets');

const version = (html) => addAssetVersions(html, 'abc1234');

test('local styles and scripts get the version, and the nonce stays', () => {
  assert.equal(version('<link rel="stylesheet" href="/css/a.css">'), '<link rel="stylesheet" href="/css/a.css?v=abc1234">');
  assert.equal(
    version('<script nonce="n+/=" src="/js/a.js" defer></script><script nonce="n+/=" src="/js/b.js"></script>'),
    '<script nonce="n+/=" src="/js/a.js?v=abc1234" defer></script><script nonce="n+/=" src="/js/b.js?v=abc1234"></script>'
  );
  assert.match(addAssetVersions('<link href="/css/a.css">', 'a b"<'), /\?v=a%20b%22%3C"/);
});

test('everything else is left alone', () => {
  for (const html of [
    '<link rel="stylesheet" href="/css/a.css?v=old">',
    '<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">',
    '<script src="https://other.test/js/a.js"></script>',
    '<script src="//other.test/js/a.js"></script>',
    '<link rel="canonical" href="https://hellorun.online/js/a">',
    '<link rel="manifest" href="/site.webmanifest">',
    '<img src="/images/a.webp"><a href="/js/a.js">file</a>',
    '<script nonce="n">const tag = \'<link href="/css/a.css">\';</script>',
    '<p>&lt;script src=&#34;/js/a.js&#34;&gt;</p>'
  ]) assert.equal(version(html), html);
});

test('the Express engine covers includes and cached views, and passes errors on', async (t) => {
  const views = fs.mkdtempSync(path.join(os.tmpdir(), 'hellorun-views-'));
  t.after(() => fs.rmSync(views, { recursive: true, force: true }));
  fs.writeFileSync(path.join(views, 'part.ejs'), '<script src="/js/part.js"></script>');
  fs.writeFileSync(path.join(views, 'page.ejs'), '<link href="/css/<%= name %>.css"><%- include(\'part\') %>');
  fs.writeFileSync(path.join(views, 'broken.ejs'), '<%= missing.value %>');

  const app = express();
  app.set('views', views);
  app.set('view engine', 'ejs');
  app.engine('ejs', createVersionedEjsEngine('abc1234'));
  app.enable('view cache');
  const render = (name, locals) => new Promise((resolve, reject) => {
    app.render(name, locals, (error, html) => (error ? reject(error) : resolve(html)));
  });

  for (const name of ['one', 'two']) {
    assert.equal(await render('page', { name }), `<link href="/css/${name}.css?v=abc1234"><script src="/js/part.js?v=abc1234"></script>`);
  }
  await assert.rejects(render('broken', {}), /missing/);
});

test('the server uses the versioned engine with the deployed version', () => {
  const server = fs.readFileSync(path.join(__dirname, '../src/server.js'), 'utf8');
  assert.match(server, /app\.engine\('ejs', createVersionedEjsEngine\(app\.locals\.assetVersion\)\)/);
  assert.ok(server.indexOf('app.locals.assetVersion =') < server.indexOf("app.engine('ejs'"));
});
