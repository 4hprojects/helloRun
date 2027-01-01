'use strict';

// Leaderboard workload benchmark on throwaway fixtures. It drops its database on every run,
// so it only accepts a loopback MongoDB and a database whose name says it is a benchmark.
//
//   node src/scripts/benchmark-leaderboard.js [--runners=600] [--iterations=30]

const mongoose = require('mongoose');

const URI = process.env.LEADERBOARD_BENCH_MONGODB_URI
  || 'mongodb://127.0.0.1:27018/hellorun_leaderboard_bench?replicaSet=rs0&directConnection=true';

function assertSafeTarget(uri) {
  const parsed = new URL(uri);
  const database = parsed.pathname.replace(/^\//, '');
  if (!['127.0.0.1', 'localhost'].includes(parsed.hostname) || !/_bench$/.test(database)) {
    throw new Error('Refusing to run: the target must be a loopback database ending in _bench.');
  }
}

function readOption(name, fallback) {
  const match = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  const value = match ? Number.parseInt(match.split('=')[1], 10) : NaN;
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

async function seed({ runners, activitiesPerRunner, events }) {
  const Event = require('../models/Event');
  const User = require('../models/User');
  const Registration = require('../models/Registration');
  const Submission = require('../models/Submission');
  const Accumulated = require('../models/AccumulatedActivitySubmission');

  await mongoose.connection.dropDatabase();
  await Promise.all([Event, User, Registration, Submission, Accumulated].map((model) => model.createIndexes()));

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const users = Array.from({ length: runners }, (_, i) => ({
    _id: new mongoose.Types.ObjectId(),
    userId: `bench-${i}`,
    email: `bench-${i}@example.invalid`,
    firstName: 'Runner',
    lastName: `Number${i}`,
    role: 'runner'
  }));
  await User.collection.insertMany(users);

  const seeded = [];
  for (let e = 0; e < events; e += 1) {
    const accumulated = e % 2 === 1;
    const event = {
      _id: new mongoose.Types.ObjectId(),
      slug: `bench-event-${e}`,
      title: `Bench Event ${e}`,
      status: 'published',
      isDeleted: false,
      eventStartAt: new Date(now - 10 * day),
      eventEndAt: new Date(now + 60 * day),
      raceDistances: ['5K'],
      virtualCompletionMode: accumulated ? 'accumulated_distance' : 'single_activity',
      targetDistanceKm: accumulated ? 100 : null,
      leaderboardRecognitionEnabled: true,
      leaderboardSettings: {
        enabled: true,
        visibility: 'public',
        type: accumulated ? 'accumulated_challenge' : 'race_result'
      }
    };
    await Event.collection.insertOne(event);

    const registrations = users.map((user) => ({
      _id: new mongoose.Types.ObjectId(),
      eventId: event._id,
      userId: user._id,
      confirmationCode: `HR-${e}-${user.userId}`,
      raceDistance: '5K',
      participationMode: 'virtual',
      consentToLeaderboard: true,
      paymentStatus: 'paid',
      registeredAt: new Date(now - 20 * day)
    }));
    await Registration.collection.insertMany(registrations);

    const rows = [];
    registrations.forEach((registration, i) => {
      for (let a = 0; a < (accumulated ? activitiesPerRunner : 1); a += 1) {
        rows.push({
          eventId: event._id,
          registrationId: registration._id,
          runnerId: users[i]._id,
          raceDistance: '5K',
          participationMode: 'virtual',
          // Rank order follows the runner number, so rank N is users[N - 1].
          distanceKm: accumulated ? (runners - i) / 10 : 5,
          elapsedMs: 1_200_000 + i * 1000,
          steps: 5000,
          elevationGain: 10,
          status: 'approved',
          isPersonalRecord: false,
          suspiciousFlag: false,
          runDate: new Date(now - (a + 1) * day),
          submittedAt: new Date(now - day + i),
          reviewedAt: new Date(now - day + i),
          updatedAt: new Date(now - day + i)
        });
      }
    });
    const model = accumulated ? Accumulated : Submission;
    for (let offset = 0; offset < rows.length; offset += 5000) {
      await model.collection.insertMany(rows.slice(offset, offset + 5000));
    }
    seeded.push({ slug: event.slug, accumulated });
  }
  return { users, events: seeded };
}

function percentile(values, fraction) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

async function measure(name, iterations, run) {
  let operations = 0;
  mongoose.set('debug', () => { operations += 1; });
  const durations = [];
  let bytes = 0;
  const cpuStart = process.cpuUsage();
  for (let i = 0; i < iterations; i += 1) {
    const started = process.hrtime.bigint();
    const result = await run();
    durations.push(Number(process.hrtime.bigint() - started) / 1e6);
    bytes = Buffer.byteLength(JSON.stringify(result ?? null));
  }
  mongoose.set('debug', false);
  const cpu = process.cpuUsage(cpuStart);
  return {
    name,
    iterations,
    dbOpsPerCall: Number((operations / iterations).toFixed(2)),
    p50Ms: Number(percentile(durations, 0.5).toFixed(1)),
    p95Ms: Number(percentile(durations, 0.95).toFixed(1)),
    p99Ms: Number(percentile(durations, 0.99).toFixed(1)),
    cpuMsPerCall: Number(((cpu.user + cpu.system) / 1000 / iterations).toFixed(1)),
    payloadBytes: bytes
  };
}

async function main() {
  assertSafeTarget(URI);
  const config = {
    runners: readOption('runners', 600),
    activitiesPerRunner: readOption('activities', 5),
    events: readOption('events', 6)
  };
  const iterations = readOption('iterations', 30);
  await mongoose.connect(URI);
  try {
    const { users, events } = await seed(config);
    const service = require('../services/leaderboard.service');
    if (process.env.LEADERBOARD_READ_MODEL_ENABLED) {
      const { buildEventReadModel } = require('../services/leaderboard-build.service');
      for (const event of events) await buildEventReadModel(event.slug);
    }
    const runnerAt = (rank) => String(users[Math.min(rank, users.length) - 1]._id);
    const results = [];
    results.push(await measure('homepage slides', iterations, () => service.getHomepageLeaderboardSlides()));
    results.push(await measure('directory', iterations, () => service.getLeaderboardDiscoveryData({})));
    for (const event of events.slice(0, 2)) {
      const kind = event.accumulated ? 'accumulated' : 'race';
      results.push(await measure(`event ${kind}`, iterations, () => service.getEventLeaderboard(event.slug, {})));
      results.push(await measure(`my standing ${kind}`, iterations, () => service.getMyStanding(event.slug, runnerAt(10))));
    }

    const standings = {};
    for (const rank of [1, 10, 500, 501, config.runners]) {
      const data = await service.getMyStanding(events[0].slug, runnerAt(rank));
      standings[rank] = data?.standing?.rank ?? null;
    }
    console.log(JSON.stringify({
      config,
      rssMb: Math.round(process.memoryUsage().rss / 1048576),
      results,
      standingByExpectedRank: standings
    }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().then(() => process.exit(0)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { assertSafeTarget, seed, percentile };
