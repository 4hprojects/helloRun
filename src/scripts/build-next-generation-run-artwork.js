'use strict';

/*
 * Draws the artwork for Next Generation Run: running track lanes with rising chevrons. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-next-generation-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/next-generation-run-2027');

const C = Object.freeze({
  night: '#0e3b2a', indigo: '#1f7a4d', violet: '#8fd6a0', amber: '#f4c542', paper: '#f5fbf6', shade: '#dbf0e0', mint: '#cdeed5', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${[0, 1, 2, 3].map((i) => `<rect x="${-215 + i * 32}" y="${-235 + i * 32}" width="${430 - i * 64}" height="${260 - i * 64}" rx="${130 - i * 32}" fill="none" stroke="${i % 2 ? C.violet : C.shade}" stroke-width="12"/>`).join('')}
    <path d="M 0 25 L 0 -71" stroke="${C.white}" stroke-width="10"/>
    ${[[-95, C.amber], [0, C.mint], [95, C.amber]].map(([x, c], i) => `<path d="M ${x - 30} ${-275 - i * 12} l 30 -34 l 30 34" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["NEXT", "GENERATION RUN"],
  tagline: "THE NEXT LAP STARTS HERE",
  dates: 'APRIL 8-11, 2027',
  occasion: "A YOUTH ATHLETICS SEASON CHALLENGE",
  colors: C,
  nameScale: 0.57,
  scene: (x, y, scale) => motif(x, y - 30 * scale, scale),
  emblem: (x, y) => motif(x, y + 30, 0.62),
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
