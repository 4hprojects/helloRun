'use strict';

/*
 * Draws the artwork and badges for November Active Quest 2027: a setting sun between two headlands reflected on water. Layouts come from the January
 * builder; this file holds what November changes.
 *
 *   node src/scripts/build-november-quest-artwork.js                      # artwork
 *   node src/scripts/build-november-quest-artwork.js --badge-source <dir> # also the badges
 */

const path = require('node:path');
const { CAMPAIGN } = require('../content/events/november-active-quest-2027');
const { buildArtwork } = require('./build-january-quest-artwork');
const { buildBadges } = require('./build-january-quest-badges');

const ROOT = path.resolve(__dirname, '../..');

/** The scene below the text: a setting sun between two headlands reflected on water. */
function scene({ width, height, cx, horizon, r, colors }) {
  const depth = height - horizon;
  // Scenery stays right of the text on wide layouts.
  const from = width > height ? cx - r * 1.5 : 0;
  // A setting sun between two headlands, with its reflection broken on the water.
  const headland = (dir, height, reach, fill) => `<path d="M ${cx + dir * r * 1.35} ${horizon} Q ${cx + dir * r * (1.35 - reach * 0.45)} ${horizon - r * height} ${cx + dir * r * (1.35 - reach)} ${horizon} Z" fill="${fill}"/>`;
  const glints = [0.06, 0.13, 0.21, 0.3].map((k, i) => {
    const half = r * (0.5 - i * 0.09);
    return `<path d="M ${cx - half} ${horizon + r * k * 1.3} h ${half * 2}" stroke="${colors.amber}" stroke-width="${r * 0.045}" stroke-linecap="round" stroke-dasharray="${r * 0.22} ${r * 0.08}"/>`;
  }).join('');
  const bird = (x, y, s) => `<path d="M ${x - s} ${y - s * 0.4} Q ${x - s * 0.4} ${y - s * 0.7} ${x} ${y} Q ${x + s * 0.4} ${y - s * 0.7} ${x + s} ${y - s * 0.4}" fill="none" stroke="${colors.gold}" stroke-width="${r * 0.025}" stroke-linecap="round"/>`;
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <path d="M ${cx - r * 0.66} ${horizon} A ${r * 0.66} ${r * 0.66} 0 0 1 ${cx + r * 0.66} ${horizon} Z" fill="url(#sun)"/>
    <rect x="0" y="${horizon}" width="${width}" height="${depth}" fill="${colors.navy}"/>
    ${headland(-1, 0.66, 1.05, colors.dusk)}${headland(-1, 0.42, 0.72, colors.ember)}${headland(1, 0.8, 1.0, colors.dusk)}${headland(1, 0.4, 0.66, colors.ember)}
    <path d="M ${cx - r * 1.35} ${horizon} h ${r * 2.7}" stroke="${colors.gold}" stroke-width="${r * 0.025}" stroke-linecap="round"/>
    ${glints}
    ${bird(cx - r * 0.34, horizon - r * 0.98, r * 0.16)}${bird(cx + r * 0.08, horizon - r * 1.18, r * 0.11)}`;
}

const NOVEMBER = Object.freeze({
  slug: CAMPAIGN.slug,
  month: 'NOVEMBER',
  dates: 'NOVEMBER 1–30, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#241238', dusk: '#5a2a72', ridge: '#c2561f', amber: '#ffb067', gold: '#fff0df', ember: '#8a3552', white: '#ffffff'
  }),
  scene,
  wideHeroInset: 880,
  wideHeroScale: 0.75
});

const NOVEMBER_BADGES = Object.freeze({
  output: path.join(ROOT, 'docs/campaigns', CAMPAIGN.slug, 'badges'),
  label: 'NOVEMBER 2027',
  ramp: { dark: [40, 18, 60], light: [196, 88, 40] },
  fill: '#241238',
  stroke: '#ffb067',
  text: '#fff0df'
});

async function main(argv = process.argv) {
  const files = await buildArtwork({ edition: NOVEMBER });
  const index = argv.indexOf('--badge-source');
  if (index > -1) {
    files.push(...await buildBadges({ sourceDirectory: path.resolve(argv[index + 1]), edition: NOVEMBER_BADGES }));
  }
  files.forEach((name) => console.log(path.relative(ROOT, name)));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { NOVEMBER, NOVEMBER_BADGES, main };
