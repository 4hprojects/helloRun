const { getPostgresClient } = require('../db/postgres');
const logger = require('../utils/logger');
const { upsertBadgeDefinition } = require('./badge-definition.service');
const { resolveAppUserId } = require('./event-badge.service');
const { logBadgeAudit } = require('./badge-audit.service');
const { notifyBadgeEarned } = require('./badge-notification.service');

const COMMUNITY_BADGE = Object.freeze({
  badgeCode: 'hellorun-community',
  name: 'HelloRun Community',
  description: 'Joined the HelloRun running community.',
  badgeScope: 'global',
  badgeType: 'community',
  requirementType: 'community_joined',
  points: 0,
  visibilityState: 'revealed',
  emailNotificationLevel: 'none',
  isAutoCreated: true
});

// HelloRun cannot verify a social follow, so this badge is self-confirmed. It carries no
// points or monetary value, and must stay that way: Meta restricts rewards for follows.
async function claimCommunityBadge(mongoUserId, dependencies = {}) {
  if (!process.env.DATABASE_URL && !dependencies.sql) {
    throw new Error('DATABASE_URL is not configured.');
  }
  const sql = dependencies.sql || getPostgresClient();
  const resolveUser = dependencies.resolveAppUserId || resolveAppUserId;
  const upsertDefinition = dependencies.upsertBadgeDefinition || upsertBadgeDefinition;
  const audit = dependencies.logBadgeAudit || logBadgeAudit;
  const notify = dependencies.notifyBadgeEarned || notifyBadgeEarned;

  // The upsert resets is_active, so calling it for an existing definition would undo an
  // admin deactivation.
  const definitions = await sql`
    SELECT * FROM badge_definitions WHERE badge_code = ${COMMUNITY_BADGE.badgeCode} LIMIT 1
  `;
  const definition = definitions[0] || await upsertDefinition(COMMUNITY_BADGE, { sql });
  if (!definition) throw new Error('Community badge definition could not be created.');

  const runnerUserId = await resolveUser(mongoUserId, { sql });
  if (!runnerUserId) throw new Error('Runner has no PostgreSQL account record.');

  const existing = await findAwards({ sql, runnerUserId, definition });
  const verified = existing.find((row) => row.verification_status === 'verified');
  if (verified) return { status: 'already_awarded', userBadgeId: String(verified.id) };
  if (existing.length || definition.is_active === false) return { status: 'unavailable', userBadgeId: '' };

  const inserted = await sql`
    INSERT INTO user_badges (
      runner_user_id, badge_definition_id, mongo_user_id, verification_status, source
    ) VALUES (
      ${runnerUserId}, ${definition.id}, ${String(mongoUserId)}, 'verified', 'system_auto_award'
    )
    ON CONFLICT DO NOTHING
    RETURNING *
  `;
  const award = inserted[0];
  if (!award) {
    // A simultaneous claim won the insert.
    const winner = (await findAwards({ sql, runnerUserId, definition }))
      .find((row) => row.verification_status === 'verified');
    if (!winner) throw new Error('Community badge could not be awarded.');
    return { status: 'already_awarded', userBadgeId: String(winner.id) };
  }

  // The badge is already stored, so a failure here must not fail the claim.
  try {
    await audit({
      badgeDefinitionId: definition.id,
      userBadgeId: award.id,
      runnerUserId,
      action: 'badge_awarded',
      metadata: { selfConfirmed: true }
    }, { sql });
  } catch (error) {
    logger.error('Community badge audit error:', error);
  }
  try {
    await notify(String(mongoUserId), { ...definition, ...award, user_badge_id: award.id });
  } catch (error) {
    logger.error('Community badge notification error:', error);
  }

  return { status: 'awarded', userBadgeId: String(award.id) };
}

function findAwards({ sql, runnerUserId, definition }) {
  return sql`
    SELECT id, verification_status
    FROM user_badges
    WHERE runner_user_id = ${runnerUserId}
      AND badge_definition_id = ${definition.id}
      AND event_core_id IS NULL
  `;
}

module.exports = { COMMUNITY_BADGE, claimCommunityBadge };
