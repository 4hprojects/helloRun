'use strict';

// HTTP load test of the leaderboard pages against a local server on throwaway fixtures.
// It starts its own server twice, with the leaderboard flags off and on, and only accepts a
// loopback database ending in _bench.
//
//   node src/scripts/load-leaderboard.js [--runners=670] [--activities=5] [--seconds=10]

const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { assertSafeTarget, seed, percentile } = require('./benchmark-leaderboard');

const URI = process.env.LEADERBOARD_BENCH_MONGODB_URI
  || 'mongodb://127.0.0.1:27018/hellorun_load_bench?replicaSet=rs0&directConnection=true';
const PORT = 3190;
const BASE = `http://127.0.0.1:${PORT}`;
const VIEWERS = [10, 50, 100, 500, 1000];
const FLAGS = [
  'LEADERBOARD_SHARED_CACHE_ENABLED', 'LEADERBOARD_READ_MODEL_ENABLED', 'LEADERBOARD_HOMEPAGE_TOP10_ENABLED',
  'LEADERBOARD_DIRECTORY_SUMMARY_ENABLED', 'LEADERBOARD_DETAIL_SNAPSHOT_ENABLED', 'LEADERBOARD_LIVE_REFRESH_ENABLED'
];

const option = (name, fallback) => Number.parseInt(process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1], 10) || fallback;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const flagEnv = (value) => Object.fromEntries(FLAGS.map((flag) => [flag, value]));

async function startServer(flags) {
  const server = spawn(process.execPath, ['src/server.js'], {
    cwd: path.resolve(__dirname, '../..'),
    // Never let the server fall back to .env, which can point at production.
    env: { ...process.env, DOTENV_CONFIG_PATH: '.env.development', PORT: String(PORT), MONGODB_URI: URI, DATABASE_URL: '', REDIS_URL: '', NODE_ENV: 'development', CSRF_PROTECTION: '0', ...flagEnv(flags) },
    stdio: 'ignore'
  });
  for (let i = 0; i < 120; i += 1) {
    await sleep(500);
    try {
      if ((await fetch(`${BASE}/healthz`)).ok) return server;
    } catch { /* booting */ }
  }
  server.kill();
  throw new Error('Server did not start.');
}

async function stopServer(server) {
  const closed = new Promise((resolve) => server.once('exit', resolve));
  server.kill('SIGTERM');
  await closed;
}

function processSample(pid) {
  const fields = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ');
  const ticks = Number(execFileSync('getconf', ['CLK_TCK']).toString().trim());
  const rss = Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))[1]);
  return { cpuSeconds: (Number(fields[11]) + Number(fields[12])) / ticks, rssMb: Math.round(rss / 1024) };
}

const databaseReads = async () => {
  const { opcounters } = await mongoose.connection.db.admin().serverStatus();
  return opcounters.query + opcounters.command + opcounters.getmore;
};

// `viewers` clients requesting in a closed loop, cycling through the pages.
async function load(server, viewers, seconds, paths) {
  const durations = [];
  let errors = 0;
  let bytes = 0;
  const before = processSample(server.pid);
  const readsBefore = await databaseReads();
  const started = Date.now();
  const until = started + seconds * 1000;
  await Promise.all(Array.from({ length: viewers }, async (_, viewer) => {
    for (let n = viewer; Date.now() < until; n += 1) {
      const at = process.hrtime.bigint();
      try {
        const response = await fetch(`${BASE}${paths[n % paths.length]}`, { signal: AbortSignal.timeout(60_000) });
        bytes += (await response.arrayBuffer()).byteLength;
        if (!response.ok) errors += 1;
      } catch {
        errors += 1;
      }
      durations.push(Number(process.hrtime.bigint() - at) / 1e6);
    }
  }));
  const elapsed = (Date.now() - started) / 1000;
  const after = processSample(server.pid);
  return {
    viewers,
    requests: durations.length,
    errors,
    rps: Math.round(durations.length / elapsed),
    p50Ms: Math.round(percentile(durations, 0.5)),
    p95Ms: Math.round(percentile(durations, 0.95)),
    p99Ms: Math.round(percentile(durations, 0.99)),
    dbReadsPerRequest: Number(((await databaseReads() - readsBefore) / durations.length).toFixed(2)),
    cpuCores: Number(((after.cpuSeconds - before.cpuSeconds) / elapsed).toFixed(2)),
    rssMb: after.rssMb,
    avgPayloadBytes: Math.round(bytes / durations.length)
  };
}

