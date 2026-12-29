require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Refreshes the live December Active Quest 2026 edition: corrects its text and gives it its
 * own artwork, badges and certificate design.
 *
 *   node src/scripts/update-december-quest-2026.js            # dry run
 *   node src/scripts/update-december-quest-2026.js --apply    # write
 *
 * Dates, categories, rules, the series snapshot, registrations and activities are not
 * touched. The previous values are printed for rollback. Safe to run again.
 */

const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const CertificateTemplate = require('../models/CertificateTemplate');
const { closePostgresClient } = require('../db/postgres');
const { getEventBadgesByMongoEventId } = require('../services/event-badge.service');
const {
  SLUG, DESCRIPTION, buildCorrectedText, isDecemberActiveQuest2026
} = require('../content/events/december-active-quest-2026');
const { readAssets, replaceArtwork } = require('./update-january-quest-artwork');
const { artworkFor, repointBadges } = require('./update-january-quest-badges');
const { applyDesign } = require('./update-january-quest-certificate');

const ASSET_DIR = path.resolve(__dirname, '../../docs/campaigns', SLUG);
const BADGE_DIR = path.join(ASSET_DIR, 'badges');
const badgeMarker = `${SLUG}-badge-`;

const DESIGN = Object.freeze({
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, finishing 2026 with {{verifiedDistance}} verified.',
  primaryColor: '#04282E',
  accentColor: '#FFBF3C',
  secondaryAccentColor: '#0D4F57'
});

async function main(argv = process.argv) {
  const apply = argv.includes('--apply');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  // Checked before any write, so a missing file cannot leave a half-refreshed event.
  const files = readAssets(ASSET_DIR, SLUG);
  fs.accessSync(path.join(BADGE_DIR, 'edition.webp'));

  // autoIndex off: a dry run must not write anything, indexes included.
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const event = await Event.findOne({ slug: SLUG });
  if (!event || !isDecemberActiveQuest2026(event) || event.isDeleted) {
    throw new Error('The December Active Quest 2026 edition was not found.');
  }
  const template = await CertificateTemplate.findOne({ eventId: event._id, status: 'active' });
  if (!template) throw new Error('The edition has no active certificate template.');
  const options = { includeHidden: true, includeInactive: true };
  let badges = await getEventBadgesByMongoEventId(String(event._id), options);
  const text = event.description === DESCRIPTION ? null : buildCorrectedText(event);

  console.log(JSON.stringify({
    mode: apply ? 'apply' : 'dry-run',
    database: mongoose.connection.host,
    eventId: String(event._id),
    previous: {
      description: event.description,
      eventDetailsMarkdown: event.eventDetailsMarkdown,
      bannerImageUrl: event.bannerImageUrl,
      posterImageUrl: event.posterImageUrl,
      certificateBody: template.content.bodyText,
      certificateColor: template.styleOptions.primaryColor,
      certificateLogo: template.assets.eventLogoUrl,
      badges: badges.map((badge) => ({ code: badge.badgeCode, imageUrl: badge.imageUrl }))
    },
    textToCorrect: Boolean(text)
  }, null, 2));
  if (!apply) return;

  if (text) {
    Object.assign(event, text);
    // save(), not updateOne, so the post-save hook re-syncs the PostgreSQL shadow.
    await event.save();
  }
  if (!event.heroPhoto?.wideUrl) await replaceArtwork(event, files, undefined, isDecemberActiveQuest2026);

  const stale = badges.filter((badge) => !badge.imageUrl?.includes(badgeMarker));
  if (stale.length) {
    const plan = stale.map((badge) => ({ badge, art: artworkFor(badge) }));
    await repointBadges(event, plan, { slug: SLUG, directory: BADGE_DIR });
    badges = await getEventBadgesByMongoEventId(String(event._id), options);
  }
  const badgeUrl = badges.find((badge) => badge.badgeType === 'finisher')?.imageUrl;
  if (!badgeUrl?.includes(badgeMarker)) throw new Error('The finisher badge is missing the December artwork.');
  await applyDesign(template, { artworkUrl: event.heroPhoto?.wideUrl, badgeUrl }, DESIGN);

  console.log(JSON.stringify({
    updated: {
      badges: badges.filter((badge) => badge.imageUrl?.includes(badgeMarker)).length,
      of: badges.length,
      bannerImageUrl: event.bannerImageUrl,
      certificateBody: template.content.bodyText
    }
  }, null, 2));
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error?.stack || error);
      process.exitCode = 1;
    })
    .finally(async () => {
      // Event.save() starts a background shadow sync; let it finish before closing.
      await new Promise((resolve) => { setTimeout(resolve, 4000); });
      await closePostgresClient().catch(() => {});
      if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    });
}

module.exports = { DESIGN, main };
