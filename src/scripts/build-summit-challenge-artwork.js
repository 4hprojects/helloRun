'use strict';

/*
 * Draws the artwork for Summit Challenge 2027: two snow-capped peaks with contour lines under a sun. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-summit-challenge-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/summit-challenge-2027');

const C = Object.freeze({
  night: '#0d2a3c', indigo: '#1f5f46', violet: '#2e7d5b', amber: '#ffd166', paper: '#f4fbff', shade: '#dceef7', mint: '#9fd8ef', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="112" cy="-262" r="44" fill="${C.amber}"/>
    <path d="M -214 30 L -74 -218 L 66 30 Z" fill="${C.violet}" stroke="${C.paper}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M -36 30 L 92 -178 L 214 30 Z" fill="${C.indigo}" stroke="${C.paper}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M -113 -149 L -74 -218 L -35 -149 L -56 -162 L -74 -142 L -92 -162 Z" fill="${C.paper}"/>
    <path d="M 58 -122 L 92 -178 L 125 -122 L 108 -132 L 92 -114 L 74 -132 Z" fill="${C.paper}"/>
    ${[0, 1, 2].map((i) => `<path d="M ${-150 + i * 26} ${6 - i * 44} Q -74 ${-34 - i * 40} ${2 - i * 26} ${6 - i * 44}" fill="none" stroke="${C.mint}" stroke-width="7" stroke-linecap="round"/>`).join('')}
    <path d="M -214 46 H 214" stroke="${C.mint}" stroke-width="10" stroke-linecap="round"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["SUMMIT", "CHALLENGE"],
  tagline: "YOUR SUMMIT, YOUR DISTANCE",
  dates: 'DECEMBER 1-14, 2027',
  occasion: "INTERNATIONAL MOUNTAIN DAY - DEC 11",
  colors: C,
  distances: [5, 10, 21, 50],
  nameScale: 0.9,
  scene: (x, y, scale) => motif(x + 14 * scale, y - 30 * scale, scale * 0.86),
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
