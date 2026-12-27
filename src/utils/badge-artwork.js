'use strict';

// Built-in artwork for the badges HelloRun itself awards, one file per badge code.
// Drawn by src/scripts/build-platform-badges.js.
const PLATFORM_BADGE_CODES = Object.freeze(new Set([
  'hellorun-community',
  'global-distance-5k',
  'global-distance-50k',
  'global-distance-100k',
  'global-distance-500k',
  'global-distance-1000k',
  'active-quest-first-quest',
  'active-quest-triple-quest',
  'active-quest-half-year-quest',
  'active-quest-year-round-quest',
  'active-quest-annual-quest-finisher',
  'organiser-verified',
  'organiser-first-published-event',
  'organiser-first-confirmed-registration',
  'organiser-five-published-events',
  'organiser-hundred-confirmed-registrations'
]));

/** Event artwork first, then the image set on the badge itself, then the built-in artwork. */
function resolveBadgeImageUrl(row = {}) {
  if (row.badge_image_url) return row.badge_image_url;
  if (row.definition_image_url) return row.definition_image_url;
  return PLATFORM_BADGE_CODES.has(row.badge_code) ? `/images/badges/${row.badge_code}.webp` : '';
}

module.exports = { PLATFORM_BADGE_CODES, resolveBadgeImageUrl };
