require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Replaces the images of the January Active Quest 2027 event with its own artwork.
 *
 *   node src/scripts/update-january-quest-artwork.js            # dry run
 *   node src/scripts/update-january-quest-artwork.js --apply    # write
 *   ... --assets <dir>   default docs/campaigns/january-active-quest-2027
 *
 * Only the banner, poster, social image and hero photos change. The previous values are
 * printed for rollback. Old files are never deleted: the series and other editions use them.
 */

const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const { closePostgresClient } = require('../db/postgres');
const uploadService = require('../services/upload.service');
const { CAMPAIGN, isJanuaryActiveQuestEdition } = require('../content/events/january-active-quest-2027');

const ROOT = path.resolve(__dirname, '../..');
const ASSET_FILES = Object.freeze({
  banner: 'cover.webp',
  poster: 'poster.jpg',
  social: 'link-preview.jpg',
  heroWide: 'hero-wide.webp',
  heroPhone: 'hero-phone.webp'
});

function readAssets(directory, slug = CAMPAIGN.slug) {
  return Object.fromEntries(Object.entries(ASSET_FILES).map(([key, suffix]) => {
    const name = `${slug}-${suffix}`;
    const filePath = path.join(directory, name);
    if (!fs.existsSync(filePath)) throw new Error(`Missing asset: ${filePath}`);
    const buffer = fs.readFileSync(filePath);
    const mimetype = suffix.endsWith('.jpg') ? 'image/jpeg' : 'image/webp';
    return [key, { buffer, mimetype, originalname: name, size: buffer.length }];
  }));
}

function currentImages(event) {
  return {
    bannerImageUrl: event.bannerImageUrl || '',
    posterImageUrl: event.posterImageUrl || '',
    socialImageUrl: event.socialImageUrl || '',
    heroPhoto: { wideUrl: event.heroPhoto?.wideUrl || '', phoneUrl: event.heroPhoto?.phoneUrl || '' }
  };
}

async function replaceArtwork(event, files, uploads = uploadService, isEdition = isJanuaryActiveQuestEdition) {
  if (!isEdition(event) || event.isDeleted) {
    throw new Error(isEdition === isJanuaryActiveQuestEdition
      ? 'The event found is not the January Active Quest 2027 edition.'
      : 'The event found is not the expected Active Quest edition.');
  }
  const userId = event.organizerId;
  const slug = event.slug;
  const keys = [];
  try {
    const branding = await uploads.uploadEventBrandingToR2({
      userId, slug, bannerImageFile: files.banner, posterImageFile: files.poster
    });
    keys.push(branding.banner.key, branding.poster.key);
    const social = await uploads.uploadEventSocialImageToR2({ userId, slug, file: files.social });
    keys.push(social.key);
    const hero = await uploads.uploadEventHeroPhotosToR2({
      userId, slug, wideFile: files.heroWide, phoneFile: files.heroPhone
    });
    keys.push(hero.wide.key, hero.phone.key);

    event.bannerImageUrl = branding.banner.url;
    event.posterImageUrl = branding.poster.url;
    event.socialImageUrl = social.url;
    event.heroPhoto = { wideUrl: hero.wide.url, phoneUrl: hero.phone.url };
    // save(), not updateOne, so the post-save hook re-syncs the PostgreSQL shadow.
    await event.save();
  } catch (error) {
    await uploads.deleteObjects(keys).catch(() => {});
    throw error;
  }
  return currentImages(event);
}

async function main(argv = process.argv) {
  const apply = argv.includes('--apply');
  const assetsIndex = argv.indexOf('--assets');
  const files = readAssets(path.resolve(
    assetsIndex > -1 ? argv[assetsIndex + 1] : path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug)
  ));
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');

  // autoIndex off: a dry run must not write anything, indexes included.
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const event = await Event.findOne({ slug: CAMPAIGN.slug });
  if (!event) throw new Error(`Event not found: ${CAMPAIGN.slug}`);
  if (!isJanuaryActiveQuestEdition(event) || event.isDeleted) {
    throw new Error('The event found is not the January Active Quest 2027 edition.');
  }

  const report = {
    mode: apply ? 'apply' : 'dry-run',
    database: mongoose.connection.host,
    eventId: String(event._id),
    status: event.status,
    previous: currentImages(event)
  };
  if (!apply) {
    console.log(JSON.stringify({
      ...report,
      files: Object.fromEntries(Object.values(files).map((file) => [file.originalname, file.size])),
      mutation: false
    }, null, 2));
    return;
  }
  // Printed before the write, so the rollback values survive a failure.
  console.log(JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ updated: await replaceArtwork(event, files) }, null, 2));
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

module.exports = { ASSET_FILES, readAssets, replaceArtwork, main };
