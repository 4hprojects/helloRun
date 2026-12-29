'use strict';

/**
 * Announcements shown in the runner dashboard hero. The first active entry wins.
 *
 * A fixed announcement needs `id`, `startsAt`, `endsAt` (ISO with +08:00, Manila), `title`,
 * `message`, `href` and `ctaLabel`. An entry whose wording follows the calendar uses
 * `build(now)` instead and returns null when it has nothing to say.
 * `requires` names a context flag that must be true.
 */
const { announcementForDate } = require('../services/year-in-motion-announcement-window');

const ANNOUNCEMENTS = Object.freeze([
  {
    id: 'year-in-motion',
    requires: 'yearInMotionEnabled',
    build(now) {
      const current = announcementForDate(now);
      return current && {
        title: current.title,
        message: 'See your approved activity and create a summary image to share.',
        href: current.href,
        ctaLabel: 'Create my summary'
      };
    }
  }
]);

function isWithinWindow({ startsAt, endsAt }, now) {
  return (!startsAt || now >= new Date(startsAt)) && (!endsAt || now <= new Date(endsAt));
}

function getActiveAnnouncement({ now = new Date(), announcements = ANNOUNCEMENTS, ...context } = {}) {
  for (const entry of announcements) {
    if (entry.requires && context[entry.requires] !== true) continue;
    if (!isWithinWindow(entry, now)) continue;
    const content = entry.build ? entry.build(now) : entry;
    if (!content) continue;
    const { title, message, href, ctaLabel } = content;
    return { id: entry.id, title, message, href, ctaLabel };
  }
  return null;
}

module.exports = { getActiveAnnouncement };
