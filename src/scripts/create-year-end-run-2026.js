require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes the 20.26K Year-End Run 2026. Safe to run again.
 *
 *   node src/scripts/create-year-end-run-2026.js              # dry run
 *   node src/scripts/create-year-end-run-2026.js --apply      # write
 *   ... --no-media   skips R2 uploads (isolated stacks without object storage)
 *
 * Shares the upload, owner, certificate and badge steps with create-kickstart-run.js. An
 * existing event is left as it is; --apply then only creates a missing template or badges.
 */

const path = require('path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const { closePostgresClient } = require('../db/postgres');
const { generateUniqueReferenceCode } = require('../utils/referenceCode');
const { getPublishReadinessErrors } = require('../services/event-form.service');
const uploadService = require('../services/upload.service');
const { SLUG, TITLE, buildYearEndRunPayload } = require('../content/events/year-end-run-2026');
const { readAssets, uploadMedia, resolveAdmin, ensureExtras, summarize } = require('./create-kickstart-run');

const ASSET_PREFIX = 'year-end-run-2026';
const ASSET_DIR = path.resolve(__dirname, '../../docs/campaigns', ASSET_PREFIX);

async function main(argv = process.argv) {
  const apply = argv.includes('--apply');
  const noMedia = argv.includes('--no-media');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');

  await mongoose.connect(process.env.MONGODB_URI);
  const database = mongoose.connection.host;
  const report = (data) => console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', database, ...data }, null, 2));
  const admin = await resolveAdmin();

  const existing = await Event.findOne({ $or: [{ slug: SLUG }, { title: TITLE }] });
  if (existing) {
    const usable = existing.slug === SLUG && !existing.isDeleted && existing.status === 'published';
    const extras = apply && usable ? await ensureExtras(existing, admin) : {};
    report({ alreadyExists: true, eventId: String(existing._id), ...summarize(existing), ...extras });
    return;
  }

  const files = noMedia ? null : readAssets(ASSET_DIR, ASSET_PREFIX);
  const build = (extra) => new Event(buildYearEndRunPayload({ organizerId: admin._id, approvedBy: admin._id, ...extra }));
  const preview = build({ referenceCode: 'DRY-RUN', registrationOpenAt: new Date() });
  await preview.validate();
  const readinessErrors = getPublishReadinessErrors(preview);
  if (readinessErrors.length) throw new Error(`Event readiness failed: ${readinessErrors.join(' | ')}`);

  if (!apply) {
    report({ alreadyExists: false, owner: admin.email, ...summarize(preview), mutation: false });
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
    const publishedAt = new Date();
    event = build({ referenceCode, registrationOpenAt: publishedAt, media, now: publishedAt });
    await event.save();
    saved = true;
    const extras = await ensureExtras(event, admin);
    report({ created: true, eventId: String(event._id), referenceCode, ...summarize(event), ...extras, media });
  } catch (error) {
    if (saved) {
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
      await new Promise((resolve) => { setTimeout(resolve, 3000); });
      await closePostgresClient().catch(() => {});
      if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    });
}
