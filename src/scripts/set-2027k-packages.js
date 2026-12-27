require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Loads the 2027k registration packages and shirt size chart. The event editor cannot set shirt sizes or
 * shipping rules. This never starts merch sales: the owner does that in Payment Proof Review.
 *
 *   node src/scripts/set-2027k-packages.js                                  # dry run
 *   node src/scripts/set-2027k-packages.js --apply --expected <fingerprint>
 *   node src/scripts/set-2027k-packages.js --with-entry-fee                 # PHP 250 from February 1, 2027
 *   node src/scripts/set-2027k-packages.js --restore <backup.json> [--apply --expected <fingerprint>]
 *
 * --apply needs the fingerprint from the dry run, so a change made in between is never lost.
 * It writes a backup of the replaced settings to tmp/ first.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const { closePostgresClient } = require('../db/postgres');
const { syncEventShadow } = require('../services/event-shadow.service');
const { SLUG, MERCHANDISE_PHOTOS, build2027kPackages } = require('../content/events/2027k-hellorun-challenge');
const { SHIRT_SIZE_CHART } = require('../content/shirt-sizes');

const ROOT = path.resolve(__dirname, '../..');

/** The same shape as a saved event, without Mongoose ids, so equal settings compare equal. */
function readSettings(source) {
  const event = new Event({
    feeMode: source.feeMode,
    pricingMode: source.pricingMode,
    registrationPackages: source.registrationPackages,
    shirtSizeChart: source.shirtSizeChart || []
  }).toObject();
  const withoutId = ({ _id, ...rest }) => rest;
  return JSON.parse(JSON.stringify({
    feeMode: event.feeMode,
    pricingMode: event.pricingMode,
    registrationPackages: event.registrationPackages.map((item) => ({
      ...withoutId(item),
      pricingPeriods: item.pricingPeriods.map(withoutId)
    })),
    shirtSizeChart: event.shirtSizeChart
  }));
}

// Photos added in the event editor use event-branding/package/ instead.
const isMerchPhoto = (url) => String(url || '').includes('/event-branding/merchandise/');

function getPublishedPhotoUrl(event, packageId) {
  const photo = MERCHANDISE_PHOTOS.find((item) => item.packageId === packageId);
  const images = event.finisherMerchandise?.imageItems || [];
  return (photo && images.find((image) => image.alt === photo.alt)?.url) || '';
}

/** @returns {{current: Object, next: Object, fingerprint: string, hasChanges: boolean}} */
function planPackages(event, { withEntryFee = false, backup = null, sizeChart = SHIRT_SIZE_CHART } = {}) {
  const current = readSettings(event);
  const next = readSettings(backup || {
    feeMode: 'paid',
    pricingMode: 'package_period',
    registrationPackages: build2027kPackages({ withEntryFee }),
    shirtSizeChart: sizeChart
  });
  // A product photo added in the event editor stays. Otherwise use the published merch photo,
  // which also replaces an earlier merch photo after new artwork is published.
  if (!backup) {
    for (const item of next.registrationPackages) {
      const saved = current.registrationPackages.find(({ packageId }) => packageId === item.packageId);
      const published = getPublishedPhotoUrl(event, item.packageId);
      item.imageUrl = saved?.imageUrl && !(published && isMerchPhoto(saved.imageUrl)) ? saved.imageUrl : published;
    }
  }
  return {
    current,
    next,
    fingerprint: crypto.createHash('sha256').update(JSON.stringify(current)).digest('hex').slice(0, 16),
    hasChanges: !isDeepStrictEqual(current, next)
  };
}

function assertExpected(fingerprint, expected) {
  if (expected !== fingerprint) {
    throw new Error(`The live packages do not match --expected. Review a new dry run. Current fingerprint: ${fingerprint}`);
  }
}

async function main(argv = process.argv) {
  const readArg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] || '' : '');
  const isApply = argv.includes('--apply');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  const saved = argv.includes('--restore') ? JSON.parse(fs.readFileSync(path.resolve(readArg('--restore')), 'utf8')) : null;
  if (saved && saved.slug !== SLUG) throw new Error('This backup belongs to another event.');

  await mongoose.connect(process.env.MONGODB_URI);
  const event = await Event.findOne({ slug: SLUG, isDeleted: { $ne: true } });
  if (!event) throw new Error(`Event ${SLUG} was not found.`);
  const { current, next, fingerprint, hasChanges } = planPackages(event, {
    withEntryFee: argv.includes('--with-entry-fee'),
    backup: saved?.before
  });
  console.log(JSON.stringify({
    mode: isApply ? 'apply' : 'dry-run',
    database: mongoose.connection.host,
    slug: SLUG,
    merchSalesOn: event.merchOffersEnabled === true,
    fingerprint,
    current,
    next
  }, null, 2));
  if (!hasChanges) return console.log('Nothing to change.');
  event.set(next);
  await event.validate();
  if (!isApply) return console.log('Dry run. Nothing was written.');
  assertExpected(fingerprint, readArg('--expected'));

  const backupFile = path.join(ROOT, 'tmp', `2027k-packages-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(backupFile), { recursive: true });
  fs.writeFileSync(backupFile, JSON.stringify({ slug: SLUG, before: current }, null, 2));
  console.log(`Backup: ${backupFile}`);

  await event.save();
  await syncEventShadow(event);
  // Event.save() also starts its own background shadow sync. Let it finish before closing.
  await new Promise((resolve) => { setTimeout(resolve, 3000); });
  return console.log('Saved.');
}

if (require.main === module) {
  main()
    .catch((error) => { console.error(error.message); process.exitCode = 1; })
    .finally(async () => {
      await closePostgresClient().catch(() => {});
      await mongoose.disconnect();
    });
}

module.exports = { planPackages, assertExpected };
