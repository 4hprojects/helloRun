require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Generates and publishes February Active Quest 2027. Safe to run again.
 *
 *   node src/scripts/create-february-active-quest.js              # dry run
 *   node src/scripts/create-february-active-quest.js --apply      # write
 *   ... --no-media   skips R2 uploads (isolated stacks without object storage)
 *
 * HELLORUN_ADMIN_EMAIL names the full admin who generates and approves the edition.
 *
 * Badges can only be created for a published event, so the edition gets its artwork, is
 * published, and then gets its badge and certificate art. If that last step fails the event
 * returns to draft, and running again continues from there. Running against a published
 * edition only completes what is missing. Registration keeps the scheduled opening date
 * because the edition is published before it.
 */

const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const CertificateTemplate = require('../models/CertificateTemplate');
const ActiveQuestSeries = require('../models/ActiveQuestSeries');
const { closePostgresClient } = require('../db/postgres');
const { generateActiveQuestEdition } = require('../services/active-quest-generator.service');
const { publishEvent } = require('../services/event-approval.service');
const { recordCriticalAuditEventInBackground } = require('../services/critical-audit.service');
const {
  generateDefaultEventBadges,
  getEventBadgesByMongoEventId,
  buildDefaultEventBadges
} = require('../services/event-badge.service');
const { CAMPAIGN, isFebruaryActiveQuestEdition } = require('../content/events/february-active-quest-2027');
const { resolveAdmin } = require('./create-kickstart-run');
const { readAssets, replaceArtwork } = require('./update-january-quest-artwork');
const { artworkFor, repointBadges } = require('./update-january-quest-badges');
const { applyDesign } = require('./update-january-quest-certificate');

const ASSET_DIR = path.resolve(__dirname, '../../docs/campaigns', CAMPAIGN.slug);
const BADGE_DIR = path.join(ASSET_DIR, 'badges');

const DESIGN = Object.freeze({
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified as progress grew through the month.',
  primaryColor: '#2A1238',
  accentColor: '#D6336C',
  secondaryAccentColor: '#5B3475'
});

const artUrlMarker = `${CAMPAIGN.slug}-badge-`;

async function ensureCertificate(event) {
  const template = await CertificateTemplate.findOne({ eventId: event._id, status: 'active' });
  if (!template) throw new Error('The edition has no active certificate template.');
  return template;
}

/** publishEvent starts badge creation in the background. Waiting avoids creating them twice. */
async function waitForBadges(event, { attempts = 30, delayMs = 1000 } = {}) {
  const expected = buildDefaultEventBadges(event).length;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const badges = await getEventBadgesByMongoEventId(String(event._id), { includeHidden: true, includeInactive: true });
    if (badges.length >= expected) return;
    await new Promise((resolve) => { setTimeout(resolve, delayMs); });
  }
}

async function ensureRewards(event, admin, { noMedia }) {
  await generateDefaultEventBadges(event, { performedBy: admin._id });
  const options = { includeHidden: true, includeInactive: true };
  let badges = await getEventBadgesByMongoEventId(String(event._id), options);
  const linked = new Set(badges.map((badge) => badge.badgeCode));
  const missing = buildDefaultEventBadges(event).map((badge) => badge.badgeCode).filter((code) => !linked.has(code));
  if (missing.length) throw new Error(`Missing event badges: ${missing.join(', ')}`);

  const template = await ensureCertificate(event);
  if (noMedia) return { badges: badges.length, certificateTemplate: String(template._id) };

  const stale = badges.filter((badge) => !badge.imageUrl?.includes(artUrlMarker));
  if (stale.length) {
    const plan = stale.map((badge) => ({ badge, art: artworkFor(badge) }));
    await repointBadges(event, plan, { slug: CAMPAIGN.slug, directory: BADGE_DIR });
    badges = await getEventBadgesByMongoEventId(String(event._id), options);
  }
  if (badges.some((badge) => !badge.imageUrl?.includes(artUrlMarker))) {
    throw new Error('A badge is still missing the February artwork.');
  }

  const badgeUrl = badges.find((badge) => badge.badgeType === 'finisher')?.imageUrl;
  if (template.assets.eventArtworkUrl !== event.heroPhoto?.wideUrl || template.assets.eventLogoUrl !== badgeUrl) {
    await applyDesign(template, { artworkUrl: event.heroPhoto?.wideUrl, badgeUrl }, DESIGN);
  }
  return { badges: badges.length, certificateTemplate: String(template._id) };
}

