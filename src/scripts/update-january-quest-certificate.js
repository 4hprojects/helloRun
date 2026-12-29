require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Gives the January Active Quest 2027 certificate template the edition's colours and art.
 *
 *   node src/scripts/update-january-quest-certificate.js            # dry run
 *   node src/scripts/update-january-quest-certificate.js --apply    # write
 *
 * The art is the edition's own hero photo and badge, so run the artwork and badge commands
 * first. Only this event's active template changes. Issued PDFs are not changed. The
 * previous values are printed for rollback.
 */

const mongoose = require('mongoose');
const Event = require('../models/Event');
const CertificateTemplate = require('../models/CertificateTemplate');
const { closePostgresClient } = require('../db/postgres');
const { updateTemplate } = require('../services/certificateTemplate.service');
const { getEventBadgesByMongoEventId } = require('../services/event-badge.service');
const { CAMPAIGN, isJanuaryActiveQuestEdition } = require('../content/events/january-active-quest-2027');

const DESIGN = Object.freeze({
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, the first challenge of 2027, with {{verifiedDistance}} verified.',
  primaryColor: '#0B1B3A',
  accentColor: '#FFB000',
  secondaryAccentColor: '#1F3566'
});

function snapshot(template) {
  return {
    bodyText: template.content.bodyText,
    primaryColor: template.styleOptions.primaryColor,
    accentColor: template.styleOptions.accentColor,
    secondaryAccentColor: template.styleOptions.secondaryAccentColor,
    eventArtworkUrl: template.assets.eventArtworkUrl,
    eventLogoUrl: template.assets.eventLogoUrl,
    backgroundImageUrl: template.assets.backgroundImageUrl
  };
}

/** Applies the edition design to a template document without saving it. */
async function applyDesign(template, { artworkUrl, badgeUrl }, design = DESIGN) {
  if (!artworkUrl || !badgeUrl) throw new Error('The edition hero photo and badge are required.');
  Object.assign(template.assets, { eventArtworkUrl: artworkUrl, backgroundImageUrl: artworkUrl, eventLogoUrl: badgeUrl });
  return updateTemplate(template, design);
}

async function main(argv = process.argv) {
  const apply = argv.includes('--apply');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const event = await Event.findOne({ slug: CAMPAIGN.slug });
  if (!event || !isJanuaryActiveQuestEdition(event) || event.isDeleted) {
    throw new Error('The January Active Quest 2027 edition was not found.');
  }
  const template = await CertificateTemplate.findOne({ eventId: event._id, status: 'active' });
  if (!template) throw new Error('The edition has no active certificate template.');
  const badges = await getEventBadgesByMongoEventId(String(event._id), { includeHidden: true });
  const badge = badges.find((item) => item.badgeType === 'finisher');
  if (!badge?.imageUrl.includes(CAMPAIGN.slug)) throw new Error('Publish the edition badges first.');

  const previous = snapshot(template);
  const assets = { artworkUrl: event.heroPhoto?.wideUrl, badgeUrl: badge.imageUrl };
  console.log(JSON.stringify({
    mode: apply ? 'apply' : 'dry-run',
    database: mongoose.connection.host,
    templateId: String(template._id),
    previous,
    next: { ...DESIGN, ...assets }
  }, null, 2));
  if (!apply) return;
  await applyDesign(template, assets);
  console.log(JSON.stringify({ updated: snapshot(template) }, null, 2));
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

module.exports = { DESIGN, applyDesign, main };
