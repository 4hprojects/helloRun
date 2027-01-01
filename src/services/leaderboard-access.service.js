'use strict';

const Registration = require('../models/Registration');
const { resolveEventAccess } = require('./event-access.service');

const ENDED_REGISTRATION_STATUSES = ['cancelled', 'refunded'];

/**
 * Who may read an event leaderboard, by its visibility setting.
 * public: anyone. registered_only: registered runners and the event's managers.
 * private_until_published: the event's managers only.
 */
async function canViewLeaderboard({ eventId, visibility, userId, userRole = '' }, deps = {}) {
  if (visibility === 'public') return true;
  if (!userId) return false;
  if (userRole === 'admin') return true;

  const resolveAccess = deps.resolveEventAccess || resolveEventAccess;
  if (await resolveAccess({ eventId, userId, userRole })) return true;
  if (visibility !== 'registered_only') return false;

  const RegistrationModel = deps.Registration || Registration;
  return Boolean(await RegistrationModel.exists({
    eventId,
    userId,
    status: { $nin: ENDED_REGISTRATION_STATUSES }
  }));
}

module.exports = { canViewLeaderboard };
