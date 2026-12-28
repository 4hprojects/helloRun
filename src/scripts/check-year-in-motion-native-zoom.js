'use strict';

// Native Firefox browser zoom through its own disposable WebDriver session.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const profileRoot = fs.mkdtempSync(path.join(os.homedir(), 'hellorun-yim-zoom-'));
const output = path.resolve(__dirname, '../../docs/plans/year-in-motion/evidence');
const base = 'http://127.0.0.1:34216';
const driver = spawn('geckodriver', ['--host', '127.0.0.1', '--port', '34216', '--profile-root', profileRoot, '--allow-system-access'], { stdio: 'ignore' });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let session;
async function call(route, body, method = 'POST') {
  const response = await fetch(`${base}${route}`, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const data = (await response.json()).value;
  if (data?.error) throw new Error(data.message);
  return data;
}
const execute = (script, args = []) => call(`/session/${session}/execute/sync`, { script, args });
async function zoom(value) {
  await call(`/session/${session}/moz/context`, { context: 'chrome' });
  await execute('FullZoom.setZoom(arguments[0]); return true;', [value]);
  for (let index = 0; index < 50; index += 1) {
    if (await execute('return ZoomManager.getZoomForBrowser(gBrowser.selectedBrowser);') === value) break;
    await pause(50);
  }
  const actual = await execute('return ZoomManager.getZoomForBrowser(gBrowser.selectedBrowser);');
  assert.equal(actual, value);
  await call(`/session/${session}/moz/context`, { context: 'content' });
}
async function main() {
  for (let index = 0; index < 100; index += 1) {
    try { if ((await call('/status', undefined, 'GET')).ready) break; } catch (_) { /* Driver startup. */ }
    await pause(100);
  }
  const created = await call('/session', { capabilities: { alwaysMatch: { browserName: 'firefox', 'moz:firefoxOptions': { args: ['-headless'], prefs: { 'ui.prefersReducedMotion': 1 } } } } });
  session = created.sessionId;
  const results = [];
  for (const view of ['dashboard', 'recap', 'studio']) {
    for (const width of [1280, 640]) {
      await call(`/session/${session}/window/rect`, { width, height: 1000 });
      await zoom(1);
      await call(`/session/${session}/url`, { url: `http://127.0.0.1:34194/fixture/${view}` });
      const before = await execute('return innerWidth;');
      await zoom(2); await pause(200);
      if (view === 'studio') {
        for (let index = 0; index < 50; index += 1) { if (await execute("return !document.querySelector('[data-download]').disabled;")) break; await pause(100); }
      }
      const state = await execute("return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,ratio:devicePixelRatio,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,scrollBehavior:getComputedStyle(document.documentElement).scrollBehavior,heading:document.querySelector('h1').textContent};");
      assert.ok(state.scrollWidth <= state.width, JSON.stringify(state));
      assert.ok(Math.abs(state.width * 2 - before) <= 2, 'Native browser zoom did not halve the CSS viewport.');
      assert.ok(state.reducedMotion); assert.equal(state.scrollBehavior, 'auto');
      const png = await call(`/session/${session}/screenshot`, undefined, 'GET');
      fs.writeFileSync(path.join(output, `native-zoom-${view}-${width}.png`), Buffer.from(png, 'base64'));
      results.push({ view, outerWidth: width, browserZoom: 2, baselineCssWidth: before, ...state });
      console.log(`PASS native Firefox 200% ${view} at ${width}px window`);
    }
  }
  fs.writeFileSync(path.join(output, 'phase8-native-zoom.json'), `${JSON.stringify({ synthetic: true, browser: 'Firefox', version: created.capabilities.browserVersion, results }, null, 2)}\n`);
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(async () => {
  if (session) await call(`/session/${session}`, undefined, 'DELETE').catch(() => {});
  if (driver.exitCode === null) { const exit = new Promise((resolve) => driver.once('exit', resolve)); driver.kill('SIGTERM'); const timeout = setTimeout(() => driver.kill('SIGKILL'), 5000); await exit; clearTimeout(timeout); }
  fs.rmSync(profileRoot, { recursive: true, force: true });
});
