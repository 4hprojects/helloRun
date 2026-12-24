require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes the refreshed 2026k and 2027k artwork and guide text.
 *
 *   node src/scripts/update-challenge-media.js [--only 2026k|2027k]           # dry run
 *   node src/scripts/update-challenge-media.js [--only 2026k|2027k] --apply   # write
 *   node src/scripts/update-challenge-media.js --restore <backup.json>        # dry run
 *   node src/scripts/update-challenge-media.js --restore <backup.json> --apply
 *
 * The dry run makes no writes and no uploads. --apply writes a backup of every replaced
 * value to tmp/ before the first write. Replaced R2 objects are kept so a restore works.
 * Guide text is replaced only when the stored text is the known defective version, so
 * edits made in the event builder are never overwritten.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const { closePostgresClient } = require('../db/postgres');
const { syncEventShadow } = require('../services/event-shadow.service');
const { getEventBadgesByMongoEventId, synchronizeEventBadgeImages } = require('../services/event-badge.service');
const uploadService = require('../services/upload.service');
const challenge2026 = require('../content/events/2026k-hellorun-challenge');
const challenge2027 = require('../content/events/2027k-hellorun-challenge');

const ROOT = path.resolve(__dirname, '../..');
const FIELDS = ['bannerImageUrl', 'logoUrl', 'badgeImageUrl', 'posterImageUrl', 'socialImageUrl', 'description', 'eventDetailsMarkdown'];

const collapse = (value) => String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const TARGETS = [
  {
    name: '2026k',
    slug: challenge2026.SLUG,
    dir: 'docs/campaigns/2026k-final-push',
    files: { logoFile: '2026k-logo.webp', posterImageFile: '2026k-event-poster.webp', social: '2026k-link-preview.jpg' },
    text: (event) => {
      const updates = {};
      if (/^2026k HelloRun Challenge is a HelloRun virtual event scheduled/.test(event.description || '')) {
        updates.description = challenge2026.EVENT_DESCRIPTION;
      }
      if (/^# 2026k HelloRun Challenge ## Event Window /.test(collapse(event.eventDetailsMarkdown))) {
        updates.eventDetailsMarkdown = challenge2026.EVENT_DETAILS_MARKDOWN;
      }
      return updates;
    }
  },
  {
    name: '2027k',
    slug: challenge2027.SLUG,
    dir: 'docs/campaigns/2027k-launch',
    files: { bannerImageFile: '2027k-event-banner.webp', posterImageFile: '2027k-event-poster.webp', social: '2027k-link-preview.jpg' },
    text: (event) => (
      // Same words, different line breaks: only the hard-wrapped sentences are repaired.
      event.eventDetailsMarkdown !== challenge2027.EVENT_DETAILS_MARKDOWN
        && collapse(event.eventDetailsMarkdown) === collapse(challenge2027.EVENT_DETAILS_MARKDOWN)
        ? { eventDetailsMarkdown: challenge2027.EVENT_DETAILS_MARKDOWN }
        : {}
    )
  }
];

function readAsset(dir, name) {
  const buffer = fs.readFileSync(path.join(ROOT, dir, name));
  return { buffer, mimetype: name.endsWith('.jpg') ? 'image/jpeg' : 'image/webp', originalname: name };
}

async function readBadgeImages(event) {
  const badges = await getEventBadgesByMongoEventId(event._id, { includeHidden: true, includeInactive: true, includeInactiveDefinitions: true });
  return badges.map((badge) => badge.imageUrl);
}

async function uploadTarget(target, event) {
  const files = Object.fromEntries(Object.entries(target.files).map(([key, name]) => [key, readAsset(target.dir, name)]));
  const { social, ...branding } = files;
  const uploaded = await uploadService.uploadEventBrandingToR2({ userId: event.organizerId, slug: event.slug, ...branding });
  const keys = ['banner', 'logo', 'badgeImage', 'poster'].map((name) => uploaded[name]?.key).filter(Boolean);
  try {
    const socialImage = await uploadService.uploadEventSocialImageToR2({ userId: event.organizerId, slug: event.slug, file: social });
    keys.push(socialImage.key);
    const updates = { posterImageUrl: uploaded.poster.url, socialImageUrl: socialImage.url };
    if (uploaded.banner) updates.bannerImageUrl = uploaded.banner.url;
    if (uploaded.logo) Object.assign(updates, { logoUrl: uploaded.logo.url, badgeImageUrl: uploaded.badgeImage.url });
    return { updates, keys };
  } catch (error) {
    await uploadService.deleteObjects(keys).catch(() => {});
    throw error;
  }
}

