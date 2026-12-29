require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Points the January Active Quest 2027 event badges at the edition's own artwork.
 *
 *   node src/scripts/update-january-quest-badges.js            # dry run
 *   node src/scripts/update-january-quest-badges.js --apply    # write
 *
 * Only this event's badge images change. The frozen series snapshot, the series artwork and
 * other editions are not touched. The previous images are printed for rollback.
 */

const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const { closePostgresClient } = require('../db/postgres');
const uploadService = require('../services/upload.service');
const { getEventBadgesByMongoEventId, updateEventBadgeDisplay } = require('../services/event-badge.service');
const { CAMPAIGN, isJanuaryActiveQuestEdition } = require('../content/events/january-active-quest-2027');
const { normalizeBadgeDistanceLabel } = require('../utils/badge-normalization');
const { BADGES } = require('./build-january-quest-badges');

const ASSET_DIR = path.resolve(__dirname, '../../docs/campaigns', CAMPAIGN.slug, 'badges');

/** Distance badges get their distance art; every other badge gets the edition badge. */
function artworkFor(badge) {
  if (badge.requirementType !== 'distance_completed') return 'edition';
  const label = normalizeBadgeDistanceLabel(badge.requirementValue?.raceDistance);
  const km = Object.keys(BADGES).find((value) => normalizeBadgeDistanceLabel(`${value}K`) === label);
  if (!km) throw new Error(`No artwork for badge ${badge.badgeCode}.`);
  return BADGES[km];
}

async function main(argv = process.argv) {
  const apply = argv.includes('--apply');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const event = await Event.findOne({ slug: CAMPAIGN.slug });
  if (!event || !isJanuaryActiveQuestEdition(event) || event.isDeleted) {
    throw new Error('The January Active Quest 2027 edition was not found.');
  }

  const badges = await getEventBadgesByMongoEventId(String(event._id), { includeHidden: true, includeInactive: true });
  const plan = badges.map((badge) => ({ badge, art: artworkFor(badge) }));
  console.log(JSON.stringify({
    mode: apply ? 'apply' : 'dry-run',
    database: mongoose.connection.host,
    eventId: String(event._id),
    badges: plan.map(({ badge, art }) => ({ code: badge.badgeCode, art, previous: badge.imageUrl }))
  }, null, 2));
  if (!apply) return;

  const urls = await repointBadges(event, plan, { slug: CAMPAIGN.slug, directory: ASSET_DIR });
  console.log(JSON.stringify({ updated: plan.length, urls }, null, 2));
}

/** Uploads each piece of art once and points the planned badges at it. */
async function repointBadges(event, plan, { slug, directory }) {
  const urls = {};
  for (const art of new Set(plan.map((item) => item.art))) {
    const buffer = fs.readFileSync(path.join(directory, `${art}.webp`));
    const uploaded = await uploadService.uploadEventBadgeImageToR2({
      userId: event.organizerId,
      label: `${slug}-badge-${art}`,
      file: { buffer, mimetype: 'image/webp', originalname: `${art}.webp`, size: buffer.length }
    });
    urls[art] = uploaded.url;
  }
  for (const { badge, art } of plan) {
    await updateEventBadgeDisplay({
      mongoEventId: String(event._id),
      eventBadgeId: badge.eventBadgeId,
      updates: { imageUrl: urls[art], isVisible: badge.isVisibleOnEventPage, isActive: badge.isActive }
    });
  }
  return urls;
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

module.exports = { artworkFor, repointBadges, main };
