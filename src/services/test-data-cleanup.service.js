'use strict';

const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Submission = require('../models/Submission');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const ReviewDecision = require('../models/ReviewDecision');
const PackageUpgrade = require('../models/PackageUpgrade');
const PaymentRecord = require('../models/PaymentRecord');
const EventPromotion = require('../models/EventPromotion');
const EventReminderDelivery = require('../models/EventReminderDelivery');
const CertificateTemplate = require('../models/CertificateTemplate');
// Event-scoped records added after this service was written. Each is keyed on eventId and
// would otherwise be orphaned by an event delete — including through the admin test-data
// purge, not only through a verification probe.
const GuestRegistrationToken = require('../models/GuestRegistrationToken');
const WaitlistEntry = require('../models/WaitlistEntry');
const RegistrationTransfer = require('../models/RegistrationTransfer');
const BibQrToken = require('../models/BibQrToken');
const EventCoOrganizer = require('../models/EventCoOrganizer');
const EventAnnotator = require('../models/EventAnnotator');
const User = require('../models/User');
const { getPostgresClient } = require('../db/postgres');
// Required as a namespace (not destructured) so tests can monkey-patch
// criticalAuditService.recordCriticalAuditEventInBackground without a real Postgres client.
const criticalAuditService = require('./critical-audit.service');

// Postgres tables that reference events_core (directly or via event_core_id/event_id),
// in FK-safe delete order. Mirrors the ordering approach in
// src/scripts/cleanup-smoke-tests.js's POSTGRES_TABLES, but scoped to event linkage
// (isTestData events never carried isSmokeTest/testRunId, so that script's filter
// doesn't reach them).
// `viaEventCoreId: true` means the column holds an events_core.id (uuid); resolve those
// first from the mongo_event_id list. `false` means the column holds a mongo_event_id
// (text) directly.
const POSTGRES_EVENT_TABLES = [
  { table: 'certificate_audit_logs', column: 'event_id', viaEventCoreId: true },
  { table: 'badge_audit_logs', column: 'event_core_id', viaEventCoreId: true },
  { table: 'user_badges', column: 'event_core_id', viaEventCoreId: true },
  { table: 'event_badges', column: 'event_core_id', viaEventCoreId: true },
  { table: 'badge_progress', column: 'event_core_id', viaEventCoreId: true },
  { table: 'onsite_results', column: 'event_core_id', viaEventCoreId: true },
  { table: 'result_imports', column: 'event_core_id', viaEventCoreId: true },
  { table: 'check_ins', column: 'event_core_id', viaEventCoreId: true },
  { table: 'bib_assignments', column: 'event_core_id', viaEventCoreId: true },
  { table: 'race_kits', column: 'event_core_id', viaEventCoreId: true },
  // certificates/submissions_core have no ON DELETE action on event_id (RESTRICT-like),
  // and certificates.submission_id/registration_id are also RESTRICT-like, so they must
  // be gone before submissions_core and registrations are deleted below.
  { table: 'certificates', column: 'event_id', viaEventCoreId: true },
  { table: 'submissions_core', column: 'event_id', viaEventCoreId: true },
  { table: 'rankings', column: 'event_core_id', viaEventCoreId: true },
  // registrations/event_distances/event_categories carry mongo_event_id directly.
  { table: 'registrations', column: 'mongo_event_id', viaEventCoreId: false },
  { table: 'event_distances', column: 'mongo_event_id', viaEventCoreId: false },
  { table: 'event_categories', column: 'mongo_event_id', viaEventCoreId: false },
  // Shop rows reference events_core with ON DELETE SET NULL, so the event delete never
  // failed on them — they simply survived, orphaned, with a null event_id and no way left
  // to tell what they belonged to. Their own children (order_items, shop_payments,
  // shop_fulfilment_logs, product_variants, inventory_movements,
  // achievement_merchandise_rules) all cascade, so removing these two is enough.
  { table: 'orders', column: 'event_id', viaEventCoreId: true },
  { table: 'products_core', column: 'event_id', viaEventCoreId: true }
  // events_core itself is deleted last, outside this list, once every table above is clear.
  // `payments` cascades automatically off `registrations` (ON DELETE CASCADE) and needs no
  // explicit row here.
];