// Approve-to-visible on the server side: change the leader, then watch the public response.
async function measureFreshness(users) {
  const Submission = require('../models/Submission');
  const version = async () => (await (await fetch(`${BASE}/events/bench-event-0/leaderboard/data`)).json())
    .leaderboard.entries[0].userId;
  const first = await version();
  const started = Date.now();
  process.env.LEADERBOARD_READ_MODEL_ENABLED = 'true';
  await Submission.updateOne({ runnerId: users[5]._id }, { $set: { elapsedMs: 1000 } });
  while (await version() === first) {
    if (Date.now() - started > 90_000) throw new Error('The change never became visible.');
    await sleep(500);
  }
  return Number(((Date.now() - started) / 1000).toFixed(1));
}

async function measurePersonal(users, slugs) {
  const login = await fetch(`${BASE}/login`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email: users[11].email, password: 'Pass1234' })
  });
  const cookie = login.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  const durations = [];
  let ranked = 0;
  for (let i = 0; i < 100; i += 1) {
    const at = process.hrtime.bigint();
    const body = await (await fetch(`${BASE}/api/leaderboard/my-standings?events=${slugs}`, { headers: { cookie } })).json();
    durations.push(Number(process.hrtime.bigint() - at) / 1e6);
    ranked = body.standings.filter((item) => item.state === 'ranked').length;
  }
  return { events: slugs.split(',').length, ranked, p50Ms: Math.round(percentile(durations, 0.5)), p95Ms: Math.round(percentile(durations, 0.95)) };
}

async function main() {
  assertSafeTarget(URI);
  const config = { runners: option('runners', 670), activitiesPerRunner: option('activities', 5), events: 6 };
  const seconds = option('seconds', 10);
  await mongoose.connect(URI);
  const { users, events } = await seed(config);
  await require('../models/User').collection.updateOne({ _id: users[11]._id }, { $set: { passwordHash: await bcrypt.hash('Pass1234', 10), emailVerified: true } });
  const paths = ['/', '/leaderboard', '/events/bench-event-0/leaderboard/data', '/events/bench-event-1/leaderboard/data'];
  const report = { config, accumulatedActivities: 3 * config.runners * config.activitiesPerRunner, secondsPerLevel: seconds };

  for (const [name, value] of [['flagsOff', ''], ['flagsOn', 'true']]) {
    if (value) {
      process.env.LEADERBOARD_READ_MODEL_ENABLED = 'true';
      const { buildEventReadModel } = require('../services/leaderboard-build.service');
      const started = Date.now();
      for (const event of events) await buildEventReadModel(event.slug);
      report.backfillSeconds = Number(((Date.now() - started) / 1000).toFixed(1));
    }
    const server = await startServer(value);
    try {
      // The first reconciliation confirms the publications before they are served.
      await sleep(value ? 15_000 : 2000);
      for (const url of paths) await (await fetch(`${BASE}${url}`)).arrayBuffer();
      report[name] = [];
      for (const viewers of VIEWERS) {
        report[name].push(await load(server, viewers, seconds, paths));
        console.error(name, JSON.stringify(report[name].at(-1)));
      }
      if (value) {
        report.personal = await measurePersonal(users, events.map((event) => event.slug).join(','));
        report.approvalToVisibleServerSeconds = await measureFreshness(users);
      }
    } finally {
      await stopServer(server);
    }
  }
  console.log(JSON.stringify(report, null, 2));
  await mongoose.disconnect();
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
