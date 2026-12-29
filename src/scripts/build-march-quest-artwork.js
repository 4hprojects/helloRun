'use strict';

/*
 * Draws the artwork and badges for March Active Quest 2027: a path through pine forest.
 * Layouts come from the January builder; this file holds what March changes.
 *
 *   node src/scripts/build-march-quest-artwork.js                      # artwork
 *   node src/scripts/build-march-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/march-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** A three-tier pine standing on y. */
function pine(x, y, size, fill) {
  const tier = (top, base, half) => `M${x} ${y - size * top} L${x + size * half} ${y - size * base} L${x - size * half} ${y - size * base} Z`;
  return `<path d="${tier(1, 0.55, 0.22)} ${tier(0.75, 0.3, 0.3)} ${tier(0.5, 0.05, 0.38)}" fill="${fill}"/>
    <rect x="${x - size * 0.04}" y="${y - size * 0.06}" width="${size * 0.08}" height="${size * 0.1}" fill="${fill}"/>`;
}

/**
 * A low sun behind two rows of pines and a path into the trees. Tree sizes follow a fixed
 * pattern so every build is identical.
 */
function forest({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Trees stay right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  const row = (count, lift, scale, fill, shift) => Array.from({ length: count }, (_, i) => {
    const x = from + ((i + shift) / count) * (width - from);
    if (Math.abs(x - cx) < r * 0.3) return '';
    return pine(Math.round(x), Math.round(horizon + depth * lift), r * (scale + (i % 3) * 0.14), fill);
  }).join('');
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <circle cx="${cx}" cy="${horizon - r * 0.35}" r="${r * 0.62}" fill="url(#sun)"/>
    ${row(11, 0.08, 0.7, colors.dusk, 0.5)}
    <rect x="0" y="${horizon + depth * 0.06}" width="${width}" height="${height - horizon - depth * 0.06}" fill="${colors.ridge}"/>
    <path d="M${cx - r * 0.05} ${horizon + depth * 0.06} C ${cx + r * 0.9} ${horizon + depth * 0.4} ${cx - r * 1.1} ${horizon + depth * 0.6} ${cx - r * 0.75} ${height}
      L ${cx + r * 0.75} ${height} C ${cx - r * 0.45} ${horizon + depth * 0.6} ${cx + r * 1.15} ${horizon + depth * 0.4} ${cx + r * 0.05} ${horizon + depth * 0.06} Z" fill="${colors.gold}"/>
    ${row(6, 0.55, 0.85, colors.navy, 0.3)}`;
}

const MARCH = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'MARCH',
  dates: 'MARCH 1–31, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#0f2418', dusk: '#3f7a52', ridge: '#1f4a32', amber: '#f2b84b', gold: '#d9ecc0', ember: '#b5651d', white: '#ffffff'
  }),
  scene: forest,
  wideHeroInset: 850
});

const MARCH_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'MARCH 2027',
  ramp: { dark: [12, 34, 22], light: [132, 184, 112] },
  fill: '#0f2418',
  stroke: '#f2b84b',
  text: '#edf7e4'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: MARCH });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: MARCH_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { MARCH, MARCH_BADGES, main };
