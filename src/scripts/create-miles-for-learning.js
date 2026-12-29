require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Miles for Learning 2027. Safe to run again.
 *
 *   node src/scripts/create-miles-for-learning.js              # dry run
 *   node src/scripts/create-miles-for-learning.js --apply      # write
 *   ... --assets <dir>    artwork directory (default docs/campaigns/miles-for-learning-2027)
 *   ... --no-media        skips R2 uploads (isolated stacks without object storage)
 *
 * HELLORUN_ADMIN_EMAIL names the admin account that owns and approves the event when more
 * than one admin exists. The dry run makes no writes and no uploads.
 *
 * When the event already exists, it is left exactly as it is. --apply then only creates a
 * missing certificate template or missing badges.
 *
 * The run fails unless the certificate template is active and every expected badge is linked.
 * A failure before the save removes the uploads. A failure after the save returns the event
 * to draft so it is no longer public, and keeps it for correction.
 */

const path = require('path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const CertificateTemplate = require('../models/CertificateTemplate');
const { closePostgresClient } = require('../db/postgres');
const { generateUniqueReferenceCode } = require('../utils/referenceCode');
const { getPublishReadinessErrors } = require('../services/event-form.service');
const { getOrCreateDefaultTemplate, publishTemplate } = require('../services/certificateTemplate.service');
const {
  generateDefaultEventBadges,
  getEventBadgesByMongoEventId,
  buildDefaultEventBadges
} = require('../services/event-badge.service');
const uploadService = require('../services/upload.service');
const { readAssets, uploadMedia, resolveAdmin, summarize } = require('./create-kickstart-run');
const {
  TITLE, SLUG, CERTIFICATE_COPY, buildMilesForLearningPayload
} = require('../content/events/miles-for-learning-2027');

const ASSET_DIR = path.resolve(__dirname, '../../docs/campaigns', SLUG);

/** The certificate draws this art behind its own text, so it uses the text-free hero. */
async function ensureCertificateTemplate(event, owner) {
  const active = await CertificateTemplate.findOne({ eventId: event._id, status: 'active' });
  if (active) return active;
  const template = await getOrCreateDefaultTemplate(event._id, { event, organizer: owner });
  template.layoutKey = 'verified_achievement';
  template.assets.eventArtworkUrl = event.heroPhoto?.wideUrl || template.assets.eventArtworkUrl;
  Object.assign(template.content, CERTIFICATE_COPY);
  Object.assign(template.styleOptions, {
    primaryColor: '#141043', accentColor: '#FFC247', secondaryAccentColor: '#322A8C'
  });
  return publishTemplate(template);
}

function findMissingBadgeCodes(event, linkedBadges) {
  const linked = new Set(linkedBadges.map((badge) => badge.badgeCode));
  return buildDefaultEventBadges(event).map((badge) => badge.badgeCode).filter((code) => !linked.has(code));
}

async function ensureRewards(event, admin) {
  const template = await ensureCertificateTemplate(event, admin);
  const created = await generateDefaultEventBadges(event, { performedBy: admin._id });
  const linked = await getEventBadgesByMongoEventId(event._id);
  const missing = findMissingBadgeCodes(event, linked);
  if (missing.length) throw new Error(`Missing event badges: ${missing.join(', ')}`);
  return { certificateTemplate: String(template._id), badgesCreated: created.length, badgesLinked: linked.length };
}

async function main(argv = process.argv) {
  const apply = argv.includes('--apply');
  const noMedia = argv.includes('--no-media');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  // Badges live in PostgreSQL; without it the event would publish with none.
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

  await mongoose.connect(process.env.MONGODB_URI);
  const database = mongoose.connection.host;
  const report = (data) => console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', database, ...data }, null, 2));
  const admin = await resolveAdmin();

  const existing = await Event.findOne({ $or: [{ slug: SLUG }, { title: TITLE }] });
  if (existing) {
    const usable = existing.slug === SLUG && !existing.isDeleted && existing.status === 'published';
    const rewards = apply && usable ? await ensureRewards(existing, admin) : {};
    report({ alreadyExists: true, eventId: String(existing._id), ...summarize(existing), ...rewards });
    return;
  }

  const assetIndex = argv.indexOf('--assets');
  const files = noMedia
    ? null
    : readAssets(assetIndex > -1 ? path.resolve(argv[assetIndex + 1]) : ASSET_DIR, SLUG);
  const build = (extra) => new Event(buildMilesForLearningPayload({
    organizerId: admin._id, approvedBy: admin._id, ...extra
  }));

  const preview = build({ referenceCode: 'DRY-RUN', registrationOpenAt: new Date() });
  await preview.validate();
  const readinessErrors = getPublishReadinessErrors(preview);
  if (readinessErrors.length) throw new Error(`Event readiness failed: ${readinessErrors.join(' | ')}`);

  if (!apply) {
    report({
      alreadyExists: false,
      owner: admin.email,
      ...summarize(preview),
      badgesExpected: buildDefaultEventBadges(preview).length,
      media: files ? Object.fromEntries(Object.values(files).map((file) => [file.originalname, file.buffer.length])) : 'skipped',
      mutation: false
    });
    return;
  }

  let event = null;
  let saved = false;
  let keys = [];
  try {
    let media = {};
    if (files) ({ keys, media } = await uploadMedia(admin._id, SLUG, files));
    const referenceCode = await generateUniqueReferenceCode({
      title: TITLE,
      date: new Date(),
      existsFn: async (candidate) => Event.exists({ referenceCode: candidate })
    });
    // Captured immediately before the write: the event becomes public and open together.
    const publishedAt = new Date();
    event = build({ referenceCode, registrationOpenAt: publishedAt, media, now: publishedAt });
    await event.save();
    saved = true;
    const rewards = await ensureRewards(event, admin);
    report({ created: true, eventId: String(event._id), referenceCode, ...summarize(event), ...rewards, media });
  } catch (error) {
    if (saved) {
      // save() (not updateOne) so the post-save hook re-syncs the PostgreSQL shadow too.
      event.status = 'draft';
      await event.save().catch(() => {});
      console.error(JSON.stringify({ rolledBackTo: 'draft', eventId: String(event._id), slug: SLUG }));
    } else if (keys.length) {
      await uploadService.deleteObjects(keys).catch(() => {});
    }
    throw error;
  }
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error?.stack || error);
      process.exitCode = 1;
    })
    .finally(async () => {
      // Event.save() starts a background shadow sync; let it finish before closing.
      await new Promise((resolve) => { setTimeout(resolve, 3000); });
      await closePostgresClient().catch(() => {});
      if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    });
}

module.exports = { findMissingBadgeCodes, ensureRewards, main };
