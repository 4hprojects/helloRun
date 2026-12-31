'use strict';

/*
 * Draws the artwork for Movement for All 2027: three crossing routes with moving dots. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-movement-for-all-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/movement-for-all-2027');

const C = Object.freeze({
  night: '#101338', indigo: '#1f2266', violet: '#ff7ab8', amber: '#ffc53d', paper: '#ffffff', shade: '#e6ecff', mint: '#4fe3e3', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -214 40 C -90 40 -100 -110 30 -120 S 150 -250 212 -262" fill="none" stroke="${C.amber}" stroke-width="30" stroke-linecap="round"/>
    <path d="M -214 -30 C -110 -34 -110 -180 10 -190 S 130 -312 190 -318" fill="none" stroke="${C.mint}" stroke-width="18" stroke-linecap="round"/>
    <path d="M -130 44 C -20 40 -30 -46 90 -56 S 170 -150 214 -158" fill="none" stroke="${C.paper}" stroke-width="18" stroke-linecap="round"/>
    <circle cx="30" cy="-120" r="34" fill="${C.paper}" stroke="${C.night}" stroke-width="10"/>
    <circle cx="-112" cy="-150" r="24" fill="${C.amber}" stroke="${C.night}" stroke-width="8"/>
    <circle cx="90" cy="-56" r="26" fill="${C.violet}" stroke="${C.night}" stroke-width="8"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  nameScale: 0.9,
  name: ["MOVEMENT", "FOR ALL"],
  tagline: "MOVE YOUR WAY",
  dates: 'DECEMBER 1-14, 2027',
  occasion: "DAY OF PERSONS WITH DISABILITIES - DEC 3",
  colors: C,
  distances: [1, 3, 5],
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
