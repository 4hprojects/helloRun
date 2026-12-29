'use strict';

/*
 * Draws the artwork and badges for December Active Quest 2026: year-end fireworks in deep
 * teal and gold. Layouts come from the January builder.
 *
 *   node src/scripts/build-december-quest-artwork.js                      # artwork
 *   node src/scripts/build-december-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { SLUG, TAGLINE } = require('../content/events/december-active-quest-2026');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** One firework: rays with a dot at each end, around (x,y). */
function burst(x, y, radius, color, turn) {
  return Array.from({ length: 16 }, (_, i) => {
    const angle = ((i / 16) * 360 + turn) * (Math.PI / 180);
    const length = radius * (i % 2 ? 0.72 : 1);
    const at = (d) => [(x + Math.cos(angle) * d).toFixed(1), (y + Math.sin(angle) * d).toFixed(1)];
    const [x1, y1] = at(radius * 0.26);
    const [x2, y2] = at(length * 0.86);
    const [cx, cy] = at(length);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${radius * 0.055}" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy}" r="${radius * 0.05}" fill="${color}"/>`;
  }).join('');
}

/** Three fireworks over dark hills, with a road running toward them. */
function fireworks({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  const hill = (lift, fill) => `<path d="M0 ${horizon + depth * lift} Q ${width * 0.25} ${horizon + depth * lift - r * 0.45} ${width * 0.5} ${horizon + depth * lift} T ${width} ${horizon + depth * lift - r * 0.1} L ${width} ${height} L 0 ${height} Z" fill="${fill}"/>`;
  return `<circle cx="${cx}" cy="${horizon - r * 0.5}" r="${r * 1.9}" fill="url(#glow)"/>
    ${burst(cx, horizon - r * 0.72, r * 0.95, colors.gold, 0)}
    ${burst(cx - r * 0.86, horizon - r * 0.3, r * 0.42, colors.amber, 11)}
    ${burst(cx + r * 1.15, horizon - r * 0.55, r * 0.62, colors.ember, 6)}
    ${hill(0.1, colors.dusk)}${hill(0.42, colors.ridge)}
    <path d="M${cx - r * 0.05} ${horizon + depth * 0.14} C ${cx + r * 0.9} ${horizon + depth * 0.4} ${cx - r * 1.1} ${horizon + depth * 0.6} ${cx - r * 0.75} ${height}
      L ${cx + r * 0.75} ${height} C ${cx - r * 0.45} ${horizon + depth * 0.6} ${cx + r * 1.15} ${horizon + depth * 0.4} ${cx + r * 0.05} ${horizon + depth * 0.14} Z" fill="${colors.amber}"/>`;
}

const DECEMBER = Object.freeze({
  slug: SLUG,
  month: 'DECEMBER',
  year: '2026',
  dates: 'DECEMBER 1–31, 2026',
  tagline: TAGLINE,
  colors: Object.freeze({
    navy: '#04282e', dusk: '#0d4f57', ridge: '#083a41', amber: '#ffbf3c', gold: '#ffe08a', ember: '#ff8a5c', white: '#ffffff'
  }),
  scene: fireworks,
  wideHeroInset: 850
});

const DECEMBER_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', SLUG, 'badges'),
  label: 'DECEMBER 2026',
  ramp: { dark: [4, 40, 46], light: [110, 200, 196] },
  fill: '#04282e',
  stroke: '#ffbf3c',
  text: '#ffe08a'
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
