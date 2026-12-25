'use strict';

/**
 * Reads one runner-exported activity file (.FIT or .TCX) into a small summary.
 *
 * The file is parsed in memory and then dropped. Only the summary returned here may be
 * stored: never keep, log or return the raw file, GPS points or heart-rate samples.
 *
 * A file can be edited before upload, so its values help a reviewer but prove nothing on
 * their own. Entries with a file are never approved automatically.
 */

const crypto = require('crypto');
const { XMLParser } = require('fast-xml-parser');
const { getZonedParts, normalizeTimeZone, BUSINESS_TIME_ZONE } = require('../utils/timezone');

const MAX_FIT_MESSAGES = 200_000;
const MAX_TCX_TRACKPOINTS = 200_000;
const MIN_DISTANCE_KM = 0.1;
const MAX_DISTANCE_KM = 500;
const MAX_DURATION_MS = 99 * 60 * 60 * 1000;
// Faster than any human average over 100 m or more; catches rides and corrupt files.
const MAX_SPEED_METRES_PER_SECOND = 10;
const EARLIEST_START = Date.UTC(2000, 0, 1);
const CLOCK_SKEW_MS = 10 * 60 * 1000;

const FIT_RUN_TYPES = {
  running: 'run',
  walking: 'walk',
  hiking: 'hike',
  // The runner picks the type when the device did not record one.
  generic: ''
};
const TCX_RUN_TYPES = { running: 'run', other: '' };

const MANUFACTURER_LABELS = {
  coros: 'COROS',
  garmin: 'Garmin',
  suunto: 'Suunto',
  polarElectro: 'Polar',
  strava: 'Strava',
  zepp: 'Zepp',
  huami: 'Amazfit',
  wahooFitness: 'Wahoo'
};

const MESSAGES = {
  unsupported_file: 'Upload a .FIT or .TCX activity file.',
  unreadable_file: 'We could not read this activity file. Export it again from your app, or upload a screenshot instead.',
  multiple_activities: 'This file has more than one activity. Export a single run and try again.',
  unsupported_sport: 'This file is not a run, walk or hike.',
  missing_values: 'This file does not include a start time, distance and duration. Upload a screenshot instead.',
  implausible_values: 'The distance, duration or date in this file does not look right. Upload a screenshot instead.'
};

class ActivityFileError extends Error {
  constructor(code) {
    super(MESSAGES[code]);
    this.name = 'ActivityFileError';
    this.code = code;
  }
}

function toArray(value) {
  if (value === undefined || value === null || value === '') return [];
  return Array.isArray(value) ? value : [value];
}

function toNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function toDate(value) {
  if (value === undefined || value === null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function cleanLabel(value) {
  return String(value || '')
    .replace(/[^\p{L}\p{N} .+()-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function detectFormat(buffer) {
  if (buffer.length >= 14 && buffer.toString('latin1', 8, 12) === '.FIT') return 'fit';
  const head = buffer.toString('utf8', 0, 2048).replace(/^\uFEFF/, '').trimStart();
  if (head.startsWith('<') && /<(?:\w+:)?TrainingCenterDatabase[\s>]/.test(head)) return 'tcx';
  return '';
}

async function parseFit(buffer) {
  // The SDK is an ES module, so CommonJS has to load it dynamically.
  const { Decoder, Stream } = await import('@garmin/fitsdk');
  const decoder = new Decoder(Stream.fromBuffer(buffer));
  if (!decoder.checkIntegrity()) throw new ActivityFileError('unreadable_file');

  let messageCount = 0;
  const { messages, errors } = decoder.read({
    mergeHeartRates: false,
    // The decoder turns a throw into an entry in `errors` and stops reading.
    mesgListener: () => {
      messageCount += 1;
      if (messageCount > MAX_FIT_MESSAGES) throw new Error('Too many FIT messages.');
    }
  });
  if (errors.length) throw new ActivityFileError('unreadable_file');

  const fileId = toArray(messages.fileIdMesgs)[0] || {};
  if (fileId.type !== 'activity') throw new ActivityFileError('unreadable_file');
  const sessions = toArray(messages.sessionMesgs);
  if (!sessions.length) throw new ActivityFileError('missing_values');
  if (sessions.length > 1) throw new ActivityFileError('multiple_activities');

  const session = sessions[0];
  const sport = String(session.sport ?? 'generic');
  if (!Object.hasOwn(FIT_RUN_TYPES, sport)) throw new ActivityFileError('unsupported_sport');
  let runType = FIT_RUN_TYPES[sport];
  if (sport === 'running' && session.subSport === 'trail') runType = 'trail_run';
  if (sport === 'running' && ['treadmill', 'indoorRunning'].includes(session.subSport)) runType = 'treadmill';

  const activeSeconds = toNumber(session.totalTimerTime);
  const elapsedSeconds = toNumber(session.totalElapsedTime);
  const manufacturer = MANUFACTURER_LABELS[fileId.manufacturer] || '';
  return {
    startedAt: toDate(session.startTime),
    distanceMetres: toNumber(session.totalDistance),
    elapsedSeconds: elapsedSeconds ?? activeSeconds,
    activeSeconds: activeSeconds ?? elapsedSeconds,
    elevationGain: toNumber(session.totalAscent),
    // FIT stores running cycles, not steps, so there is no step count to trust here.
    steps: null,
    runType,
    device: cleanLabel([manufacturer, fileId.productName].filter(Boolean).join(' '))
  };
}

function parseTcx(buffer) {
  const text = buffer.toString('utf8');
  if (/<!(?:DOCTYPE|ENTITY)/i.test(text)) throw new ActivityFileError('unreadable_file');

  let root;
  try {
    root = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@',
      removeNSPrefix: true,
      processEntities: false,
      parseTagValue: false,
      parseAttributeValue: false
    }).parse(text, true)?.TrainingCenterDatabase;
  } catch (_error) {
    throw new ActivityFileError('unreadable_file');
  }

  const list = root?.Activities || {};
  const activities = toArray(list.Activity);
  if (activities.length + toArray(list.MultiSportSession).length > 1) {
    throw new ActivityFileError('multiple_activities');
  }
  const activity = activities[0];
  if (!activity) throw new ActivityFileError('missing_values');
  const sport = String(activity['@Sport'] || 'Other').toLowerCase();
  if (!Object.hasOwn(TCX_RUN_TYPES, sport)) throw new ActivityFileError('unsupported_sport');

  const laps = toArray(activity.Lap);
  const lapDistances = laps.map((lap) => toNumber(lap?.DistanceMeters));
  const lapSeconds = laps.map((lap) => toNumber(lap?.TotalTimeSeconds));
  // Steps count only when every lap states them; a partial total would mislead.
  const lapSteps = laps.map((lap) => toArray(lap?.Extensions?.LX)
    .map((extension) => toNumber(extension?.Steps))
    .find((value) => value !== null) ?? null);
  const sum = (values) => (values.length && values.every((value) => value !== null)
    ? values.reduce((total, value) => total + value, 0)
    : null);

  const startedAt = toDate(laps[0]?.['@StartTime']) || toDate(activity.Id);
  const trackpoints = laps.flatMap((lap) => toArray(lap?.Track)).flatMap((track) => toArray(track?.Trackpoint));
  if (trackpoints.length > MAX_TCX_TRACKPOINTS) throw new ActivityFileError('unreadable_file');
  const endedAt = toDate(trackpoints[trackpoints.length - 1]?.Time);
  const activeSeconds = sum(lapSeconds);
  const spanSeconds = startedAt && endedAt ? (endedAt - startedAt) / 1000 : 0;

  return {
    startedAt,
    distanceMetres: sum(lapDistances),
    elapsedSeconds: activeSeconds === null ? null : Math.max(activeSeconds, spanSeconds),
    activeSeconds,
    // TCX has altitude samples but no total; summing raw samples overstates the climb.
    elevationGain: null,
    steps: sum(lapSteps),
    runType: TCX_RUN_TYPES[sport],
    device: cleanLabel(activity.Creator?.Name)
  };
}

function buildSummary(parsed, { format, hash, timeZone, now }) {
  const { startedAt, distanceMetres, elapsedSeconds, activeSeconds } = parsed;
  if (!startedAt || !(distanceMetres > 0) || !(elapsedSeconds > 0) || !(activeSeconds > 0)) {
    throw new ActivityFileError('missing_values');
  }
  const distanceKm = Math.round(distanceMetres / 10) / 100;
  const elapsedMs = Math.round(elapsedSeconds) * 1000;
  const activeMs = Math.round(activeSeconds) * 1000;
  if (
    distanceKm < MIN_DISTANCE_KM
    || distanceKm > MAX_DISTANCE_KM
    || activeMs <= 0
    || elapsedMs > MAX_DURATION_MS
    || distanceMetres / activeSeconds > MAX_SPEED_METRES_PER_SECOND
    || startedAt.getTime() < EARLIEST_START
    || startedAt.getTime() > now.getTime() + CLOCK_SKEW_MS
  ) {
    throw new ActivityFileError('implausible_values');
  }

  const elevationGain = parsed.elevationGain !== null && parsed.elevationGain >= 0 && parsed.elevationGain <= 20000
    ? Math.round(parsed.elevationGain)
    : null;
  const steps = parsed.steps !== null && parsed.steps > 0 && parsed.steps <= 200000
    ? Math.round(parsed.steps)
    : null;
  const { year, month, day } = getZonedParts(startedAt, normalizeTimeZone(timeZone) || BUSINESS_TIME_ZONE);
  const pad = (value) => String(value).padStart(2, '0');

  return {
    format,
    hash,
    startedAt,
    runDate: `${year}-${pad(month)}-${pad(day)}`,
    distanceKm,
    elapsedMs,
    activeMs,
    elevationGain,
    steps,
    runType: parsed.runType,
    device: parsed.device
  };
}

/**
 * @param {Buffer} buffer
 * @param {{ timeZone?: string, now?: Date }} [options] runner time zone, used for the run date
 * @throws {ActivityFileError} with a message that is safe to show the runner
 */
async function parseActivityFile(buffer, { timeZone = '', now = new Date() } = {}) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new ActivityFileError('unsupported_file');
  const format = detectFormat(buffer);
  if (!format) throw new ActivityFileError('unsupported_file');
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  let parsed;
  try {
    parsed = format === 'fit' ? await parseFit(buffer) : parseTcx(buffer);
  } catch (error) {
    if (error instanceof ActivityFileError) throw error;
    // A library error can quote file contents, so it is replaced rather than passed on.
    throw new ActivityFileError('unreadable_file');
  }
  return buildSummary(parsed, { format, hash, timeZone, now });
}

module.exports = { parseActivityFile, ActivityFileError };
