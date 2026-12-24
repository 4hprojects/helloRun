require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes the 2027k tagline, description, guide, and FAQ from src/content/events.
 *
 *   node src/scripts/update-2027k-copy.js                                  # dry run
 *   node src/scripts/update-2027k-copy.js --apply --expected <fingerprint>
 *   node src/scripts/update-2027k-copy.js --restore <backup.json>          # dry run
 *   node src/scripts/update-2027k-copy.js --restore <backup.json> --apply --expected <fingerprint>
 *
 * The dry run prints the live text and its fingerprint. --apply stops if the live text no
 * longer has that fingerprint, so an edit made in the event builder is never lost, and it
 * writes a backup of the replaced text to tmp/ first.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const { closePostgresClient } = require('../db/postgres');
const { syncEventShadow } = require('../services/event-shadow.service');
const content = require('../content/events/2027k-hellorun-challenge');

const ROOT = path.resolve(__dirname, '../..');
const NEW_COPY = Object.freeze({
  tagline: content.TAGLINE,
  description: content.EVENT_DESCRIPTION,
  eventDetailsMarkdown: content.EVENT_DETAILS_MARKDOWN,
  faqItems: content.FAQ_ITEMS.map(({ question, answer }) => ({ question, answer }))
});

function readCopy(event) {
  return {
    tagline: event.tagline || '',
    description: event.description || '',
    eventDetailsMarkdown: event.eventDetailsMarkdown || '',
    faqItems: (event.faqItems || []).map(({ question, answer }) => ({ question, answer }))
  };
}

const getFingerprint = (copy) => crypto.createHash('sha256').update(JSON.stringify(copy)).digest('hex').slice(0, 16);

/** @returns {{current: Object, fingerprint: string, changes: Object}} */
function planUpdate(event, next = NEW_COPY) {
  const current = readCopy(event);
  const changes = Object.fromEntries(Object.entries(next)
    .filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(current[field])));
  return { current, fingerprint: getFingerprint(current), changes };
}

function assertExpected(fingerprint, expected) {
  if (expected !== fingerprint) {
    throw new Error(`The live text does not match --expected. Review a new dry run. Current fingerprint: ${fingerprint}`);
  }
}

async function main(argv = process.argv) {
  const readArg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] || '' : '');
  const isApply = argv.includes('--apply');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  const next = argv.includes('--restore')
    ? readCopy(JSON.parse(fs.readFileSync(path.resolve(readArg('--restore')), 'utf8')).before)
    : NEW_COPY;

  await mongoose.connect(process.env.MONGODB_URI);
  const event = await Event.findOne({ slug: content.SLUG, isDeleted: { $ne: true } });
  if (!event) throw new Error(`Event ${content.SLUG} was not found.`);
  const { current, fingerprint, changes } = planUpdate(event, next);
  console.log(JSON.stringify({
    mode: isApply ? 'apply' : 'dry-run', database: mongoose.connection.host, slug: content.SLUG, fingerprint, current, changes
  }, null, 2));
  if (!Object.keys(changes).length) return console.log('Nothing to change.');
  event.set(changes);
  await event.validate();
  if (!isApply) return console.log('Dry run. Nothing was written.');
  assertExpected(fingerprint, readArg('--expected'));

  const backupFile = path.join(ROOT, 'tmp', `2027k-copy-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(backupFile), { recursive: true });
  fs.writeFileSync(backupFile, JSON.stringify({ slug: content.SLUG, before: current }, null, 2));
  console.log(`Backup: ${backupFile}`);

  await event.save();
  await syncEventShadow(event);
  // Event.save() also starts its own background shadow sync. Let it finish before closing.
  await new Promise((resolve) => { setTimeout(resolve, 3000); });
  return console.log(`Updated: ${Object.keys(changes).join(', ')}`);
}

if (require.main === module) {
  main()
    .catch((error) => { console.error(error.message); process.exitCode = 1; })
    .finally(async () => {
      await closePostgresClient().catch(() => {});
      await mongoose.disconnect();
    });
}

module.exports = { NEW_COPY, planUpdate, assertExpected };
