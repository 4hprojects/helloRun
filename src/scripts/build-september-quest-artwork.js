'use strict';

/*
 * Draws the artwork and badges for September Active Quest 2027: a city skyline with lit windows beside a lane. Layouts come from the January
 * builder; this file holds what September changes.
 *
 *   node src/scripts/build-september-quest-artwork.js                      # artwork
 *   node src/scripts/build-september-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/september-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: a city skyline with lit windows beside a lane. */
function scene({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  const base = horizon + depth * 0.14;
  // City blocks with lit windows, a kerb and a lane line.
  const tower = (x, w, h, fill) => {
    const top = base - h;
    const rows = Math.max(3, Math.floor(h / (r * 0.14)));
    let windows = '';
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        if ((row * 3 + col * 5 + Math.round(w)) % 4 === 0) continue;
        windows += `<rect x="${x + w * (0.14 + col * 0.28)}" y="${top + r * 0.07 + row * (h - r * 0.14) / rows}" width="${w * 0.16}" height="${r * 0.055}" fill="${colors.amber}" opacity="0.85"/>`;
      }
    }
    return `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${fill}"/>${windows}`;
  };
  const lane = `<path d="M ${cx - r * 1.1} ${base + r * 0.22} h ${r * 2.1}" stroke="${colors.gold}" stroke-width="${r * 0.035}" stroke-linecap="round" stroke-dasharray="${r * 0.14} ${r * 0.11}"/>`;
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <circle cx="${cx + r * 0.25}" cy="${horizon - r * 0.95}" r="${r * 0.34}" fill="url(#sun)"/>
    <rect x="0" y="${horizon}" width="${width}" height="${depth}" fill="${colors.navy}"/>
    ${tower(cx - r * 1.18, r * 0.36, r * 0.66, colors.ember)}${tower(cx - r * 0.8, r * 0.4, r * 1.14, colors.ridge)}${tower(cx - r * 0.38, r * 0.34, r * 0.82, colors.dusk)}
    ${tower(cx - r * 0.02, r * 0.42, r * 1.38, colors.ember)}${tower(cx + r * 0.42, r * 0.34, r * 0.74, colors.ridge)}${tower(cx + r * 0.78, r * 0.3, r * 1.0, colors.dusk)}
    <rect x="${cx - r * 1.3}" y="${base}" width="${r * 2.5}" height="${r * 0.05}" fill="${colors.amber}"/>
    ${lane}`;
}

const SEPTEMBER = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'SEPTEMBER',
  dates: 'SEPTEMBER 1–30, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#14161c', dusk: '#1f4fa8', ridge: '#2f6fe0', amber: '#7fe0ff', gold: '#eef7ff', ember: '#3a4256', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 850,
  wideHeroScale: 0.78
});

const SEPTEMBER_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'SEPTEMBER 2027',
  ramp: { dark: [18, 20, 28], light: [36, 92, 196] },
  fill: '#14161c',
  stroke: '#7fe0ff',
  text: '#eef7ff'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: SEPTEMBER });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: SEPTEMBER_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { SEPTEMBER, SEPTEMBER_BADGES, main };