async function saveEvent(event, updates) {
  event.set(updates);
  await event.save();
  await syncEventShadow(event);
}

// Event.save() also starts its own background shadow sync. Let it finish before the
// PostgreSQL client closes, or it records a sync failure that did not happen.
function settleBackgroundSync() {
  return new Promise((resolve) => { setTimeout(resolve, 3000); });
}

async function restore(file, apply) {
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const item of backup.events) {
    console.log(JSON.stringify({ mode: apply ? 'restore' : 'restore dry-run', slug: item.slug, values: item.before, badgeImageUrl: item.badgeImageUrl }, null, 2));
    if (!apply) continue;
    const event = await Event.findOne({ slug: item.slug });
    if (!event) throw new Error(`Event ${item.slug} was not found.`);
    await saveEvent(event, item.before);
    if (item.badgeImageUrl) await synchronizeEventBadgeImages(event._id, item.badgeImageUrl);
  }
  if (apply) await settleBackgroundSync();
}

async function main(argv = process.argv) {
  const readArg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : '');
  const apply = argv.includes('--apply');
  const only = readArg('--only');
  const targets = TARGETS.filter((target) => !only || target.name === only);
  if (!targets.length) throw new Error('--only must be 2026k or 2027k.');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');

  await mongoose.connect(process.env.MONGODB_URI);
  if (readArg('--restore')) return restore(path.resolve(readArg('--restore')), apply);

  // Check every target before writing anything, so a bad one cannot leave a half-applied run.
  const jobs = [];
  for (const target of targets) {
    const event = await Event.findOne({ slug: target.slug, isDeleted: { $ne: true } });
    if (!event) throw new Error(`Event ${target.slug} was not found.`);
    await event.validate();
    const badgeImages = target.files.logoFile ? await readBadgeImages(event) : [];
    jobs.push({
      target,
      event,
      text: target.text(event),
      before: Object.fromEntries(FIELDS.map((field) => [field, event[field] || ''])),
      badgeCount: badgeImages.length,
      // Badges with individual artwork are left alone.
      badgeImageUrl: new Set(badgeImages).size === 1 ? badgeImages[0] : ''
    });
  }

  for (const job of jobs) {
    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'dry-run',
      database: mongoose.connection.host,
      slug: job.target.slug,
      files: job.target.files,
      textChanges: job.text,
      badgesUpdated: job.badgeImageUrl ? job.badgeCount : 0,
      before: job.before
    }, null, 2));
  }
  if (!apply) return;

  const backupFile = path.join(ROOT, 'tmp', `challenge-media-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(backupFile), { recursive: true });
  fs.writeFileSync(backupFile, JSON.stringify({
    events: jobs.map((job) => ({ slug: job.target.slug, before: job.before, badgeImageUrl: job.badgeImageUrl }))
  }, null, 2));
  console.log(`Backup: ${backupFile}`);

  for (const job of jobs) {
    const { updates, keys } = await uploadTarget(job.target, job.event);
    try {
      job.event.set({ ...job.text, ...updates });
      await job.event.save();
    } catch (error) {
      await uploadService.deleteObjects(keys).catch(() => {});
      throw error;
    }
    await syncEventShadow(job.event);
    if (job.badgeImageUrl) await synchronizeEventBadgeImages(job.event._id, updates.badgeImageUrl);
    console.log(JSON.stringify({ updated: job.target.slug, ...updates }, null, 2));
  }
  await settleBackgroundSync();
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error?.stack || error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await closePostgresClient().catch(() => {});
      if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    });
}

module.exports = { TARGETS, FIELDS, collapse };
