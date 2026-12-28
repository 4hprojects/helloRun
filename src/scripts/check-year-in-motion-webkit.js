'use strict';

// Existing local Playwright/WebKit only; no browser or package installation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const argument = (name) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3);
const modulePath = argument('playwright-module');
const executablePath = argument('webkit-executable');
if (!modulePath || !executablePath) throw new Error('Supply existing --playwright-module and --webkit-executable paths.');
const { webkit } = require(path.resolve(modulePath));
const output = path.resolve(__dirname, '../../docs/plans/year-in-motion/evidence');
function contrast(first, second) {
  const luminance = (color) => {
    const channels = color.match(/[\d.]+/g).slice(0, 3).map((value) => Number(value) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const a = luminance(first); const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
async function main() {
  const browser = await webkit.launch({ executablePath, headless: true });
  const results = [];
  try {
    for (const view of ['dashboard', 'recap', 'studio']) {
      for (const [width, textScale] of [[320, 1], [390, 1], [768, 1], [1440, 1], [320, 2]]) {
        console.log(`Checking WebKit ${view} ${width}px text ${textScale}x`);
        const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
        const page = await context.newPage();
        page.setDefaultTimeout(10000); page.setDefaultNavigationTimeout(15000);
        await page.goto(`http://127.0.0.1:34194/fixture/${view}`, { waitUntil: 'networkidle' });
        await page.bringToFront();
        if (textScale === 2) await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        if (view === 'dashboard') await page.locator('details').first().evaluate((element) => { element.open = true; });
        if (view === 'studio') await page.locator('[data-download]').waitFor({ state: 'visible' });
        if (view === 'studio') await page.waitForFunction(() => !document.querySelector('[data-download]').disabled);
        const state = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
          unnamedControls: [...document.querySelectorAll('main input, main select, main button')].filter((element) => element.type !== 'hidden' && !element.hidden)
            .filter((element) => !(element.getAttribute('aria-label') || element.getAttribute('aria-labelledby') || element.labels?.length || element.textContent.trim())).map((element) => element.name || element.tagName) }));
        assert.equal(state.width, width); assert.ok(state.scrollWidth <= width, JSON.stringify(state));
        assert.ok(state.reducedMotion); assert.deepEqual(state.unnamedControls, []);
        const accessibility = await page.locator('main').ariaSnapshot();
        assert.match(accessibility, /heading .*level=1/);
        assert.ok(!accessibility.includes('synthetic-owner'));
        if (view === 'recap') {
          await page.locator('.yim-slide:not([hidden])').focus(); await page.keyboard.press('ArrowRight');
          assert.match(await page.locator('[data-slide-status]').textContent(), /^Card 2/);
          await page.locator('[data-slide-replay]').click();
          assert.match(await page.locator('[data-slide-status]').textContent(), /^Card 1/);
        }
        if (width === 320 || width === 1440) await page.screenshot({ path: path.join(output, `webkit-${view}-${width}${textScale === 2 ? '-text200' : ''}.png`) });
        const result = { view, textScale, ...state, accessibleHeading: true };
        results.push(result);
        if (width === 1440) fs.writeFileSync(path.join(output, `webkit-${view}-accessibility.txt`), `${accessibility}\n`);
        if (view === 'dashboard' && width === 1440) {
          await page.keyboard.press('Tab'); await page.locator('.yim-hero .btn-primary').focus();
          const indicator = await page.locator('.yim-hero .btn-primary').evaluate((element) => {
            const style = getComputedStyle(element); let parent = element.parentElement;
            while (parent && getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)') parent = parent.parentElement;
            return { outline: style.outlineColor, width: parseFloat(style.outlineWidth), background: getComputedStyle(parent).backgroundColor };
          });
          result.focusIndicator = { ...indicator, contrast: contrast(indicator.outline, indicator.background) };
          assert.ok(indicator.width >= 2); assert.ok(result.focusIndicator.contrast >= 3, `Focus contrast failed: ${JSON.stringify(indicator)}`);
        }
        await context.close();
      }
    }
    fs.writeFileSync(path.join(output, 'phase8-webkit.json'), `${JSON.stringify({ synthetic: true, engine: 'Linux WebKit', cachedBuild: path.basename(path.dirname(executablePath)), driverVersion: require(path.join(modulePath, 'package.json')).version, results,
      limitation: 'Linux WebKit is not a physical Safari device or a human screen-reader usability assessment.' }, null, 2)}\n`);
    console.log(`Passed ${results.length} WebKit layout, keyboard and accessibility-tree scenarios.`);
  } finally { await browser.close(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
