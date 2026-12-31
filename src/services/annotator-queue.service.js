'use strict';

// What an annotator may see: entries on published events, with only the values and proof
// needed to check them. No contact, address, payment or emergency details.

const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Submission = require('../models/Submission');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');

const PAGE_SIZE = 25;
const OPEN_STATUSES = ['submitted', 'approved'];
// Drafts and archived events are left out; closed events still have entries to check.
const EVENT_STATUSES = ['published', 'closed'];
const FIELDS = '_id eventId registrationId runnerId status distanceKm elapsedMs runDate submittedAt suspiciousFlag proof.url proof.mimeType proof.key ocrData serverOcr';
const MISMATCH_KEYS = ['distanceMismatch', 'timeMismatch', 'dateMismatch'];

/** Guest entries and the annotator's own entries are never listed or opened. */
function visibleEntryFilter(annotatorId) {
  return {
    status: { $in: OPEN_STATUSES },
    source: { $ne: 'strava' },
    runnerId: { $ne: null, $nin: [new mongoose.Types.ObjectId(String(annotatorId))] }
  };
}

function flaggedFilter() {
  return { $or: [{ suspiciousFlag: true }, ...MISMATCH_KEYS.map((key) => ({ [`ocrData.${key}`]: true }))] };
}

function runnerName(registration) {
  const participant = registration?.participant || {};
  return [participant.firstName, participant.lastName].filter(Boolean).join(' ').trim() || 'Runner';
}

function toRow(entry, kind, eventTitle, registration) {
  return {
    id: String(entry._id),
    kind,
    eventTitle,
    runnerName: runnerName(registration),
    status: entry.status,
    distanceKm: entry.distanceKm,
    elapsedMs: entry.elapsedMs,
    runDate: entry.runDate,
    submittedAt: entry.submittedAt,
    flagged: Boolean(entry.suspiciousFlag || MISMATCH_KEYS.some((key) => entry.ocrData?.[key]))
  };
}

/** Events this annotator may open: all of them for a platform annotator. */
function eventFilter(scope) {
  return {
    status: { $in: EVENT_STATUSES },
    isDeleted: { $ne: true },
    ...(scope?.platform ? {} : { _id: { $in: scope?.eventIds || [] } })
  };
}

async function listAnnotatorEntries({ annotatorId, scope, eventId = '', flagged = false, page = 1 }) {
  const events = await Event.find(eventFilter(scope))
    .select('title').sort({ title: 1 }).lean();
  const titles = new Map(events.map((event) => [String(event._id), event.title]));
  const selected = titles.has(String(eventId)) ? String(eventId) : '';
  const filter = {
    ...visibleEntryFilter(annotatorId),
    eventId: { $in: selected ? [new mongoose.Types.ObjectId(selected)] : events.map((event) => event._id) },
    ...(flagged ? flaggedFilter() : {})
  };
  const safePage = Math.max(1, Math.min(200, Number.parseInt(page, 10) || 1));
  const limit = safePage * PAGE_SIZE + 1;
  const [standard, accumulated] = await Promise.all([Submission, AccumulatedActivitySubmission].map((Model) => (
    Model.find(filter).select(FIELDS).sort({ submittedAt: -1, _id: -1 }).limit(limit).lean()
  )));
  const merged = [
    ...standard.map((entry) => ({ entry, kind: 'standard' })),
    ...accumulated.map((entry) => ({ entry, kind: 'accumulated' }))
  ].sort((a, b) => new Date(b.entry.submittedAt) - new Date(a.entry.submittedAt));
  const slice = merged.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const registrations = await Registration.find({ _id: { $in: slice.map(({ entry }) => entry.registrationId) } })
    .select('participant.firstName participant.lastName').lean();
  const byId = new Map(registrations.map((item) => [String(item._id), item]));

  return {
    items: slice.map(({ entry, kind }) => toRow(entry, kind, titles.get(String(entry.eventId)), byId.get(String(entry.registrationId)))),
    events: events.map((event) => ({ id: String(event._id), title: event.title })),
    filters: { eventId: selected, flagged: Boolean(flagged) },
    page: safePage,
    hasNext: merged.length > safePage * PAGE_SIZE
  };
}

/** The entry with its proof, or null when this annotator may not see it. */
async function getAnnotatorEntry({ annotatorId, scope, submissionId }) {
  if (!mongoose.Types.ObjectId.isValid(String(submissionId || ''))) return null;
  const filter = { _id: submissionId, ...visibleEntryFilter(annotatorId) };
  let entry = await Submission.findOne(filter).select(FIELDS).lean();
  let kind = 'standard';
  if (!entry) {
    entry = await AccumulatedActivitySubmission.findOne(filter).select(FIELDS).lean();
    kind = 'accumulated';
  }
  if (!entry) return null;
  const event = await Event.findOne({ $and: [{ _id: entry.eventId }, eventFilter(scope)] }).select('title').lean();
  if (!event) return null;
  const registration = await Registration.findById(entry.registrationId)
    .select('participant.firstName participant.lastName').lean();
  return { entry, row: toRow(entry, kind, event.title, registration) };
}

module.exports = { listAnnotatorEntries, getAnnotatorEntry, visibleEntryFilter, EVENT_STATUSES };
