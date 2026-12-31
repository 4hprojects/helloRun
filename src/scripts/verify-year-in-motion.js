'use strict';

// Synthetic, DB-free evidence. No production configuration is loaded.
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { execFileSync } = require('node:child_process');
const ejs = require('ejs');
const express = require('express');
const sharp = require('sharp');
const { aggregateYear, formatMetric } = require('../services/year-in-motion-aggregate.service');
const { renderPng, CAMPAIGN_URL } = require('../services/year-in-motion-renderer.service');
const { METRICS, SIZES, normalizeDesign } = require('../services/year-in-motion.service');
const output = path.resolve(__dirname, '../../docs/plans/year-in-motion/evidence');
const rows = Array.from({ length: 120 }, (_, index) => ({ _id: `synthetic-${index}`, runnerId: 'synthetic-owner', status: 'approved', source: 'manual_upload',
  runDate: new Date(Date.UTC(2026, index % 12, 1 + Math.floor(index / 12))), runType: 'run', distanceKm: 5 + index % 10,
  elapsedMs: (5 + index % 10) * 360000, activityTiming: 'elapsed', canonicalActivityId: `synthetic-activity-${index}` }));
const summary = { ...aggregateYear({ owner: 'synthetic-owner', year: 2026, rows, awards: [], now: new Date('2026-12-24T00:00:00Z') }),
  goal: { targetMeters: 1200000, version: 0 }, period: 'Year to date' };
const percentile = (values, p) => values.slice().sort((a, b) => a - b)[Math.min(values.length - 1, Math.ceil(values.length * p) - 1)];
async function verify() {
  fs.mkdirSync(output, { recursive: true });
  const times = [];
  const large = Array.from({ length: 10000 }, (_, index) => ({ ...rows[index % rows.length], _id: `large-${index}`, canonicalActivityId: `large-${index}` }));
  for (let i = 0; i < 25; i += 1) { const start = performance.now(); aggregateYear({ owner: 'synthetic-owner', year: 2026, rows: large, awards: [] }); times.push(performance.now() - start); }
  const renders = [];
  const qrResults = [];
  const qrModule = process.argv.find((arg) => arg.startsWith('--qr-module='))?.slice(12);
  const decode = qrModule ? require(path.resolve(qrModule)) : null;
  for (const size of Object.keys(SIZES)) {
    const start = performance.now();
    const buffer = await renderPng(summary, { size, alias: 'Synthetic Runner', showName: true });
    renders.push(performance.now() - start);
    fs.writeFileSync(path.join(output, `${size}.png`), buffer);
    if (decode) {
      for (const scale of [1, 0.75]) {
        const image = sharp(buffer);
        if (scale !== 1) image.resize({ width: Math.round(SIZES[size][0] * scale) });
        const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const found = decode(new Uint8ClampedArray(data), info.width, info.height);
        if (found?.data !== CAMPAIGN_URL) throw new Error(`QR failed for ${size} at ${scale}`);
        qrResults.push({ size, scale, decoded: found.data });
      }
    }
  }
  const evidence = { synthetic: true, node: process.version, platform: process.platform, baseCommit: execFileSync('git', ['merge-base', 'origin/main', 'HEAD'], { encoding: 'utf8', cwd: path.resolve(__dirname, '../..') }).trim(),
    fixture: { runs: summary.metrics.runs, distanceMeters: summary.metrics.distanceMeters },
    aggregate: { records: large.length, samples: times.length, p50Ms: percentile(times, 0.5), p95Ms: percentile(times, 0.95) },
    render: { samples: renders.length, p50Ms: percentile(renders, 0.5), p95Ms: percentile(renders, 0.95) },
    memory: process.memoryUsage(), qrResults, limitation: 'Local synthetic pure-compute/render measurements. Not staging HTTP/query latency or production capacity.' };
  fs.writeFileSync(path.join(output, 'benchmarks.json'), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify(evidence, null, 2));
  if (process.argv.includes('--serve')) {
    const app = express();
    app.use(express.json({ limit: '32kb' }));
    app.set('view engine', 'ejs');
    app.set('views', path.resolve(__dirname, '../views'));
    app.use(express.static(path.resolve(__dirname, '../public')));
    app.use('/evidence', express.static(output));
    app.post('/api/runner/year-in-motion/2026/:operation', async (req, res) => {
      if (!['preview', 'export'].includes(req.params.operation) || req.body.revision !== summary.revision) return res.sendStatus(409);
      try { res.type('png').send(await renderPng(summary, req.body.settings)); } catch (error) { res.status(400).json({ message: error.message }); }
    });
    app.get('/fixture/:view', async (req, res) => {
      if (!['dashboard', 'recap', 'studio'].includes(req.params.view)) return res.sendStatus(404);
      res.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'");
      const html = await ejs.renderFile(path.resolve(__dirname, `../views/runner/year-in-motion/${req.params.view}.ejs`), {
        title: 'Synthetic fixture | Year in Motion', summary, user: { firstName: 'Synthetic Runner' },
        isAuthenticated: true, isRunnerWorkspace: true, activeWorkspace: 'runner', canUseRunnerWorkspace: true, yearInMotionEnabled: true,
        runnerUnreadNotifications: 0, buildNavigation: require('../config/navigation').buildNavigation, currentPath: '/runner/year-in-motion', cspNonce: 'fixture', csrfToken: 'fixture',
        canUseAnalytics: false, cookiePreferences: { hasChoice: true, functional: false, analytics: false }, metricLabels: METRICS, formatMetric, currentYear: 2026, sizes: SIZES,
        buildRecapStory: require('../services/year-in-motion-story.service').buildRecapStory, design: normalizeDesign(), designVersion: 0, exportsEnabled: true
      });
      // Fixture-only initial preview; production uses authenticated POST rendering.
      let result = req.params.view === 'studio' ? html.replace('data-studio-preview alt=', 'src="/evidence/square.png" data-studio-preview alt=').replace('export preview" hidden', 'export preview"') : html;
      if (req.query.audit === '1') result += `<script>window.addEventListener('load',()=>{document.documentElement.style.fontSize=${req.query.zoom === '2' ? "'200%'" : "'100%'"};setTimeout(()=>{const output=document.createElement('output');output.id='fixture-audit';output.textContent=JSON.stringify({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth,heading:document.querySelector('h1')?.textContent});document.body.append(output);},200);});</script>`;
      res.send(result);
    });
    app.listen(34194, '127.0.0.1', () => console.log('Synthetic fixtures: http://127.0.0.1:34194/fixture/dashboard'));
  }
}
verify().catch((error) => { console.error(error); process.exitCode = 1; });
