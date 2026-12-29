'use strict';

/*
 * Draws the artwork and badges for April Active Quest 2027: a sandy beach and turquoise sea at sunrise. Layouts come from the January
 * builder; this file holds what April changes.
 *
 *   node src/scripts/build-april-quest-artwork.js                      # artwork
 *   node src/scripts/build-april-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/april-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: a sandy beach and turquoise sea at sunrise. */
function scene({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  // Tall layouts keep the bottom left dark for the logo.
  const shore = width > height ? from : width * 0.38;
  const sea = `<rect x="0" y="${horizon}" width="${width}" height="${depth * 0.45}" fill="${colors.dusk}"/>`;
  const wave = (lift, fill, shift) => {
    const step = r * 0.9;
    const left = from ? from + shift : -step + shift;
    let d = `M ${left} ${horizon + depth * lift}`;
    for (let x = left; x < width + step; x += step) d += ` q ${step / 2} ${-r * 0.14} ${step} 0`;
    return `<path d="${d}" fill="none" stroke="${fill}" stroke-width="${r * 0.04}" stroke-linecap="round"/>`;
  };
  const palmX = width - r * 0.55;
  const fronds = [-150, -115, -75, -40, -5].map((angle) => (
    `<path d="M ${palmX} ${horizon - r * 0.75} q ${r * 0.28} ${-r * 0.16} ${r * 0.55} ${r * 0.02} q ${-r * 0.3} ${-r * 0.02} ${-r * 0.55} ${-r * 0.02} Z" fill="${colors.navy}" transform="rotate(${angle} ${palmX} ${horizon - r * 0.75})"/>`
  )).join('');
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <circle cx="${cx}" cy="${horizon - r * 0.3}" r="${r * 0.62}" fill="url(#sun)"/>
    ${sea}${wave(0.08, colors.gold, 0)}${wave(0.18, colors.white, r * 0.4)}${wave(0.3, colors.gold, r * 0.2)}
    <path d="M ${shore} ${height} C ${cx - r * 0.6} ${horizon + depth * 0.62} ${cx + r * 0.6} ${horizon + depth * 0.62} ${width} ${horizon + depth * 0.36} L ${width} ${height} Z" fill="${colors.amber}"/>
    <path d="M ${shore + r * 0.7} ${height} C ${cx} ${horizon + depth * 0.76} ${cx + r} ${horizon + depth * 0.82} ${width} ${horizon + depth * 0.6} L ${width} ${height} Z" fill="${colors.gold}"/>
    <path d="M ${palmX + r * 0.18} ${horizon + depth * 0.5} Q ${palmX + r * 0.14} ${horizon - r * 0.3} ${palmX} ${horizon - r * 0.75}" fill="none" stroke="${colors.navy}" stroke-width="${r * 0.08}" stroke-linecap="round"/>
    ${fronds}`;
}

const APRIL = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'APRIL',
  dates: 'APRIL 1–30, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#06303a', dusk: '#14808a', ridge: '#0b5560', amber: '#e8bd77', gold: '#f6e3bd', ember: '#e07a3f', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 850
});

const APRIL_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'APRIL 2027',
  ramp: { dark: [6, 40, 50], light: [90, 190, 190] },
  fill: '#06303a',
  stroke: '#e8bd77',
  text: '#eefaf8'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: APRIL });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: APRIL_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { APRIL, APRIL_BADGES, main };
