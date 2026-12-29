/*
 * Generates and publishes one Active Quest edition. Safe to run again. Each month's command
 * passes its edition: { campaign, month, isEdition, design }.
 *
 *   --apply     writes; without it the command is a dry run
 *   --no-media  skips R2 uploads (isolated stacks without object storage)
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
const { resolveAdmin } = require('./create-kickstart-run');
const { readAssets, replaceArtwork } = require('./update-january-quest-artwork');
const { artworkFor, repointBadges } = require('./update-january-quest-badges');
const { applyDesign } = require('./update-january-quest-certificate');

function editionPaths({ campaign }) {
  const assets = path.resolve(__dirname, '../../docs/campaigns', campaign.slug);
  return { assets, badges: path.join(assets, 'badges'), marker: `${campaign.slug}-badge-` };
}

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

async function ensureRewards(edition, event, admin, { noMedia }) {
  const { campaign, design } = edition;
  const { badges: badgeDirectory, marker } = editionPaths(edition);
  await generateDefaultEventBadges(event, { performedBy: admin._id });
  const options = { includeHidden: true, includeInactive: true };
  let badges = await getEventBadgesByMongoEventId(String(event._id), options);
  const linked = new Set(badges.map((badge) => badge.badgeCode));
  const missing = buildDefaultEventBadges(event).map((badge) => badge.badgeCode).filter((code) => !linked.has(code));
  if (missing.length) throw new Error(`Missing event badges: ${missing.join(', ')}`);

  const template = await ensureCertificate(event);
  if (noMedia) return { badges: badges.length, certificateTemplate: String(template._id) };

  const stale = badges.filter((badge) => !badge.imageUrl?.includes(marker));
  if (stale.length) {
    const plan = stale.map((badge) => ({ badge, art: artworkFor(badge) }));
    await repointBadges(event, plan, { slug: campaign.slug, directory: badgeDirectory });
    badges = await getEventBadgesByMongoEventId(String(event._id), options);
  }
  if (badges.some((badge) => !badge.imageUrl?.includes(marker))) {
    throw new Error(`A badge is still missing the ${campaign.title} artwork.`);
  }

  const badgeUrl = badges.find((badge) => badge.badgeType === 'finisher')?.imageUrl;
  if (template.assets.eventArtworkUrl !== event.heroPhoto?.wideUrl || template.assets.eventLogoUrl !== badgeUrl) {
    await applyDesign(template, { artworkUrl: event.heroPhoto?.wideUrl, badgeUrl }, design);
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

async function main(edition, argv) {
  const { campaign, month, isEdition } = edition;
  const paths = editionPaths(edition);
  const apply = argv.includes('--apply');
  const noMedia = argv.includes('--no-media');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  // Badges live in PostgreSQL; without it the event would publish with none.
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

  // Checked before any write, so a missing file cannot leave a half-prepared edition.
  const files = noMedia ? null : readAssets(paths.assets, campaign.slug);
  if (!noMedia) fs.accessSync(path.join(paths.badges, 'edition.webp'));

  // autoIndex off: a dry run must not write anything, indexes included.
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const report = (data) => console.log(JSON.stringify({
    mode: apply ? 'apply' : 'dry-run', database: mongoose.connection.host, ...data
  }, null, 2));
  const admin = await resolveAdmin();
  let event = await Event.findOne({ slug: campaign.slug });
  if (event && (!isEdition(event) || event.isDeleted)) {
    throw new Error(`The event using the ${campaign.slug} slug is not the ${campaign.title} edition.`);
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
    await generateActiveQuestEdition({ seriesKey: 'active-quest', year: 2027, month, requestedBy: admin });
    event = await Event.findOne({ slug: campaign.slug });
  }
  if (event.status === 'published') {
    report({ alreadyPublished: true, ...summarize(event), ...await ensureRewards(edition, event, admin, { noMedia }) });
    return;
  }
  if (event.status !== 'draft' && event.status !== 'pending_review') {
    throw new Error(`The edition is ${event.status}; publish it from the admin screen.`);
  }

  if (files && !event.heroPhoto?.wideUrl) {
    await replaceArtwork(event, files, undefined, isEdition);
  }
  // Fails before publication if the generator could not create the template.
  await ensureCertificate(event);

  event.seoTitle = campaign.seoTitle;
  event.metaDescription = campaign.metaDescription;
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
      notes: `${campaign.title} submitted by the publish command.`,
      occurredAt: event.submittedForReviewAt
    });
  }
  event.excludeFromSitemap = false;
  await publishEvent(event, { approvalSource: 'admin', actorIsFullAdmin: true, actorUserId: admin._id });
  let rewards;
  try {
    await waitForBadges(event);
    rewards = await ensureRewards(edition, event, admin, { noMedia });
  } catch (error) {
    // save() (not updateOne) so the post-save hook re-syncs the PostgreSQL shadow too.
    event.status = 'draft';
    await event.save().catch(() => {});
    console.error(JSON.stringify({ rolledBackTo: 'draft', eventId: String(event._id), slug: campaign.slug }));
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

/** Runs one edition from the command line, then closes both databases. */
function runEditionCli(edition, argv = process.argv) {
  return main(edition, argv)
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

module.exports = { runEditionCli };
