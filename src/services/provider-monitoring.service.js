'use strict';

/**
 * Counts and ages for the admin integrations page.
 *
 * Aggregates only. Never return a user, athlete, token, receipt id or activity from here:
 * administrators do not need them, and Strava's terms do not allow showing them.
 */

const StravaConnection = require('../models/StravaConnection');
const StravaRevocationJob = require('../models/StravaRevocationJob');
const StravaWebhookEvent = require('../models/StravaWebhookEvent');
const StravaDeletionReceipt = require('../models/StravaDeletionReceipt');
const stravaService = require('./strava.service');
const { getStravaPrivateViewerReadiness } = require('../utils/strava-private-viewer');
const { CAPABILITIES, PROVIDERS } = require('../config/activity-providers');
const { isCapabilityAllowed } = require('./provider-policy.service');

async function countBy(Model, field, names) {
  const rows = await Model.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  const found = new Map(rows.map((row) => [row._id, Number(row.count || 0)]));
  return Object.fromEntries(names.map((name) => [name, found.get(name) || 0]));
}

async function oldestCreatedAt(Model) {
  const row = await Model.findOne({}).sort({ createdAt: 1 }).select('createdAt -_id').lean();
  return row?.createdAt || null;
}

async function getIntegrationHealth({ env = process.env } = {}) {
  const jobStates = ['pending', 'processing', 'failed', 'exhausted'];
  const [connections, revocations, oldestRevocation, webhooks, oldestWebhook, receipts] = await Promise.all([
    countBy(StravaConnection, 'status', ['connected', 'revoked', 'disconnected']),
    countBy(StravaRevocationJob, 'status', jobStates),
    oldestCreatedAt(StravaRevocationJob),
    countBy(StravaWebhookEvent, 'status', jobStates),
    oldestCreatedAt(StravaWebhookEvent),
    countBy(StravaDeletionReceipt, 'remoteRevocationStatus', ['queued', 'completed', 'exhausted', 'manual_action_required', 'not_needed'])
  ]);
  const quota = stravaService.getProviderQuota();
  return {
    providers: Object.values(PROVIDERS).map((provider) => ({
      label: provider.label,
      flag: provider.releaseFlag,
      flagOn: String(env[provider.releaseFlag] || '').trim().toLowerCase() === 'true',
      available: CAPABILITIES.filter((capability) => isCapabilityAllowed(provider.id, capability, { env }))
    })),
    readiness: getStravaPrivateViewerReadiness(env).status,
    subscriptionCheckOn: Boolean(String(env.STRAVA_WEBHOOK_SUBSCRIPTION_ID || '').trim()),
    connections,
    revocations: { ...revocations, oldestAt: oldestRevocation },
    webhooks: { ...webhooks, oldestAt: oldestWebhook },
    receipts,
    needsAttention: receipts.exhausted + receipts.manual_action_required,
    quota: { limits: quota.limits || null, usage: quota.usage || null, observedAt: quota.observedAt || null, backoffUntil: quota.backoffUntil }
  };
}

module.exports = { getIntegrationHealth };
