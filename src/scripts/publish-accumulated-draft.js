require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes an event that was saved as a private draft while its dates were undecided.
 *
 *   node src/scripts/publish-accumulated-draft.js <slug> [--apply] [--no-media]
 *
 * Dry run unless --apply. It updates the existing record in place, so the id and reference
 * code stay the same, and refuses a draft that already has registrations. A published event
 * only gets missing badges and a missing certificate template. A failure after the save
 * returns the event to draft.
 */

const path = require('node:path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const CertificateTemplate = require('../models/CertificateTemplate');
const { getPublishReadinessErrors } = require('../services/event-form.service');
const { buildDefaultEventBadges } = require('../services/event-badge.service');
const uploadService = require('../services/upload.service');
const { readAssets, uploadMedia, resolveAdmin, summarize } = require('./create-kickstart-run');
const { ensureRewards, runCli } = require('./create-accumulated-challenge');

const flower = require('../content/events/flower-festival-run-2027');
const songkran = require('../content/events/songkran-splash-run-2027');

const EDITIONS = Object.freeze({
  [flower.SLUG]: {
    buildPayload: flower.buildFlowerFestivalRunPayload,
    certificateCopy: flower.CERTIFICATE_COPY,
    certificateColors: { primaryColor: '#173B2C', accentColor: '#FFB84D', secondaryAccentColor: '#2F6B4A' }
  },
  [songkran.SLUG]: {
    buildPayload: songkran.buildSongkranSplashRunPayload,
    certificateCopy: songkran.CERTIFICATE_COPY,
    certificateColors: { primaryColor: '#06363D', accentColor: '#D9772B', secondaryAccentColor: '#108A93' }
  }
});

async function main(argv = process.argv) {
  const slug = argv[2];
  const edition = EDITIONS[slug];
  if (!edition) throw new Error(`Usage: publish-accumulated-draft.js <${Object.keys(EDITIONS).join('|')}>`);
  const apply = argv.includes('--apply');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

  await mongoose.connect(process.env.MONGODB_URI, apply ? {} : { autoIndex: false, autoCreate: false });
  const report = (data) => console.log(JSON.stringify({
    mode: apply ? 'apply' : 'dry-run', database: mongoose.connection.host, ...data
  }, null, 2));
  const admin = await resolveAdmin();
  const event = await Event.findOne({ slug, isDeleted: { $ne: true } });
  if (!event) throw new Error(`No draft found for ${slug}. Create the draft first.`);

  if (event.status === 'published') {
    const rewards = apply ? await ensureRewards(event, admin, edition) : {};
    report({ alreadyPublished: true, eventId: String(event._id), ...summarize(event), ...rewards });
    return;
  }
  if (event.status !== 'draft') throw new Error(`Expected a draft, found status "${event.status}".`);
  const registrations = await Registration.countDocuments({ eventId: event._id });
  if (registrations) throw new Error(`Draft already has ${registrations} registrations; publish it by hand.`);

  const files = argv.includes('--no-media')
    ? null
    : readAssets(path.resolve(__dirname, '../../docs/campaigns', slug), slug);
  const payload = (extra) => edition.buildPayload({
    organizerId: event.organizerId, approvedBy: admin._id, referenceCode: event.referenceCode, ...extra
  });

  if (!apply) {
    const preview = new Event(payload({ registrationOpenAt: new Date() }));
    await preview.validate();
    const errors = getPublishReadinessErrors(preview);
    if (errors.length) throw new Error(`Event readiness failed: ${errors.join(' | ')}`);
    report({
      alreadyPublished: false,
      eventId: String(event._id),
      ...summarize(preview),
      badgesExpected: buildDefaultEventBadges(preview).length,
      mutation: false
    });
    return;
  }

  let keys = [];
  let saved = false;
  try {
    let media = {};
    if (files) ({ keys, media } = await uploadMedia(admin._id, slug, files));
    const publishedAt = new Date();
    event.set(payload({ registrationOpenAt: publishedAt, media, now: publishedAt }));
    const errors = getPublishReadinessErrors(event);
    if (errors.length) throw new Error(`Event readiness failed: ${errors.join(' | ')}`);
    await event.save();
    saved = true;
    // The draft's certificate template still points at the draft's artwork.
    const template = await CertificateTemplate.findOne({ eventId: event._id, status: 'active' });
    if (template && event.heroPhoto?.wideUrl) {
      template.assets.eventArtworkUrl = event.heroPhoto.wideUrl;
      await template.save();
    }
    const rewards = await ensureRewards(event, admin, edition);
    report({ published: true, eventId: String(event._id), ...summarize(event), ...rewards });
  } catch (error) {
    if (saved) {
      event.status = 'draft';
      await event.save().catch(() => {});
      console.error(JSON.stringify({ rolledBackTo: 'draft', eventId: String(event._id), slug }));
    } else if (keys.length) {
      await uploadService.deleteObjects(keys).catch(() => {});
    }
    throw error;
  }
}

if (require.main === module) runCli(() => main());

module.exports = { EDITIONS, main };
