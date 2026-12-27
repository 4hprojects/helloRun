'use strict';

// Compare local, anonymous core routes against the audited main worktree.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const root = path.resolve(__dirname, '../..');
const baseline = process.argv[2];
if (!baseline || !path.isAbsolute(baseline)) throw new Error('Supply an absolute audited baseline worktree path.');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const children = [];
async function boot(cwd, port) {
  const child = spawn(process.execPath, ['src/server.js'], { cwd, stdio: 'ignore', env: { ...process.env,
    NODE_PATH: path.join(root, 'node_modules'), DOTENV_CONFIG_PATH: path.join(root, '.env.development'), NODE_ENV: 'test',
    PORT: String(port), MONGODB_URI: 'mongodb://127.0.0.1:27018/hellorun_dev?replicaSet=rs0&directConnection=true',
    DATABASE_URL: '', REDIS_URL: '', YEAR_IN_MOTION_ENABLED: 'false', SENTRY_DSN: '', TEST_UPLOAD_STORAGE: 'memory' } });
  children.push(child);
  for (let attempt = 0; attempt < 160; attempt += 1) {
    try { if ((await fetch(`http://127.0.0.1:${port}/healthz`)).ok) return; } catch (_) { /* Booting. */ }
    if (child.exitCode !== null) throw new Error(`Local benchmark server exited: ${child.exitCode}`);
    await pause(250);
  }
  throw new Error('Local benchmark server did not become ready.');
}
const percentile = (values, p) => values.slice().sort((a, b) => a - b)[Math.ceil(values.length * p) - 1];
async function main() {
  await boot(baseline, 34195);
  await boot(root, 34196);
  const results = [];
  for (const route of ['/healthz', '/', '/events']) {
    const times = [[], []];
    for (let sample = 0; sample < 35; sample += 1) {
      for (const index of sample % 2 ? [1, 0] : [0, 1]) {
        const start = performance.now();
        const response = await fetch(`http://127.0.0.1:${34195 + index}${route}`);
        await response.arrayBuffer();
        if (response.status !== 200) throw new Error(`${route} returned ${response.status}`);
        if (sample >= 5) times[index].push(performance.now() - start);
      }
    }
    results.push({ route, samples: 30, baseline: { p50Ms: percentile(times[0], 0.5), p95Ms: percentile(times[0], 0.95) },
      featureDisabled: { p50Ms: percentile(times[1], 0.5), p95Ms: percentile(times[1], 0.95) } });
  }
  const evidence = { node: process.version, baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: baseline, encoding: 'utf8' }).trim(), results,
    scope: 'Alternating local HTTP reads, five warmups, local Mongo, PostgreSQL/Redis disabled, feature off. Shared-host noise; not staging capacity.' };
  fs.writeFileSync(path.join(root, 'docs/plans/year-in-motion/evidence/core-route-benchmarks.json'), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify(evidence, null, 2));
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(async () => {
  await Promise.all(children.map(async (child) => {
    if (child.exitCode !== null) return;
    const exit = new Promise((resolve) => child.once('exit', resolve));
    child.kill('SIGTERM');
    const timeout = setTimeout(() => child.kill('SIGKILL'), 5000);
    await exit;
    clearTimeout(timeout);
  }));
});
