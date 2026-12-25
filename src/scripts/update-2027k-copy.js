require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes the 2027k tagline, description, guide, FAQ, merch preview, merch photos, and
 * hero photo from src/content/events. The live build must be able to show them.
 *
 *   node src/scripts/update-2027k-copy.js                                  # dry run
 *   node src/scripts/update-2027k-copy.js --apply --expected <fingerprint>
 *   node src/scripts/update-2027k-copy.js --restore <backup.json>          # dry run
 *   node src/scripts/update-2027k-copy.js --restore <backup.json> --apply --expected <fingerprint>
 *
 * The dry run prints the live text and its fingerprint. --apply stops if the live text no
 * longer has that fingerprint, so an edit made in the event builder is never lost, and it
 * writes a backup of the replaced text to tmp/ first. Replaced photos stay in storage, so a
 * restore works.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const { closePostgresClient } = require('../db/postgres');
const { syncEventShadow } = require('../services/event-shadow.service');
const uploadService = require('../services/upload.service');
const content = require('../content/events/2027k-hellorun-challenge');

const ROOT = path.resolve(__dirname, '../..');
const PHOTO_DIR = path.join(ROOT, 'docs/campaigns/2027k-merch');
const HERO_DIR = path.join(ROOT, 'docs/campaigns/2027k-launch');
const pick = (keys) => (item) => Object.fromEntries(keys.map((key) => [key, item[key] ?? '']));
const asText = (value) => value || '';
const asIs = (value) => value ?? null;
const listOf = (...keys) => (value) => Array.from(value || [], pick(keys));

// How to read each published field, so that Mongoose ids never count as a change.
const FIELDS = Object.freeze({
  shortTitle: asText,
  tagline: asText,
  description: asText,
  eventDetailsMarkdown: asText,
  faqItems: listOf('question', 'answer'),
  'finisherMerchandise.name': asText,
  'finisherMerchandise.priceAmount': asIs,
  'finisherMerchandise.description': asText,
  'finisherMerchandise.includedItems': (value) => Array.from(value || []),
  'finisherMerchandise.shippingNote': asText,
  'finisherMerchandise.previewItems': listOf('name', 'priceAmount', 'description', 'shippingNote'),
  'finisherMerchandise.previewNote': asText,
  'finisherMerchandise.openNote': asText,
  'finisherMerchandise.imageItems': listOf('url', 'key', 'alt'),
  heroPhoto: (value) => pick(['wideUrl', 'phoneUrl'])(value || {})
});

const NEW_COPY = Object.freeze({
  // An empty short name lets the page show "Cover 2,027 km in 2027" under the title.
  shortTitle: '',
  tagline: content.TAGLINE,
  description: content.EVENT_DESCRIPTION,
  eventDetailsMarkdown: content.EVENT_DETAILS_MARKDOWN,
  faqItems: FIELDS.faqItems(content.FAQ_ITEMS),
  ...Object.fromEntries(['name', 'priceAmount', 'description', 'includedItems', 'shippingNote', 'previewItems', 'previewNote', 'openNote']
    .map((key) => [`finisherMerchandise.${key}`, FIELDS[`finisherMerchandise.${key}`](content.FINISHER_MERCHANDISE[key])]))
});

const readCopy = (event) => Object.fromEntries(Object.entries(FIELDS).map(([field, read]) => [field, read(event.get(field))]));

/** Null when the approved photos are already published. Otherwise the photos to upload. */
function getPhotosToPublish(images) {
  const isPublished = isDeepStrictEqual(images.map((image) => image.alt), content.MERCHANDISE_PHOTOS.map((photo) => photo.alt));
  return isPublished ? null : content.MERCHANDISE_PHOTOS;
}

