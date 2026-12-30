'use strict';

/*
 * Draws the artwork and badges for October Active Quest 2027: broadleaf trees beside a winding trail with two birds. Layouts come from the January
 * builder; this file holds what October changes.
 *
 *   node src/scripts/build-october-quest-artwork.js                      # artwork
 *   node src/scripts/build-october-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/october-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: broadleaf trees beside a winding trail with two birds. */
function scene({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  const base = horizon + depth * 0.14;
  // Broadleaf trees either side of a winding trail, with leaves and two birds.
  const tree = (x, s, fill) => `<rect x="${x - r * 0.035 * s}" y="${base - r * 0.5 * s}" width="${r * 0.07 * s}" height="${r * 0.5 * s}" fill="${colors.ember}"/>
    <circle cx="${x}" cy="${base - r * 0.72 * s}" r="${r * 0.3 * s}" fill="${fill}"/>
    <circle cx="${x - r * 0.2 * s}" cy="${base - r * 0.52 * s}" r="${r * 0.21 * s}" fill="${fill}"/>
    <circle cx="${x + r * 0.2 * s}" cy="${base - r * 0.52 * s}" r="${r * 0.21 * s}" fill="${fill}"/>`;
  const bird = (x, y, s) => `<path d="M ${x - s} ${y - s * 0.4} Q ${x - s * 0.4} ${y - s * 0.7} ${x} ${y} Q ${x + s * 0.4} ${y - s * 0.7} ${x + s} ${y - s * 0.4}" fill="none" stroke="${colors.gold}" stroke-width="${r * 0.025}" stroke-linecap="round"/>`;
  const trail = `<path d="M ${cx - r * 0.02} ${horizon} C ${cx + r * 0.3} ${horizon + (base - horizon) * 0.35} ${cx - r * 0.45} ${horizon + (base - horizon) * 0.65} ${cx - r * 0.3} ${base + r * 0.16} L ${cx + r * 0.22} ${base + r * 0.16} C ${cx - r * 0.05} ${horizon + (base - horizon) * 0.65} ${cx + r * 0.45} ${horizon + (base - horizon) * 0.35} ${cx + r * 0.05} ${horizon} Z" fill="${colors.amber}"/>`;
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <circle cx="${cx}" cy="${horizon - r * 0.55}" r="${r * 0.46}" fill="url(#sun)"/>
    <rect x="0" y="${horizon}" width="${width}" height="${depth}" fill="${colors.navy}"/>
    ${trail}
    ${tree(cx - r * 1.05, 0.85, colors.dusk)}${tree(cx + r * 1.0, 0.95, colors.dusk)}
    ${tree(cx - r * 0.62, 1.2, colors.ridge)}${tree(cx + r * 0.6, 1.1, colors.ridge)}
    ${bird(cx - r * 0.2, horizon - r * 1.15, r * 0.16)}${bird(cx + r * 0.22, horizon - r * 1.35, r * 0.11)}`;
}

const OCTOBER = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'OCTOBER',
  dates: 'OCTOBER 1–31, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#1f2410', dusk: '#4f5f20', ridge: '#77892f', amber: '#e9a466', gold: '#fbeedd', ember: '#8c441c', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 880,
  wideHeroScale: 0.75
});

const OCTOBER_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'OCTOBER 2027',
  ramp: { dark: [34, 40, 16], light: [150, 100, 44] },
  fill: '#1f2410',
  stroke: '#e9a466',
  text: '#fbeedd'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: OCTOBER });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: OCTOBER_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { OCTOBER, OCTOBER_BADGES, main };