function summarize(event) {
  return {
    eventId: String(event._id),
    title: event.title,
    status: event.status,
    registrationOpenAt: event.registrationOpenAt,
    registrationCloseAt: event.registrationCloseAt,
    eventStartAt: event.eventStartAt,
    eventEndAt: event.eventEndAt,
    finalSubmissionDeadlineAt: event.finalSubmissionDeadlineAt,
    categories: event.raceDistances,
    excludeFromSitemap: event.excludeFromSitemap
  };
}

async function main(argv = process.argv) {
  const apply = argv.includes('--apply');
  const noMedia = argv.includes('--no-media');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  // Badges live in PostgreSQL; without it the event would publish with none.
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

  // Checked before any write, so a missing file cannot leave a half-prepared edition.
  const files = noMedia ? null : readAssets(ASSET_DIR, CAMPAIGN.slug);
  if (!noMedia) fs.accessSync(path.join(BADGE_DIR, 'edition.webp'));

  // autoIndex off: a dry run must not write anything, indexes included.
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const report = (data) => console.log(JSON.stringify({
    mode: apply ? 'apply' : 'dry-run', database: mongoose.connection.host, ...data
  }, null, 2));
  const admin = await resolveAdmin();
  let event = await Event.findOne({ slug: CAMPAIGN.slug });
  if (event && (!isFebruaryActiveQuestEdition(event) || event.isDeleted)) {
    throw new Error('The event using the February slug is not the February Active Quest 2027 edition.');
  }

  if (!apply) {
    const series = await ActiveQuestSeries.findOne({ key: 'active-quest' });
    report({
      admin: admin.email,
      seriesActive: series?.isActive === true,
      seriesEnabled: series?.featureFlags?.activeQuestSeriesEnabled === true,
      draftGenerationEnabled: series?.featureFlags?.activeQuestDraftGenerationEnabled === true,
      existing: event ? summarize(event) : null,
      mutation: false
    });
    return;
  }

  if (!event) {
    await generateActiveQuestEdition({ seriesKey: 'active-quest', year: 2027, month: 2, requestedBy: admin });
    event = await Event.findOne({ slug: CAMPAIGN.slug });
  }
  if (event.status === 'published') {
    report({ alreadyPublished: true, ...summarize(event), ...await ensureRewards(event, admin, { noMedia }) });
    return;
  }
  if (event.status !== 'draft' && event.status !== 'pending_review') {
    throw new Error(`The edition is ${event.status}; publish it from the admin screen.`);
  }

  if (files && !event.heroPhoto?.wideUrl) {
    await replaceArtwork(event, files, undefined, isFebruaryActiveQuestEdition);
  }
  // Fails before publication if the generator could not create the template.
  await ensureCertificate(event);

  event.seoTitle = CAMPAIGN.seoTitle;
  event.metaDescription = CAMPAIGN.metaDescription;
  if (event.status === 'draft') {
    event.status = 'pending_review';
    event.submittedForReviewAt = new Date();
    await event.save();
    recordCriticalAuditEventInBackground({
      actorMongoUserId: admin._id,
      action: 'event.submitted_for_review',
      targetType: 'event',
      targetId: String(event._id),
      statusFrom: 'draft',
      statusTo: 'pending_review',
      notes: 'February Active Quest 2027 submitted by the publish command.',
      occurredAt: event.submittedForReviewAt
    });
  }
  event.excludeFromSitemap = false;
  await publishEvent(event, { approvalSource: 'admin', actorIsFullAdmin: true, actorUserId: admin._id });
  let rewards;
  try {
    await waitForBadges(event);
    rewards = await ensureRewards(event, admin, { noMedia });
  } catch (error) {
    // save() (not updateOne) so the post-save hook re-syncs the PostgreSQL shadow too.
    event.status = 'draft';
    await event.save().catch(() => {});
    console.error(JSON.stringify({ rolledBackTo: 'draft', eventId: String(event._id), slug: CAMPAIGN.slug }));
    throw error;
  }
  recordCriticalAuditEventInBackground({
    actorMongoUserId: admin._id,
    action: 'event.sitemap_included',
    targetType: 'event',
    targetId: String(event._id),
    statusFrom: 'published',
    statusTo: 'published',
    notes: 'Included in the sitemap at publication.',
    occurredAt: new Date()
  });
  report({ published: true, ...summarize(event), ...rewards });
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error?.stack || error);
      process.exitCode = 1;
    })
    .finally(async () => {
      // Saves, badge generation and audit writes run in the background; let them finish.
      await new Promise((resolve) => { setTimeout(resolve, 5000); });
      await closePostgresClient().catch(() => {});
      if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    });
}

module.exports = { DESIGN, ensureRewards, main };
