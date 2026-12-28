'use strict';

// Drive installed Chromium over CDP. All pages and data belong to the loopback synthetic fixture.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const output = path.resolve(__dirname, '../../docs/plans/year-in-motion/evidence');
const profile = fs.mkdtempSync(path.resolve(__dirname, '../../tmp/yim-browser-'));
const chrome = spawn('chromium', ['--headless', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--disable-component-update', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function main() {
  const endpoint = await new Promise((resolve, reject) => {
    let log = '';
    const timeout = setTimeout(() => reject(new Error('Chromium debugger did not start.')), 15000);
    chrome.stderr.on('data', (chunk) => { log += chunk; const match = /DevTools listening on (ws:\/\/[^\s]+)/.exec(log); if (match) { clearTimeout(timeout); resolve(match[1]); } });
    chrome.once('error', reject);
  });
  const socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', (event) => { const data = JSON.parse(event.data); const request = pending.get(data.id); if (request) { clearTimeout(request.timeout); pending.delete(data.id); if (data.error) request.reject(new Error(data.error.message)); else request.resolve(data.result); } });
  const command = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const requestId = ++id;
    const timeout = setTimeout(() => { pending.delete(requestId); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
    pending.set(requestId, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id: requestId, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const results = [];
  try {
    for (const view of ['dashboard', 'recap', 'studio']) {
      for (const [width, zoom] of [[320, 1], [390, 1], [768, 1], [1440, 1], [320, 2]]) {
        const { targetId } = await command('Target.createTarget', { url: 'about:blank' });
        const { sessionId } = await command('Target.attachToTarget', { targetId, flatten: true });
        await command('Page.enable', {}, sessionId);
        await command('Network.enable', {}, sessionId);
        await command('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*', '*google-analytics.com*', '*doubleclick.net*'] }, sessionId);
        await command('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 && zoom === 1 }, sessionId);
        await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
        await command('Page.navigate', { url: `http://127.0.0.1:34194/fixture/${view}` }, sessionId);
        const evaluate = async (expression) => (await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)).result.value;
        for (let attempt = 0; attempt < 60; attempt += 1) { if (await evaluate("document.readyState === 'complete' && !!document.querySelector('.yim-page')")) break; await pause(100); }
        if (zoom === 2) await evaluate("document.documentElement.style.fontSize = '200%' ");
        if (view === 'dashboard') await evaluate("document.querySelector('details').open=true");
        await pause(200);
        if (view === 'studio') {
          for (let attempt = 0; attempt < 40; attempt += 1) { if (await evaluate("!document.querySelector('[data-download]').disabled")) break; await pause(100); }
        }
        const result = await evaluate(`({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, overflow: document.documentElement.scrollWidth > innerWidth, title: document.querySelector('h1')?.textContent, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, previewReady: ${view === 'studio' ? "!document.querySelector('[data-download]').disabled" : 'true'} })`);
        result.view = view; result.zoom = zoom;
        if (result.width !== width || result.overflow || !result.previewReady) {
          result.overflowElements = await evaluate(`[...document.querySelectorAll('body *')].filter(node=>node.getBoundingClientRect().right>${width}).slice(0,8).map(node=>({tag:node.tagName,className:node.className,text:node.textContent.slice(0,60),right:node.getBoundingClientRect().right}))`);
          throw new Error(`Browser acceptance failed: ${JSON.stringify(result)}`);
        }
        if (view === 'recap') {
          await evaluate("document.querySelector('.yim-slide:not([hidden])').focus()");
          await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight' }, sessionId);
          result.keyboardNext = await evaluate("document.querySelector('[data-slide-status]').textContent");
          if (!result.keyboardNext.startsWith('Card 2')) throw new Error('Keyboard recap navigation failed.');
          await evaluate("document.querySelector('[data-slide-replay]').click()");
        }
        if (view === 'studio' && width === 1440) {
          await evaluate("document.querySelector('[name=showName]').checked=false;document.querySelector('[name=showName]').dispatchEvent(new Event('change',{bubbles:true}))");
          await pause(1000);
          result.hideNamePreview = await evaluate("!document.querySelector('[data-download]').disabled");
          if (!result.hideNamePreview) throw new Error('Studio live preview failed.');
        }
        if ([320, 1440].includes(width)) {
          const { data } = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId);
          fs.writeFileSync(path.join(output, `${view}-${width}${zoom === 2 ? '-zoom200' : ''}.png`), Buffer.from(data, 'base64'));
        }
        results.push(result);
        await command('Target.closeTarget', { targetId });
      }
    }
    fs.writeFileSync(path.join(output, 'browser-checks.json'), `${JSON.stringify({ synthetic: true, browser: 'Installed Chromium via CDP', results, limitation: 'Automated local fixtures; screen-reader and physical-device checks remain owner staging gates.' }, null, 2)}\n`);
    console.log(`Passed ${results.length} browser scenarios, including exact 320px, 200% text, reduced motion, keyboard recap and Studio preview.`);
  } finally { socket.close(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => chrome.kill('SIGTERM'));
