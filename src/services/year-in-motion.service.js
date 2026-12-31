'use strict';

const User = require('../models/User');
const { Goal, Design, Settings } = require('../models/YearInMotion');
const { loadSources } = require('./year-in-motion-source.service');
const { aggregateYear } = require('./year-in-motion-aggregate.service');
const { getRedisClient } = require('../config/redis');
const { hash, POLICY_VERSION } = require('../utils/year-in-motion-identity');
const { normalizeTimeZone, BUSINESS_TIME_ZONE } = require('../utils/timezone');
const { buildRecapStory } = require('./year-in-motion-story.service');
const { canUseRunnerWorkspace } = require('../utils/workspace');
const METRICS = Object.freeze({ runs: 'Total runs', walkingDistanceMeters: 'Walking distance', walks: 'Total walks', averageDistanceMeters: 'Average distance', paceSecondsPerKm: 'Average elapsed pace', averageTimeSeconds: 'Average elapsed time', activeDays: 'Running active days', activeMonths: 'Running active months', completedEvents: 'Events completed', badges: 'Badges earned' });
const SIZES = Object.freeze({ square: [1080, 1080], portrait: [1080, 1350], story: [1080, 1920], landscape: [1200, 630] });
const health = { reads: 0, cacheHits: 0, failures: 0, lastComputeMs: null, renders: 0, renderFailures: 0, lastRenderMs: null };
function fail(message, status = 400) { const error = new Error(message); error.status = status; return error; }
async function getSettings() { return await Settings.findOne({ key: 'year-in-motion' }).lean() || { enabled: false, exportEnabled: false, campaignEnabled: false, analyticsEnabled: false, version: 0 }; }
function operatorEnabled() { return process.env.YEAR_IN_MOTION_ENABLED === 'true'; }
function currentYear(timezone, now = new Date()) { return Number(new Intl.DateTimeFormat('en', { timeZone: timezone, year: 'numeric' }).format(now)); }
function validateYear(value, timezone = BUSINESS_TIME_ZONE) {
  if (value !== undefined && value !== '' && !/^\d{4}$/.test(String(value))) throw fail('Choose a supported year.');
  const year = value === undefined || value === '' ? currentYear(timezone) : Number(value);
  if (!/^\d{4}$/.test(String(year)) || !Number.isInteger(year) || year < 2026 || year > currentYear(timezone)) throw fail('Choose a supported year.');
  return year;
}
async function removeOwnedData(owners) {
  const { Job } = require('../models/YearInMotion');
  const { Delivery } = require('../models/YearInMotionAnnouncement');
  await Promise.all([Goal, Design, Job, Delivery].map((Model) => Model.deleteMany({ runnerId: { $in: owners } })));
  const redis = getRedisClient();
  if (redis?.status !== 'ready' || typeof redis.scan !== 'function') return;
  for (const owner of owners) {
    if (!/^[a-f0-9]{24}$/i.test(String(owner))) continue;
    let cursor = '0';
    do {
      const result = await redis.scan(cursor, 'MATCH', `yim:${String(owner)}:*`, 'COUNT', 100);
      cursor = result[0];
      if (result[1].length) await redis.del(...result[1]);
    } while (cursor !== '0');
  }
}
async function runner(owner) {
  const user = await User.findById(owner).select('_id role email emailVerified accountStatus timezone displayName firstName isSmokeTest testRunId createdByTest').lean();
  if (!user || !canUseRunnerWorkspace(user) || ['restricted', 'suspended', 'closed'].includes(user.accountStatus)) throw fail('Runner access is not available.', 403);
  return user;
}
async function getSummary(owner, requestedYear, dependencies = {}) {
  const started = Date.now();
  health.reads += 1;
  try {
    const user = await (dependencies.runner || runner)(owner);
    const timezone = normalizeTimeZone(user.timezone) || BUSINESS_TIME_ZONE;
    const year = validateYear(requestedYear, timezone);
    const sources = await (dependencies.loadSources || loadSources)(owner, timezone);
    if (user.isSmokeTest || user.testRunId || user.createdByTest || /@example\.com$/i.test(user.email || '')) {
      sources.contextByRegistration = Object.fromEntries(sources.registrations.map((row) => [String(row._id), { fixture: true }]));
      sources.completions = [];
      sources.awards = null;
    }
    const revision = hash([sources.rows, sources.registrations, sources.awards, timezone, POLICY_VERSION]);
    const key = `yim:${String(owner)}:${year}:${timezone}:${POLICY_VERSION}:${revision}`;
    const redis = dependencies.redis === undefined ? getRedisClient() : dependencies.redis;
    let summary;
    if (redis?.status === 'ready') {
      try { const raw = await redis.get(key); if (raw) { summary = JSON.parse(raw); health.cacheHits += 1; } } catch (_) { /* bounded authoritative read remains available */ }
    }
    if (!summary) {
      summary = aggregateYear({ owner, year, timezone, ...sources });
      summary.revision = hash([summary.revision, revision]);
      summary.sourceRevision = revision;
      if (redis?.status === 'ready') await redis.set(key, JSON.stringify(summary), 'EX', 900).catch(() => {});
    }
    const goal = await Goal.findOne({ runnerId: owner, year }).lean();
    health.lastComputeMs = Date.now() - started;
    const result = { ...summary, asOf: new Date().toISOString(), period: year === currentYear(timezone) ? 'Year to date' : 'Full calendar year',
      goal: { targetMeters: goal?.targetMeters ?? null, version: goal?.version || 0 },
      allowedActions: { ...summary.allowedActions }, user };
    result.recap = buildRecapStory(result);
    return result;
  } catch (error) { health.failures += 1; throw error; }
}
function publicSummary(summary) {
  const { user, ...data } = summary;
  return data;
}
function normalizeDesign(input = {}) {
  if (!['track', 'clean'].includes(input.template || 'track')) throw fail('Choose a supported template.');
  if (!['cream', 'navy'].includes(input.theme || 'cream')) throw fail('Choose a supported theme.');
  if (!SIZES[input.size || 'square']) throw fail('Choose a supported image size.');
  const alias = String(input.alias || '').normalize('NFC').trim();
  if (alias.length > 60 || /[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(alias)) throw fail('Use a plain-text name of at most 60 characters.');
  const metrics = input.metrics === undefined ? ['runs', 'walkingDistanceMeters', 'walks', 'activeDays', 'completedEvents', 'badges'] : input.metrics;
  if (!Array.isArray(metrics) || metrics.length > 6 || new Set(metrics).size !== metrics.length || metrics.some((key) => !Object.hasOwn(METRICS, key))) throw fail('Choose up to six supported metrics.');
  return { template: input.template || 'track', theme: input.theme || 'cream', size: input.size || 'square', alias, showName: input.showName === true, metrics };
}
async function saveVersioned(Model, owner, year, version, values) {
  if (!Number.isInteger(version) || version < 0) throw fail('A current settings version is required.');
  let result;
  try {
    if (version === 0) result = await Model.create({ runnerId: owner, year, version: 1, ...values });
    else result = await Model.findOneAndUpdate({ runnerId: owner, year, version }, { $set: values, $inc: { version: 1 } }, { new: true, runValidators: true });
  } catch (error) { if (error.code !== 11000) throw error; }
  if (!result) throw fail('Settings changed in another tab. Reload before saving.', 409);
  return result;
}
function validateGoal(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0.1 || value > 100000 || Math.abs(value * 1000 - Math.round(value * 1000)) > 1e-6) throw fail('Choose 0.1–100,000 km with up to three decimal places.');
  return Math.round(value * 1000);
}
module.exports = { buildRecapStory, getSettings, operatorEnabled, getSummary, publicSummary, runner, currentYear, validateYear, normalizeDesign, saveVersioned, validateGoal, removeOwnedData, fail, METRICS, SIZES, health, Goal, Design, Settings };
