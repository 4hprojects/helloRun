require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes one Kickstart Run edition. Safe to run again.
 *
 *   node src/scripts/create-kickstart-run.js --year 2027              # dry run
 *   node src/scripts/create-kickstart-run.js --year 2027 --apply      # write
 *   ... --assets <dir>    artwork directory (default docs/campaigns/kickstart-run-<year>)
 *   ... --no-media        skips R2 uploads (isolated stacks without object storage)
 *   ... --config <file>   JSON overrides for this edition: distancesKm, feeMode, feeAmount,
 *                         feeCurrency, registrationOpenAt, registrationCloseAt,
 *                         digitalBadgeEnabled, digitalCertificateEnabled, rewardsDescription
 *
 * HELLORUN_ADMIN_EMAIL names the admin account that owns and approves the event when more
 * than one admin exists. The dry run makes no writes and no uploads.
 *
 * When the edition already exists, the event is left exactly as it is. --apply then only
 * creates a missing published certificate template or missing badges.
 *
 * A failure before the save removes the uploads. A failure after the save returns the event
 * to draft so it is no longer public, and keeps it for correction in the builder.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const User = require('../models/User');
const CertificateTemplate = require('../models/CertificateTemplate');
const { closePostgresClient } = require('../db/postgres');
const { generateUniqueReferenceCode } = require('../utils/referenceCode');
const { getPublishReadinessErrors } = require('../services/event-form.service');
const { getOrCreateDefaultTemplate, publishTemplate } = require('../services/certificateTemplate.service');
const { generateDefaultEventBadges } = require('../services/event-badge.service');
const uploadService = require('../services/upload.service');
const { getEdition, buildKickstartRunPayload } = require('../content/events/kickstart-run');

const ROOT = path.resolve(__dirname, '../..');

function readArg(argv, name) {
  const index = argv.indexOf(name);
  return index > -1 ? argv[index + 1] : '';
}

function assetFiles(prefix) {
  return {
    banner: `${prefix}-cover.webp`,
    logo: `${prefix}-badge-1024.png`,
    poster: `${prefix}-square.jpg`,
    social: `${prefix}-link-preview.jpg`,
    heroWide: `${prefix}-hero-wide.webp`,
    heroPhone: `${prefix}-hero-phone.webp`
  };
}

function readAssets(dir, prefix) {
  const types = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
  return Object.fromEntries(Object.entries(assetFiles(prefix)).map(([key, name]) => {
    const filePath = path.join(dir, name);
    if (!fs.existsSync(filePath)) throw new Error(`Missing asset: ${filePath}`);
    return [key, { buffer: fs.readFileSync(filePath), mimetype: types[path.extname(name)], originalname: name }];
  }));
}

async function uploadMedia(ownerId, slug, files) {
  const keys = [];
  try {
    const branding = await uploadService.uploadEventBrandingToR2({
      userId: ownerId, slug, bannerImageFile: files.banner, logoFile: files.logo, posterImageFile: files.poster
    });
    for (const name of ['banner', 'logo', 'badgeImage', 'poster']) keys.push(branding[name].key);
    const social = await uploadService.uploadEventSocialImageToR2({ userId: ownerId, slug, file: files.social });
    keys.push(social.key);
    const hero = await uploadService.uploadEventHeroPhotosToR2({
      userId: ownerId, slug, wideFile: files.heroWide, phoneFile: files.heroPhone
    });
    keys.push(hero.wide.key, hero.phone.key);
    return {
      keys,
      media: {
        bannerImageUrl: branding.banner.url,
        logoUrl: branding.logo.url,
        badgeImageUrl: branding.badgeImage.url,
        posterImageUrl: branding.poster.url,
        socialImageUrl: social.url,
        heroPhoto: { wideUrl: hero.wide.url, phoneUrl: hero.phone.url }
      }
    };
  } catch (error) {
    await uploadService.deleteObjects(keys).catch(() => {});
    throw error;
  }
}

async function resolveAdmin() {
  const preferredEmail = String(process.env.HELLORUN_ADMIN_EMAIL || process.env.ADMIN_EMAIL || 'hellorunonline@gmail.com').trim().toLowerCase();
  const preferred = await User.findOne({ email: preferredEmail, role: 'admin', accountStatus: { $ne: 'closed' } });
  if (preferred) return preferred;
  const admins = await User.find({ role: 'admin', accountStatus: { $ne: 'closed' } }).sort({ createdAt: 1 }).limit(2);
  if (admins.length !== 1) throw new Error('Set HELLORUN_ADMIN_EMAIL: a unique admin account could not be resolved.');
  return admins[0];
}

