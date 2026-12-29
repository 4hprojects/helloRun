'use strict';

/*
 * Draws the artwork and badges for February Active Quest 2027: rose and lavender flower
 * gardens. Layouts come from the January builder; this file holds what February changes.
 *
 *   node src/scripts/build-february-quest-artwork.js                      # artwork
 *   node src/scripts/build-february-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/february-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** A five-petal flower. */
function flower(x, y, size, petal, heart) {
  const petals = [0, 72, 144, 216, 288].map((angle) => (
    `<ellipse cx="${x}" cy="${y - size * 0.55}" rx="${size * 0.36}" ry="${size * 0.55}" fill="${petal}" transform="rotate(${angle} ${x} ${y})"/>`
  )).join('');
  return `${petals}<circle cx="${x}" cy="${y}" r="${size * 0.24}" fill="${heart}"/>`;
}

/**
 * A large bloom rising where January had its sun, over rounded garden rows with a path
 * toward it. Flower positions are a fixed pattern so every build is identical.
 */
function garden({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  const ring = (count, radius, rx, ry, fill, turn) => Array.from({ length: count }, (_, i) => {
    const angle = turn + (i / count) * 360;
    return `<ellipse cx="${cx}" cy="${horizon - radius}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${angle} ${cx} ${horizon})"/>`;
  }).join('');
  const row = (lift, fill) => {
    const step = width / 4;
    let d = `M0 ${horizon + depth * lift}`;
    for (let i = 0; i < 4; i += 1) d += ` q ${step / 2} ${-r * 0.3} ${step} 0`;
    return `<path d="${d} L ${width} ${height} L 0 ${height} Z" fill="${fill}"/>`;
  };
  const petals = [colors.amber, colors.gold, colors.ember];
  const blooms = Array.from({ length: 34 }, (_, i) => {
    const x = ((i * 137) % 1000) / 1000 * width;
    const y = horizon + depth * (0.2 + (((i * 61) % 100) / 100) * 0.75);
    // Keep flowers out from behind the text: left side of wide layouts, lockup corner of tall ones.
    const behindText = width > height ? x < cx - r * 1.3 : x < width * 0.4 && y > height * 0.88;
    if (behindText) return '';
    return flower(x.toFixed(1), y.toFixed(1), r * (0.05 + (i % 3) * 0.018), petals[i % 3], colors.white);
  }).join('');
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    ${ring(12, r * 0.95, r * 0.26, r * 0.62, colors.gold, 0)}
    ${ring(12, r * 0.68, r * 0.25, r * 0.5, colors.amber, 15)}
    <circle cx="${cx}" cy="${horizon}" r="${r * 0.55}" fill="url(#sun)"/>
    ${row(0.12, colors.dusk)}${row(0.4, colors.ridge)}${blooms}
    <path d="M${cx - r * 0.05} ${horizon + depth * 0.14} C ${cx + r * 0.9} ${horizon + depth * 0.4} ${cx - r * 1.1} ${horizon + depth * 0.6} ${cx - r * 0.75} ${height}
      L ${cx + r * 0.75} ${height} C ${cx - r * 0.45} ${horizon + depth * 0.6} ${cx + r * 1.15} ${horizon + depth * 0.4} ${cx + r * 0.05} ${horizon + depth * 0.14} Z" fill="${colors.gold}"/>`;
}

const FEBRUARY = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'FEBRUARY',
  dates: 'FEBRUARY 1–28, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#2a1238', dusk: '#5b3475', ridge: '#43225a', amber: '#ff8fab', gold: '#e5c7ff', ember: '#d6336c', white: '#ffffff'
  }),
  scene: garden,
  wideHeroInset: 850
});

const FEBRUARY_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'FEBRUARY 2027',
  ramp: { dark: [38, 12, 50], light: [180, 136, 214] },
  fill: '#2a1238',
  stroke: '#ff8fab',
  text: '#f6e8ff'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: FEBRUARY });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: FEBRUARY_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { FEBRUARY, FEBRUARY_BADGES, main };
