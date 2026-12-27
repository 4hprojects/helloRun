'use strict';

// Installed Firefox, local synthetic fixture, WebDriver BiDi; no added browser package.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const output = path.resolve(__dirname, '../../docs/plans/year-in-motion/evidence');
const profile = fs.mkdtempSync(path.join(os.homedir(), 'hellorun-yim-firefox-'));
fs.writeFileSync(path.join(profile, 'user.js'), 'user_pref("ui.prefersReducedMotion", 1);\nuser_pref("browser.shell.checkDefaultBrowser", false);\n');
const browser = spawn('firefox', ['--headless', '--no-remote', '--profile', profile, '--remote-debugging-port', '34202', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let startup = '';
browser.stderr.on('data', (chunk) => { startup = (startup + chunk).slice(-1000); });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function connect() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (browser.exitCode !== null) throw new Error(`Firefox exited ${browser.exitCode}: ${startup}`);
    const socket = new WebSocket('ws://127.0.0.1:34202/session');
    const ready = await new Promise((resolve) => {
      const timeout = setTimeout(() => { socket.close(); resolve(false); }, 500);
      socket.addEventListener('open', () => { clearTimeout(timeout); resolve(true); }, { once: true });
      socket.addEventListener('error', () => { clearTimeout(timeout); resolve(false); }, { once: true });
    });
    if (ready) return socket;
    await pause(100);
  }
  throw new Error('Firefox BiDi did not become ready.');
}
async function main() {
  const socket = await connect();
  const pending = new Map();
  let sequence = 0;
  socket.addEventListener('message', (event) => {
    const response = JSON.parse(event.data);
    const request = pending.get(response.id);
    if (!request) return;
    pending.delete(response.id); clearTimeout(request.timeout);
    if (response.type === 'error') request.reject(new Error(`${response.error}: ${response.message}`));
    else request.resolve(response.result);
  });
  const command = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`Firefox timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve, reject, timeout }); socket.send(JSON.stringify({ id, method, params }));
  });
  try {
    const session = await command('session.new', { capabilities: {} });
    const results = [];
    for (const view of ['dashboard', 'recap', 'studio']) {
      for (const [width, zoom] of [[320, 1], [390, 1], [768, 1], [1440, 1], [320, 2]]) {
        const { context } = await command('browsingContext.create', { type: 'tab' });
        await command('browsingContext.setViewport', { context, viewport: { width, height: 1000 }, devicePixelRatio: 1 });
        await command('browsingContext.navigate', { context, url: `http://127.0.0.1:34194/fixture/${view}`, wait: 'complete' });
        const evaluate = async (expression) => {
          const result = await command('script.evaluate', { expression, target: { context }, awaitPromise: true });
          if (result.type === 'exception') throw new Error('Firefox fixture script failed.');
          return result.result.value;
        };
        if (zoom === 2) await evaluate("document.documentElement.style.fontSize='200%'");
        if (view === 'dashboard') await evaluate("document.querySelector('details').open=true");
        await pause(200);
        if (view === 'studio') {
          for (let attempt = 0; attempt < 50; attempt += 1) { if (await evaluate("!document.querySelector('[data-download]').disabled")) break; await pause(100); }
        }
        const result = JSON.parse(await evaluate(`JSON.stringify({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,previewReady:${view === 'studio' ? "!document.querySelector('[data-download]').disabled" : 'true'}})`));
        Object.assign(result, { view, zoom });
        if (result.width !== width || result.scrollWidth > width || !result.reducedMotion || !result.previewReady) throw new Error(`Firefox acceptance failed: ${JSON.stringify(result)}`);
        if (view === 'recap') {
          await evaluate("document.querySelector('.yim-slide:not([hidden])').focus()");
          await command('input.performActions', { context, actions: [{ type: 'key', id: 'recap-keyboard', actions: [{ type: 'keyDown', value: '\uE014' }, { type: 'keyUp', value: '\uE014' }] }] });
          result.keyboardNext = await evaluate("document.querySelector('[data-slide-status]').textContent");
          if (!result.keyboardNext.startsWith('Card 2')) throw new Error('Firefox keyboard recap failed.');
        }
        if (width === 320 || width === 1440) {
          const screenshot = await command('browsingContext.captureScreenshot', { context, origin: 'viewport' });
          fs.writeFileSync(path.join(output, `firefox-${view}-${width}${zoom === 2 ? '-zoom200' : ''}.png`), Buffer.from(screenshot.data, 'base64'));
        }
        results.push(result);
        await command('browsingContext.close', { context });
      }
    }
    fs.writeFileSync(path.join(output, 'firefox-checks.json'), `${JSON.stringify({ synthetic: true, browser: session.capabilities.browserName, version: session.capabilities.browserVersion, results, limitation: 'Local Linux Firefox; physical-device, Safari and assistive-technology checks remain staging gates.' }, null, 2)}\n`);
    console.log(`Passed ${results.length} Firefox scenarios.`);
    await command('session.end');
  } finally { socket.close(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(async () => {
  if (browser.exitCode === null) {
    const exit = new Promise((resolve) => browser.once('exit', resolve));
    browser.kill('SIGTERM');
    const timeout = setTimeout(() => browser.kill('SIGKILL'), 5000);
    await exit; clearTimeout(timeout);
  }
  fs.rmSync(profile, { recursive: true, force: true });
});
