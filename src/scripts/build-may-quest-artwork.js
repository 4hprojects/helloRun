'use strict';

/*
 * Draws the artwork and badges for May Active Quest 2027: green islands and a small sailboat on a blue sea. Layouts come from the January
 * builder; this file holds what May changes.
 *
 *   node src/scripts/build-may-quest-artwork.js                      # artwork
 *   node src/scripts/build-may-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/may-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: green islands and a small sailboat on a blue sea. */
function scene({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  const island = (x, lift, size) => {
    const base = horizon + depth * lift;
    const trunk = `M ${x} ${base - size * 0.3} Q ${x + size * 0.05} ${base - size * 0.6} ${x - size * 0.02} ${base - size * 0.82}`;
    const fronds = [-160, -115, -65, -20].map((angle) => (
      `<path d="M ${x - size * 0.02} ${base - size * 0.82} q ${size * 0.18} ${-size * 0.12} ${size * 0.36} 0 q ${-size * 0.2} 0 ${-size * 0.36} 0 Z" fill="${colors.navy}" transform="rotate(${angle} ${x - size * 0.02} ${base - size * 0.82})"/>`
    )).join('');
    return `<path d="M ${x - size} ${base} Q ${x - size * 0.4} ${base - size * 0.55} ${x} ${base - size * 0.34} Q ${x + size * 0.45} ${base - size * 0.45} ${x + size} ${base} Z" fill="${colors.ridge}"/>
      <path d="M ${x - size * 1.05} ${base} Q ${x} ${base + size * 0.14} ${x + size * 1.05} ${base} Z" fill="${colors.amber}"/>
      <path d="${trunk}" fill="none" stroke="${colors.navy}" stroke-width="${size * 0.07}" stroke-linecap="round"/>${fronds}`;
  };
  const ripple = (x, lift, size) => `<path d="M ${x} ${horizon + depth * lift} q ${size / 4} ${-size * 0.08} ${size / 2} 0 t ${size / 2} 0" fill="none" stroke="${colors.gold}" stroke-width="${r * 0.03}" stroke-linecap="round"/>`;
  const boatX = cx - r * 0.55;
  const boatY = horizon + depth * 0.46;
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <circle cx="${cx}" cy="${horizon - r * 0.3}" r="${r * 0.6}" fill="url(#sun)"/>
    <rect x="0" y="${horizon}" width="${width}" height="${depth}" fill="${colors.dusk}"/>
    ${island(cx + r * 0.95, 0.18, r * 0.75)}${island(cx - r * 0.75, 0.12, r * 0.45)}${island(cx + r * 0.2, 0.62, r * 0.6)}
    <path d="M ${boatX - r * 0.26} ${boatY} h ${r * 0.52} l ${-r * 0.1} ${r * 0.12} h ${-r * 0.32} Z" fill="${colors.white}"/>
    <path d="M ${boatX} ${boatY - r * 0.44} L ${boatX + r * 0.24} ${boatY - r * 0.04} H ${boatX} Z" fill="${colors.ember}"/>
    ${ripple(cx - r * 0.2, 0.3, r * 0.6)}${ripple(cx + r * 0.7, 0.45, r * 0.5)}${ripple(Math.max(from, cx - r * 1.1), 0.72, r * 0.5)}`;
}

const MAY = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'MAY',
  dates: 'MAY 1–31, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#07294a', dusk: '#1668a8', ridge: '#1f8a63', amber: '#ffd27a', gold: '#d7efff', ember: '#f0713f', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 850
});

const MAY_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'MAY 2027',
  ramp: { dark: [8, 34, 66], light: [96, 170, 232] },
  fill: '#07294a',
  stroke: '#ffd27a',
  text: '#eef7ff'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: MAY });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: MAY_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { MAY, MAY_BADGES, main };
