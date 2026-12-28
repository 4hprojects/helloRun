'use strict';

// Replaces the earlier default privacy and fee clauses in existing event waivers with the
// current ones. Dry run unless --apply is given. Custom clauses are reported and left alone. Registrations
// are never touched, so runners keep the waiver version they signed.

require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

const mongoose = require('mongoose');
const Event = require('../models/Event');
const {
  FEES_CLAUSE, LEGACY_FEES_CLAUSE, LEGACY_PRIVACY_DATA_USE_CLAUSE, PRIVACY_DATA_USE_CLAUSE
} = require('../utils/waiver');

const CLAUSES = [
  { name: 'privacy', legacy: LEGACY_PRIVACY_DATA_USE_CLAUSE, current: PRIVACY_DATA_USE_CLAUSE },
  { name: 'fees', legacy: LEGACY_FEES_CLAUSE, current: FEES_CLAUSE }
];

const EVENT_FILTER = {
  isDeleted: { $ne: true },
  isPersonalRecord: { $ne: true },
  status: { $in: ['draft', 'pending_review', 'published'] }
};

function clausePattern(clause) {
  const words = clause.replace(/>/g, '> ').replace(/</g, ' <').trim().split(/\s+/);
  return new RegExp(words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), 'g');
}

// `custom` names the clauses this script could not recognize, which need a manual check.
function planWaiverUpdate(template) {
  let waiverTemplate = String(template || '');
  const updated = [];
  const custom = [];
  for (const { name, legacy, current } of CLAUSES) {
    if (clausePattern(current).test(waiverTemplate)) continue;
    if ((waiverTemplate.match(clausePattern(legacy)) || []).length !== 1) {
      custom.push(name);
      continue;
    }
    waiverTemplate = waiverTemplate.replace(clausePattern(legacy), () => current);
    updated.push(name);
  }
  return { updated, custom, waiverTemplate };
}

function hasEnded(event, now = new Date()) {
  const ends = [event.eventEndAt, event.virtualWindow?.endAt]
    .map((value) => (value ? new Date(value).getTime() : NaN))
    .filter(Number.isFinite);
  return ends.length > 0 && Math.max(...ends) < now.getTime();
}

async function updateEventWaivers({ apply = false, EventModel = Event, now = new Date() } = {}) {
  const events = await EventModel.find(EVENT_FILTER)
    .select('slug title status eventEndAt virtualWindow waiverTemplate waiverVersion')
    .lean();
  const result = { apply, ended: 0, current: [], custom: {}, update: {}, modified: 0, conflicts: [] };

  for (const event of events) {
    if (hasEnded(event, now)) {
      result.ended += 1;
      continue;
    }
    const plan = planWaiverUpdate(event.waiverTemplate);
    const label = event.slug || String(event._id);
    if (plan.custom.length) result.custom[label] = plan.custom;
    if (plan.updated.length) result.update[label] = plan.updated;
    else if (!plan.custom.length) result.current.push(label);
    if (!apply || !plan.updated.length) continue;

    // Matching on the template that was read keeps a concurrent organizer edit intact.
    const written = await EventModel.updateOne(
      { _id: event._id, waiverTemplate: event.waiverTemplate },
      { $set: { waiverTemplate: plan.waiverTemplate, waiverVersion: Number(event.waiverVersion || 1) + 1 } },
      { runValidators: true }
    );
    if (written.modifiedCount) result.modified += 1;
    else result.conflicts.push(label);
  }
  return result;
}

async function main() {
  const apply = process.argv.includes('--apply');
  if (apply && process.argv.includes('--dry-run')) throw new Error('Choose either --dry-run or --apply, not both.');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 120000,
    autoIndex: false,
    autoCreate: false
  });
  console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name} (${apply ? 'APPLY' : 'dry run'})`);
  console.log(JSON.stringify(await updateEventWaivers({ apply }), null, 2));
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error?.stack || error);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { EVENT_FILTER, hasEnded, planWaiverUpdate, updateEventWaivers };