const readFile = (dir, file) => ({ buffer: fs.readFileSync(path.join(dir, file)), mimetype: 'image/webp', originalname: file });
const readPhoto = ({ file }) => readFile(PHOTO_DIR, file);
const readHeroPhotos = () => ({
  wideFile: readFile(HERO_DIR, content.HERO_PHOTO_FILES.wide),
  phoneFile: readFile(HERO_DIR, content.HERO_PHOTO_FILES.phone)
});

async function uploadPhotos(event, photos) {
  const { merchandiseImages } = await uploadService.uploadEventBrandingToR2({
    userId: event.organizerId, slug: event.slug, merchandiseImageFiles: photos.map(readPhoto)
  });
  return merchandiseImages.map(({ url, key }, index) => ({ url, key, alt: photos[index].alt }));
}

const getFingerprint = (copy) => crypto.createHash('sha256').update(JSON.stringify(copy)).digest('hex').slice(0, 16);

/** @returns {{current: Object, fingerprint: string, changes: Object, photos: Object[]|null, heroPhotos: Object|null}} */
function planUpdate(event, backup = null) {
  const current = readCopy(event);
  // A backup may be older than some fields. Those keep their live value.
  const next = backup || NEW_COPY;
  const photos = backup ? null : getPhotosToPublish(current['finisherMerchandise.imageItems']);
  const heroPhotos = backup || current.heroPhoto.wideUrl ? null : content.HERO_PHOTO_FILES;
  const changes = Object.fromEntries(Object.entries(next)
    .filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(current[field])));
  return { current, fingerprint: getFingerprint(current), changes, photos, heroPhotos };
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
  const backup = argv.includes('--restore')
    ? JSON.parse(fs.readFileSync(path.resolve(readArg('--restore')), 'utf8')).before
    : null;

  await mongoose.connect(process.env.MONGODB_URI);
  const event = await Event.findOne({ slug: content.SLUG, isDeleted: { $ne: true } });
  if (!event) throw new Error(`Event ${content.SLUG} was not found.`);
  const { current, fingerprint, changes, photos, heroPhotos } = planUpdate(event, backup);
  console.log(JSON.stringify({
    mode: isApply ? 'apply' : 'dry-run', database: mongoose.connection.host, slug: content.SLUG, fingerprint, current, changes, photos, heroPhotos
  }, null, 2));
  if (!Object.keys(changes).length && !photos && !heroPhotos) return console.log('Nothing to change.');
  photos?.forEach(readPhoto); // Fails here, before any write, if a file is missing.
  const heroFiles = heroPhotos && readHeroPhotos();
  event.set(changes);
  await event.validate();
  if (!isApply) return console.log('Dry run. Nothing was written.');
  assertExpected(fingerprint, readArg('--expected'));

  const backupFile = path.join(ROOT, 'tmp', `2027k-copy-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(backupFile), { recursive: true });
  fs.writeFileSync(backupFile, JSON.stringify({ slug: content.SLUG, before: current }, null, 2));
  console.log(`Backup: ${backupFile}`);

  const uploadedKeys = [];
  try {
    if (photos) {
      const uploaded = await uploadPhotos(event, photos);
      uploadedKeys.push(...uploaded.map((image) => image.key));
      event.set('finisherMerchandise.imageItems', uploaded);
    }
    if (heroFiles) {
      const { wide, phone } = await uploadService.uploadEventHeroPhotosToR2({ userId: event.organizerId, slug: event.slug, ...heroFiles });
      uploadedKeys.push(wide.key, phone.key);
      event.set('heroPhoto', { wideUrl: wide.url, phoneUrl: phone.url });
    }
    await event.save();
  } catch (error) {
    await uploadService.deleteObjects(uploadedKeys).catch(() => {});
    throw error;
  }
  await syncEventShadow(event);
  // Event.save() also starts its own background shadow sync. Let it finish before closing.
  await new Promise((resolve) => { setTimeout(resolve, 3000); });
  return console.log(`Updated: ${[...Object.keys(changes), ...(photos ? ['merch photos'] : []), ...(heroPhotos ? ['hero photos'] : [])].join(', ')}`);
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
