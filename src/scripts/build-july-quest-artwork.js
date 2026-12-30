'use strict';

/*
 * Draws the artwork and badges for July Active Quest 2027: mountain peaks above clouds, pine trees and a winding trail. Layouts come from the January
 * builder; this file holds what July changes.
 *
 *   node src/scripts/build-july-quest-artwork.js                      # artwork
 *   node src/scripts/build-july-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/july-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: mountain peaks above clouds, pine trees and a winding trail. */
function scene({ width, height, cx, horizon, r, colors }) {
  // The 2000x667 hero draws a smaller scene so the peaks clear the registration card.
  if (height === 667) r *= 0.75;
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  const peak = (x, h, w, fill) => `<path d="M ${x - w} ${horizon + depth * 0.12} L ${x - w * 0.12} ${horizon - h} Q ${x} ${horizon - h - r * 0.08} ${x + w * 0.12} ${horizon - h} L ${x + w} ${horizon + depth * 0.12} Z" fill="${fill}"/>`;
  // Cloud bank lying across the lower slopes.
  const cloud = (x, y, s) => `<g fill="${colors.gold}"><ellipse cx="${x}" cy="${y}" rx="${s}" ry="${s * 0.17}"/><ellipse cx="${x - s * 0.35}" cy="${y - s * 0.1}" rx="${s * 0.4}" ry="${s * 0.18}"/><ellipse cx="${x + s * 0.3}" cy="${y - s * 0.12}" rx="${s * 0.35}" ry="${s * 0.2}"/></g>`;
  const pine = (x, lift, s) => {
    const y = horizon + depth * lift;
    return `<path d="M ${x} ${y - s} L ${x + s * 0.26} ${y - s * 0.55} H ${x + s * 0.12} L ${x + s * 0.34} ${y - s * 0.18} H ${x - s * 0.34} L ${x - s * 0.12} ${y - s * 0.55} H ${x - s * 0.26} Z" fill="${colors.navy}"/><rect x="${x - s * 0.04}" y="${y - s * 0.2}" width="${s * 0.08}" height="${s * 0.2}" fill="${colors.navy}"/>`;
  };
  // On wide layouts a slope rises from the bottom edge, so it has no vertical cut beside the text.
  const slope = (lift, rise, fill) => {
    const y = horizon + depth * lift;
    const span = width - from;
    const left = from > 0
      ? `M ${from} ${height} C ${from + span * 0.08} ${y} ${from + span * 0.14} ${y} ${from + span * 0.24} ${y}`
      : `M 0 ${height} L 0 ${y}`;
    const x = from > 0 ? from + span * 0.24 : 0;
    return `<path d="${left} C ${x + (width - x) * 0.3} ${y - rise} ${x + (width - x) * 0.55} ${y + rise} ${width} ${y - rise * 0.6} L ${width} ${height} Z" fill="${fill}"/>`;
  };
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <circle cx="${cx - r * 0.15}" cy="${horizon - r * 0.75}" r="${r * 0.36}" fill="url(#sun)"/>
    <rect x="0" y="${horizon}" width="${width}" height="${depth}" fill="${colors.navy}"/>
    ${peak(cx - r * 0.75, r * 0.7, r * 0.95, colors.dusk)}${peak(cx + r * 0.6, r * 1.2, r * 1.15, colors.dusk)}${peak(cx + r * 0.05, r * 0.62, r * 0.85, colors.ridge)}
    ${cloud(cx - r * 0.6, horizon + depth * 0.04, r * 0.6)}${cloud(cx + r * 0.75, horizon + depth * 0.07, r * 0.55)}
    ${slope(0.22, r * 0.24, colors.ridge)}${pine(cx + r * 0.95, 0.27, r * 0.6)}${pine(cx + r * 0.68, 0.3, r * 0.42)}${pine(cx - r * 0.65, 0.3, r * 0.38)}
    ${slope(0.58, r * 0.18, colors.navy)}
    <path d="M ${cx - r * 0.1} ${height} C ${cx + r * 0.45} ${horizon + depth * 0.72} ${cx - r * 0.35} ${horizon + depth * 0.48} ${cx + r * 0.15} ${horizon + depth * 0.24}" fill="none" stroke="${colors.amber}" stroke-width="${r * 0.045}" stroke-linecap="round" stroke-dasharray="${r * 0.02} ${r * 0.11}"/>`;
}

const JULY = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'JULY',
  dates: 'JULY 1–31, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#122a2a', dusk: '#47677a', ridge: '#2f6b4f', amber: '#f2c46d', gold: '#e6f0ea', ember: '#d9822b', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 900
});

const JULY_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'JULY 2027',
  ramp: { dark: [18, 42, 42], light: [104, 160, 140] },
  fill: '#122a2a',
  stroke: '#f2c46d',
  text: '#eef7f1'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: JULY });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: JULY_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { JULY, JULY_BADGES, main };