function isMissingTableOrColumnError(error) {
  const code = String(error?.code || '');
  return code === '42P01' || code === '42703'; // undefined_table / undefined_column
}

function quoteIdentifier(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

async function deletePostgresRows(tx, table, column, ids) {
  if (!ids.length) return;
  try {
    await tx.unsafe(
      `delete from ${quoteIdentifier(table)} where ${quoteIdentifier(column)} = any($1)`,
      [ids]
    );
  } catch (error) {
    if (isMissingTableOrColumnError(error)) return;
    throw error;
  }
}

// Removes every Postgres shadow row tied to the given Mongo event IDs, in one
// transaction, before any MongoDB deletion happens — if this fails, nothing is deleted
// anywhere, so we never end up with Postgres rows referencing an Event that Mongo has
// already forgotten.
async function purgePostgresShadowData(mongoEventIds, options = {}) {
  if (!mongoEventIds.length) return;
  const sql = options.sql || getPostgresClient();

  await sql.begin(async (tx) => {
    let eventCoreIds = [];
    try {
      const rows = await tx.unsafe(
        'select id from events_core where mongo_event_id = any($1)',
        [mongoEventIds]
      );
      eventCoreIds = rows.map((row) => row.id);
    } catch (error) {
      if (!isMissingTableOrColumnError(error)) throw error;
    }

    for (const { table, column, viaEventCoreId } of POSTGRES_EVENT_TABLES) {
      const ids = viaEventCoreId ? eventCoreIds : mongoEventIds;
      await deletePostgresRows(tx, table, column, ids);
    }

    await deletePostgresRows(tx, 'events_core', 'id', eventCoreIds);
  });
}

async function getTestDataEventIds() {
  const events = await Event.find({ isTestData: true }).select('_id').lean();
  return events.map((event) => event._id);
}

// Read-only counts for the admin confirmation UI. Mongo-only — these are the numbers an
// admin recognizes; Postgres/Supabase shadow rows are cleaned up transparently as part of
// the same purge and aren't surfaced separately here.
async function getTestDataCounts() {
  const eventIds = await getTestDataEventIds();
  if (!eventIds.length) {
    return {
      events: 0,
      registrations: 0,
      submissions: 0,
      accumulatedSubmissions: 0,
      promotions: 0,
      reminderDeliveries: 0,
      certificateTemplates: 0
    };
  }

  const [registrations, submissions, accumulatedSubmissions, promotions, reminderDeliveries, certificateTemplates] = await Promise.all([
    Registration.countDocuments({ eventId: { $in: eventIds } }),
    Submission.countDocuments({ eventId: { $in: eventIds } }),
    AccumulatedActivitySubmission.countDocuments({ eventId: { $in: eventIds } }),
    EventPromotion.countDocuments({ eventId: { $in: eventIds } }),
    EventReminderDelivery.countDocuments({ eventId: { $in: eventIds } }),
    CertificateTemplate.countDocuments({ eventId: { $in: eventIds } })
  ]);

  return {
    events: eventIds.length,
    registrations,
    submissions,
    accumulatedSubmissions,
    promotions,
    reminderDeliveries,
    certificateTemplates
  };
}

const EMPTY_EVENT_CASCADE_SUMMARY = {
  eventsDeleted: 0,
  registrationsDeleted: 0,
  submissionsDeleted: 0,
  accumulatedSubmissionsDeleted: 0,
  promotionsDeleted: 0,
  reminderDeliveriesDeleted: 0,
  certificateTemplatesDeleted: 0,
  guestTokensDeleted: 0,
  waitlistEntriesDeleted: 0,
  transfersDeleted: 0,
  bibTokensDeleted: 0,
  coOrganizersDeleted: 0
};

// Deletes an explicit list of Events (and everything that hangs off them in MongoDB:
// Registrations, Submissions, AccumulatedActivitySubmissions, EventPromotions,
// GuestRegistrationTokens, WaitlistEntries, RegistrationTransfers, BibQrTokens,
// EventCoOrganizers, EventAnnotators,
// CertificateTemplates, and User.savedEvents references) — Mongo-only, no Postgres.
// Shared by purgeTestData (isTestData-driven) and the test-user purge (organizer-driven,
// see test-user-cleanup.service.js), so both call the same cascade instead of duplicating it.
async function cascadeDeleteEventsMongo(eventIds) {
  if (!eventIds || !eventIds.length) return { ...EMPTY_EVENT_CASCADE_SUMMARY };

  const [
    registrationsResult,
    submissionsResult,
    accumulatedResult,
    promotionsResult,
    reminderDeliveriesResult,
    certTemplatesResult,
    guestTokensResult,
    waitlistResult,
    transfersResult,
    bibTokensResult,
    coOrganizersResult
  ] = await Promise.all([
    Registration.deleteMany({ eventId: { $in: eventIds } }),
    Submission.deleteMany({ eventId: { $in: eventIds } }),
    AccumulatedActivitySubmission.deleteMany({ eventId: { $in: eventIds } }),
    EventPromotion.deleteMany({ eventId: { $in: eventIds } }),
    EventReminderDelivery.deleteMany({ eventId: { $in: eventIds } }),
    CertificateTemplate.deleteMany({ eventId: { $in: eventIds } }),
    GuestRegistrationToken.deleteMany({ eventId: { $in: eventIds } }),
    WaitlistEntry.deleteMany({ eventId: { $in: eventIds } }),
    RegistrationTransfer.deleteMany({ eventId: { $in: eventIds } }),
    BibQrToken.deleteMany({ eventId: { $in: eventIds } }),
    EventCoOrganizer.deleteMany({ eventId: { $in: eventIds } })
  ]);
  // Annotator access and decision history for these events; not counted in the summary.
  await EventAnnotator.deleteMany({ eventId: { $in: eventIds } });
  await ReviewDecision.deleteMany({ eventId: { $in: eventIds } });
  await PackageUpgrade.deleteMany({ eventId: { $in: eventIds } });
  await PaymentRecord.deleteMany({ eventId: { $in: eventIds } });
  await User.updateMany(
    { savedEvents: { $in: eventIds } },
    { $pull: { savedEvents: { $in: eventIds } } }
  );
  const eventsResult = await Event.deleteMany({ _id: { $in: eventIds } });

  return {
    eventsDeleted: eventsResult.deletedCount || 0,
    registrationsDeleted: registrationsResult.deletedCount || 0,
    submissionsDeleted: submissionsResult.deletedCount || 0,
    accumulatedSubmissionsDeleted: accumulatedResult.deletedCount || 0,
    promotionsDeleted: promotionsResult.deletedCount || 0,
    reminderDeliveriesDeleted: reminderDeliveriesResult.deletedCount || 0,
    certificateTemplatesDeleted: certTemplatesResult.deletedCount || 0,
    guestTokensDeleted: guestTokensResult.deletedCount || 0,
    waitlistEntriesDeleted: waitlistResult.deletedCount || 0,
    transfersDeleted: transfersResult.deletedCount || 0,
    bibTokensDeleted: bibTokensResult.deletedCount || 0,
    coOrganizersDeleted: coOrganizersResult.deletedCount || 0
  };
}

// Permanently deletes every Event flagged isTestData plus everything that hangs off it,
// in both MongoDB and the Postgres/Supabase shadow tables. Irreversible.
async function purgeTestData({ actorUserId, ipAddress, userAgent, sql } = {}) {
  const eventIds = await getTestDataEventIds();
  if (!eventIds.length) return { ...EMPTY_EVENT_CASCADE_SUMMARY };

  const mongoEventIds = eventIds.map((id) => String(id));

  // Postgres first and fully transactional: if it fails, abort before any Mongo writes.
  await purgePostgresShadowData(mongoEventIds, { sql });

  const summary = await cascadeDeleteEventsMongo(eventIds);

  criticalAuditService.recordCriticalAuditEventInBackground({
    actorMongoUserId: actorUserId,
    action: 'admin.test_data.purged',
    targetType: 'test_data_purge',
    targetId: 'bulk',
    notes: JSON.stringify(summary),
    ipAddress,
    userAgent,
    occurredAt: new Date()
  });

  return summary;
}

module.exports = {
  getTestDataCounts,
  purgeTestData,
  purgePostgresShadowData,
  cascadeDeleteEventsMongo,
  POSTGRES_EVENT_TABLES
};
