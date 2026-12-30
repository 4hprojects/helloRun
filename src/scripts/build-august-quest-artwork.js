'use strict';

/*
 * Draws the artwork and badges for August Active Quest 2027: old town houses with tiled roofs beside a stone street. Layouts come from the January
 * builder; this file holds what August changes.
 *
 *   node src/scripts/build-august-quest-artwork.js                      # artwork
 *   node src/scripts/build-august-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/august-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: old town houses with tiled roofs beside a stone street. */
function scene({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  const base = horizon + depth * 0.14;
  // A stone ground floor, a cream upper floor with sliding-window grids and a tiled roof.
  const house = (x, w, h) => {
    const upper = base - h;
    const windows = [0.2, 0.5, 0.8].map((k) => {
      const wx = x - w / 2 + w * k - w * 0.1;
      const wy = upper + h * 0.1;
      return `<rect x="${wx}" y="${wy}" width="${w * 0.2}" height="${h * 0.34}" fill="${colors.navy}"/><path d="M ${wx + w * 0.1} ${wy} v ${h * 0.34} M ${wx} ${wy + h * 0.11} h ${w * 0.2} M ${wx} ${wy + h * 0.23} h ${w * 0.2}" stroke="${colors.amber}" stroke-width="${r * 0.012}"/>`;
    }).join('');
    const door = `<path d="M ${x - w * 0.12} ${base} v ${-h * 0.26} a ${w * 0.12} ${w * 0.12} 0 0 1 ${w * 0.24} 0 v ${h * 0.26} Z" fill="${colors.navy}"/>`;
    return `<rect x="${x - w / 2}" y="${upper}" width="${w}" height="${h * 0.52}" fill="${colors.gold}"/>
      <rect x="${x - w / 2}" y="${upper + h * 0.52}" width="${w}" height="${h * 0.48}" fill="${colors.ridge}"/>
      <rect x="${x - w * 0.54}" y="${upper + h * 0.5}" width="${w * 1.08}" height="${h * 0.05}" fill="${colors.navy}"/>
      <path d="M ${x - w * 0.6} ${upper} L ${x - w * 0.34} ${upper - h * 0.34} H ${x + w * 0.34} L ${x + w * 0.6} ${upper} Z" fill="${colors.ember}"/>
      ${windows}${door}`;
  };
  const stones = [0.3, 0.42, 0.56, 0.72, 0.9].map((k, i) => {
    const y = horizon + depth * k;
    const half = r * (0.1 + i * 0.07);
    return `<path d="M ${cx - r * 0.1 - half} ${y} h ${half * 2}" stroke="${colors.amber}" stroke-width="${r * 0.04}" stroke-linecap="round" stroke-dasharray="${r * 0.09} ${r * 0.08}"/>`;
  }).join('');
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <circle cx="${cx - r * 0.2}" cy="${horizon - r * 0.7}" r="${r * 0.5}" fill="url(#sun)"/>
    <rect x="0" y="${horizon}" width="${width}" height="${depth}" fill="${colors.navy}"/>
    ${house(cx - r * 0.85, r * 0.62, r * 0.66)}${house(cx + r * 0.6, r * 0.6, r * 0.72)}${house(cx - r * 0.12, r * 0.74, r * 0.9)}
    <rect x="${Math.max(from, cx - r * 1.35)}" y="${base}" width="${r * (from > 0 ? 2.4 : 2.6)}" height="${r * 0.06}" fill="${colors.dusk}"/>
    ${from > 0 ? stones : ''}`;
}

const AUGUST = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'AUGUST',
  dates: 'AUGUST 1–31, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#3a1a14', dusk: '#a04c33', ridge: '#c26b45', amber: '#ffd9a0', gold: '#fff1dc', ember: '#8e2f20', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 850
});

const AUGUST_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'AUGUST 2027',
  ramp: { dark: [58, 26, 20], light: [200, 112, 74] },
  fill: '#3a1a14',
  stroke: '#ffd9a0',
  text: '#fff4e2'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: AUGUST });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: AUGUST_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { AUGUST, AUGUST_BADGES, main };
