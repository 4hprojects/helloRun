'use strict';

/*
 * Draws the artwork and badges for December Active Quest 2027: mountains, pine woods, sea and a winding road under a golden moon. Layouts come from the January
 * builder; this file holds what December changes.
 *
 *   node src/scripts/build-december-quest-2027-artwork.js                      # artwork
 *   node src/scripts/build-december-quest-2027-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/december-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: mountains, pine woods, sea and a winding road under a golden moon. */
function scene({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  // One landscape made of the year's: mountains, pine woods, sea and a road home under a gold moon.
  const stars = [[-0.95, 1.12], [-0.8, 1.35], [0.02, 1.38], [0.28, 1.2], [1.02, 1.3], [1.22, 0.92], [-0.9, 0.86], [1.38, 0.55]]
    .map(([x, y], i) => `<circle cx="${cx + r * x}" cy="${horizon - r * y}" r="${r * (i % 3 ? 0.02 : 0.032)}" fill="${colors.gold}"/>`).join('');
  const peak = (x, h, w, fill) => `<path d="M ${cx + r * (x - w)} ${horizon} L ${cx + r * x} ${horizon - r * h} L ${cx + r * (x + w)} ${horizon} Z" fill="${fill}"/>
    <path d="M ${cx + r * (x - w * 0.22)} ${horizon - r * h * 0.78} L ${cx + r * x} ${horizon - r * h} L ${cx + r * (x + w * 0.22)} ${horizon - r * h * 0.78} L ${cx + r * x} ${horizon - r * h * 0.82} Z" fill="${colors.gold}"/>`;
  const pine = (x, h) => `<path d="M ${cx + r * x} ${horizon - r * h} L ${cx + r * (x + h * 0.3)} ${horizon} L ${cx + r * (x - h * 0.3)} ${horizon} Z" fill="${colors.ember}"/>`;
  const waves = [0.1, 0.22, 0.36].map((k, i) => `<path d="M ${cx + r * (0.2 + i * 0.08)} ${horizon + r * k} q ${r * 0.14} ${-r * 0.08} ${r * 0.28} 0 t ${r * 0.28} 0 t ${r * 0.28} 0" fill="none" stroke="${colors.amber}" stroke-width="${r * 0.035}" stroke-linecap="round"/>`).join('');
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    ${stars}
    <circle cx="${cx + r * 0.62}" cy="${horizon - r * 1.2}" r="${r * 0.24}" fill="url(#sun)"/>
    ${peak(-0.45, 1.3, 0.85, colors.dusk)}${peak(0.3, 0.95, 0.75, colors.ridge)}
    <rect x="0" y="${horizon}" width="${width}" height="${depth}" fill="${colors.navy}"/>
    ${pine(-1.22, 0.52)}${pine(-1.0, 0.72)}${pine(-0.76, 0.46)}
    <path d="M ${cx - r * 0.06} ${horizon} C ${cx + r * 0.2} ${horizon + r * 0.24} ${cx - r * 0.7} ${horizon + r * 0.28} ${cx - r * 0.62} ${horizon + r * 0.66} L ${cx - r * 0.06} ${horizon + r * 0.66} C ${cx - r * 0.3} ${horizon + r * 0.32} ${cx + r * 0.4} ${horizon + r * 0.28} ${cx + r * 0.06} ${horizon} Z" fill="${colors.amber}"/>
    ${waves}
    <path d="M ${cx - r * 1.45} ${horizon} h ${r * 2.9}" stroke="${colors.gold}" stroke-width="${r * 0.025}" stroke-linecap="round"/>`;
}

const DECEMBER = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'DECEMBER',
  dates: 'DECEMBER 1–31, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#0b1440', dusk: '#2c3f8f', ridge: '#1f5f86', amber: '#f2c65a', gold: '#fff5d8', ember: '#1c6b5c', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 880,
  wideHeroScale: 0.75
});

const DECEMBER_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'DECEMBER 2027',
  ramp: { dark: [11, 20, 64], light: [201, 153, 46] },
  fill: '#0b1440',
  stroke: '#f2c65a',
  text: '#fff5d8'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: DECEMBER });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: DECEMBER_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { DECEMBER, DECEMBER_BADGES, main };