/** The certificate draws this art behind its own text, so it uses the text-free hero. */
async function ensureCertificateTemplate(event, owner) {
  if (!event.digitalCertificateEnabled) return null;
  const active = await CertificateTemplate.findOne({ eventId: event._id, status: 'active' });
  if (active) return active;
  const template = await getOrCreateDefaultTemplate(event._id, { event, organizer: owner });
  template.assets.eventArtworkUrl = event.heroPhoto?.wideUrl || template.assets.eventArtworkUrl;
  template.content.heading = 'Certificate of Completion';
  template.content.bodyText = 'Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified.';
  await template.save();
  return publishTemplate(template);
}

async function ensureExtras(event, admin) {
  const template = await ensureCertificateTemplate(event, admin);
  // Badges are additive and can be generated again, so a failure here is reported rather
  // than unpublishing an event that is otherwise correct.
  let badgesCreated = 0;
  let badgeError;
  try {
    badgesCreated = (await generateDefaultEventBadges(event, { performedBy: admin._id })).length;
  } catch (error) {
    badgeError = error?.message || String(error);
  }
  return { certificateTemplate: template ? String(template._id) : null, badgesCreated, badgeError };
}

function summarize(event) {
  const manila = (date) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'long' }).format(date);
  return {
    slug: event.slug,
    title: event.title,
    status: event.status,
    registrationOpenAt: manila(event.registrationOpenAt),
    registrationCloseAt: manila(event.registrationCloseAt),
    eventStartAt: manila(event.eventStartAt),
    eventEndAt: manila(event.eventEndAt),
    finalSubmissionDeadlineAt: manila(event.finalSubmissionDeadlineAt),
    feeMode: event.feeMode,
    categories: event.raceCategories.map((category) => category.name)
  };
}

async function main(argv = process.argv) {
  const apply = argv.includes('--apply');
  const noMedia = argv.includes('--no-media');
  const year = Number(readArg(argv, '--year'));
  const edition = getEdition(year);
  const configPath = readArg(argv, '--config');
  const overrides = configPath ? JSON.parse(fs.readFileSync(path.resolve(configPath), 'utf8')) : {};
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');

  await mongoose.connect(process.env.MONGODB_URI);
  const database = mongoose.connection.host;
  const report = (data) => console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', database, ...data }, null, 2));
  const admin = await resolveAdmin();

  const existing = await Event.findOne({ $or: [{ slug: edition.slug }, { title: edition.title }] });
  if (existing) {
    const usable = existing.slug === edition.slug && !existing.isDeleted && existing.status === 'published';
    const extras = apply && usable ? await ensureExtras(existing, admin) : {};
    report({ alreadyExists: true, eventId: String(existing._id), ...summarize(existing), ...extras });
    return;
  }

  const files = noMedia
    ? null
    : readAssets(path.resolve(readArg(argv, '--assets') || path.join(ROOT, `docs/campaigns/kickstart-run-${year}`)), `kickstart-run-${year}`);
  const build = (extra) => new Event(buildKickstartRunPayload({
    year, overrides, organizerId: admin._id, approvedBy: admin._id, ...extra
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
    if (files) ({ keys, media } = await uploadMedia(admin._id, edition.slug, files));
    const referenceCode = await generateUniqueReferenceCode({
      title: edition.title,
      date: new Date(),
      existsFn: async (candidate) => Event.exists({ referenceCode: candidate })
    });
    // Captured immediately before the write: the event becomes public and open together.
    const publishedAt = new Date();
    event = build({ referenceCode, registrationOpenAt: publishedAt, media, now: publishedAt });
    await event.save();
    saved = true;
    const extras = await ensureExtras(event, admin);
    report({ created: true, eventId: String(event._id), referenceCode, ...summarize(event), ...extras, media });
  } catch (error) {
    if (saved) {
      // save() (not updateOne) so the post-save hook re-syncs the PostgreSQL shadow too.
      event.status = 'draft';
      await event.save().catch(() => {});
      console.error(JSON.stringify({ rolledBackTo: 'draft', eventId: String(event._id), slug: event.slug }));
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

module.exports = { assetFiles, readAssets, uploadMedia, resolveAdmin, ensureExtras, summarize, main };
