'use strict';

/*
 * Draws the artwork for Final Miles 2027: a setting sun on the horizon at the end of a road. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-final-miles-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/final-miles-2027');

const C = Object.freeze({
  night: '#0b1440', indigo: '#1d2a6b', violet: '#4a5fc1', amber: '#ffcf66', paper: '#fff8e8', shade: '#fbedc9', mint: '#b9c8ff', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="0" cy="-120" r="196" fill="none" stroke="${C.mint}" stroke-width="5" stroke-dasharray="4 30" stroke-linecap="round"/>
    <path d="M -116 -86 A 116 116 0 0 1 116 -86 Z" fill="${C.amber}"/>
    ${[...Array(7)].map((_, i) => `<path d="M -6 -228 L 0 -306 L 6 -228 Z" fill="${C.amber}" transform="rotate(${(i - 3) * 24} 0 -86)"/>`).join('')}
    <path d="M -214 -86 H 214" stroke="${C.paper}" stroke-width="10" stroke-linecap="round"/>
    <path d="M -10 -76 L -112 52 H 112 L 10 -76 Z" fill="${C.violet}"/>
    <path d="M 0 -52 V -32 M 0 -12 V 14 M 0 30 V 48" stroke="${C.paper}" stroke-width="9" stroke-linecap="round"/>
    ${[[-150, -46], [-184, -12], [150, -46], [184, -12]].map(([x, y]) => `<path d="M ${x - 34} ${y} H ${x + 34}" stroke="${C.mint}" stroke-width="8" stroke-linecap="round"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["FINAL", "MILES"],
  tagline: "FINISH YOUR YEAR YOUR WAY",
  dates: 'DECEMBER 31, 2027',
  occasion: "NEW YEAR'S EVE - DECEMBER 31",
  colors: C,
  distances: [3, 5, 10],
  scene: (x, y, scale) => motif(x, y - 30 * scale, scale),
  emblem: (x, y) => motif(x, y - 8, 0.52),
  wideHeroInset: 850,
  wideHeroScale: 0.66
});

if (require.main === module) {
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '';
  buildArtwork({ edition: ART, outputDirectory: out && path.resolve(out) }).then((files) => {
    files.forEach((name) => console.log(name));
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { ART };
