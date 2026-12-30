'use strict';

/*
 * Draws the artwork and badges for June Active Quest 2027: a sunrise behind a heritage bell tower and rolling hills. Layouts come from the January
 * builder; this file holds what June changes.
 *
 *   node src/scripts/build-june-quest-artwork.js                      # artwork
 *   node src/scripts/build-june-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/june-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: a sunrise behind a heritage bell tower and rolling hills. */
function scene({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  const rays = Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI + (Math.PI * (i + 0.5)) / 11;
    const y0 = horizon - r * 0.1;
    return `<line x1="${cx + Math.cos(a) * r * 0.9}" y1="${y0 + Math.sin(a) * r * 0.9}" x2="${cx + Math.cos(a) * r * 1.3}" y2="${y0 + Math.sin(a) * r * 1.3}" stroke="${colors.amber}" stroke-width="${r * 0.055}" stroke-linecap="round"/>`;
  }).join('');
  const tx = cx + r * 0.62;
  const tw = r * 0.42;
  const tower = `<rect x="${tx - tw * 0.65}" y="${horizon - r * 0.2}" width="${tw * 1.3}" height="${r * 0.3}" fill="${colors.navy}"/>
    <rect x="${tx - tw / 2}" y="${horizon - r * 0.95}" width="${tw}" height="${r * 0.8}" fill="${colors.navy}"/>
    <rect x="${tx - tw * 0.6}" y="${horizon - r * 1.0}" width="${tw * 1.2}" height="${r * 0.08}" fill="${colors.navy}"/>
    <path d="M ${tx - tw * 0.4} ${horizon - r} Q ${tx} ${horizon - r * 1.45} ${tx + tw * 0.4} ${horizon - r} Z" fill="${colors.navy}"/>
    <rect x="${tx - r * 0.02}" y="${horizon - r * 1.38}" width="${r * 0.04}" height="${r * 0.18}" fill="${colors.navy}"/>
    <path d="M ${tx - tw * 0.22} ${horizon - r * 0.56} v ${-r * 0.18} a ${tw * 0.22} ${tw * 0.22} 0 0 1 ${tw * 0.44} 0 v ${r * 0.18} Z" fill="${colors.amber}"/>
    <path d="M ${tx - tw * 0.11} ${horizon - r * 0.58} q ${tw * 0.02} ${-r * 0.16} ${tw * 0.11} ${-r * 0.16} q ${tw * 0.09} 0 ${tw * 0.11} ${r * 0.16} Z" fill="${colors.navy}"/>`;
  // On wide layouts a hill rises from the bottom edge, so it has no vertical cut beside the text.
  const hill = (lift, rise, fill) => {
    const y = horizon + depth * lift;
    const span = width - from;
    const left = from > 0
      ? `M ${from} ${height} C ${from + span * 0.08} ${y} ${from + span * 0.14} ${y} ${from + span * 0.24} ${y}`
      : `M 0 ${height} L 0 ${y}`;
    const x = from > 0 ? from + span * 0.24 : 0;
    return `<path d="${left} C ${x + (width - x) * 0.3} ${y - rise} ${x + (width - x) * 0.55} ${y + rise} ${width} ${y - rise * 0.6} L ${width} ${height} Z" fill="${fill}"/>`;
  };
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    ${rays}<circle cx="${cx}" cy="${horizon - r * 0.1}" r="${r * 0.68}" fill="url(#sun)"/>
    <rect x="0" y="${horizon}" width="${width}" height="${depth}" fill="${colors.navy}"/>
    ${hill(0.04, r * 0.22, colors.dusk)}${tower}${hill(0.28, r * 0.2, colors.ridge)}${hill(0.6, r * 0.16, colors.navy)}
    <path d="M ${cx - r * 0.05} ${height} C ${cx + r * 0.5} ${horizon + depth * 0.7} ${cx - r * 0.3} ${horizon + depth * 0.45} ${tx} ${horizon + depth * 0.12}" fill="none" stroke="${colors.gold}" stroke-width="${r * 0.04}" stroke-linecap="round" stroke-dasharray="${r * 0.02} ${r * 0.11}"/>`;
}

const JUNE = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'JUNE',
  dates: 'JUNE 1–30, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#0b1f4d', dusk: '#24489c', ridge: '#b8232f', amber: '#ffd24a', gold: '#fff0bd', ember: '#d62839', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 850
});

const JUNE_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'JUNE 2027',
  ramp: { dark: [11, 31, 77], light: [92, 128, 214] },
  fill: '#0b1f4d',
  stroke: '#ffd24a',
  text: '#fff7dc'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: JUNE });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: JUNE_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { JUNE, JUNE_BADGES, main };
