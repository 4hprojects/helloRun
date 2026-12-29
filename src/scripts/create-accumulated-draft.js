require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Saves an event as a private draft while its dates are unconfirmed. Each event's command
 * passes its edition: { title, slug, buildDraft, certificateCopy, certificateColors }.
 *
 *   --apply     writes the draft; without it the command is a dry run
 *   --no-media  skips R2 uploads (isolated stacks without object storage)
 *
 * It cannot publish. An existing event is left as it is. Badges are not created here, because
 * the platform creates them only for published events.
 */

const path = require('node:path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const { closePostgresClient } = require('../db/postgres');
const { generateUniqueReferenceCode } = require('../utils/referenceCode');
const { getOrCreateDefaultTemplate, publishTemplate } = require('../services/certificateTemplate.service');
const uploadService = require('../services/upload.service');
const { readAssets, uploadMedia, resolveAdmin, summarize } = require('./create-kickstart-run');
async function main(edition, argv) {
  const { title: TITLE, slug: SLUG, buildDraft, certificateCopy, certificateColors } = edition;
  const assetDirectory = path.resolve(__dirname, '../../docs/campaigns', SLUG);
  const apply = argv.includes('--apply');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  const files = argv.includes('--no-media') ? null : readAssets(assetDirectory, SLUG);

  // autoIndex off: a dry run must not write anything, indexes included.
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const report = (data) => console.log(JSON.stringify({
    mode: apply ? 'apply' : 'dry-run', database: mongoose.connection.host, ...data
  }, null, 2));
  const admin = await resolveAdmin();
  const existing = await Event.findOne({ $or: [{ slug: SLUG }, { title: TITLE }] });
  if (existing) {
    report({ alreadyExists: true, eventId: String(existing._id), ...summarize(existing) });
    return;
  }

  const build = (extra) => new Event(buildDraft({ organizerId: admin._id, ...extra }));
  const preview = build({ referenceCode: 'DRY-RUN', registrationOpenAt: new Date() });
  await preview.validate();
  if (!apply) {
    report({ alreadyExists: false, owner: admin.email, ...summarize(preview), mutation: false });
    return;
  }

  let keys = [];
  let event;
  try {
    let media = {};
    if (files) ({ keys, media } = await uploadMedia(admin._id, SLUG, files));
    const referenceCode = await generateUniqueReferenceCode({
      title: TITLE,
      date: new Date(),
      existsFn: async (candidate) => Event.exists({ referenceCode: candidate })
    });
    event = build({ referenceCode, registrationOpenAt: new Date(), media });
    await event.save();
  } catch (error) {
    if (keys.length) await uploadService.deleteObjects(keys).catch(() => {});
    throw error;
  }

  const template = await getOrCreateDefaultTemplate(event._id, { event, organizer: admin });
  template.layoutKey = 'verified_achievement';
  template.assets.eventArtworkUrl = event.heroPhoto?.wideUrl || template.assets.eventArtworkUrl;
  Object.assign(template.content, certificateCopy);
  Object.assign(template.styleOptions, certificateColors);
  await publishTemplate(template);
  report({ created: true, eventId: String(event._id), ...summarize(event), certificateTemplate: String(template._id) });
}

/** Runs one edition from the command line, then closes both databases. */
function runDraftCli(edition, argv = process.argv) {
  return main(edition, argv)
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

module.exports = { runDraftCli };
