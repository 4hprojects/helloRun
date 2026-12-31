'use strict';

/*
 * Draws the artwork for Christmas Run 2027: a star-shaped lantern with tails between two pines. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-christmas-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/christmas-run-2027');

const C = Object.freeze({
  night: '#3b0a0f', indigo: '#7a141d', violet: '#c8323a', amber: '#ffd074', paper: '#fff8ea', shade: '#fbeed3', mint: '#8fd8ac', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -166 44 L -212 44 L -180 -4 L -200 -4 L -166 -62 L -132 -4 L -152 -4 L -120 44 Z" fill="${C.mint}"/><path d="M 166 44 L 120 44 L 152 -4 L 132 -4 L 166 -62 L 200 -4 L 180 -4 L 212 44 Z" fill="${C.mint}"/>
    <path d="M -88 -58 q -18 40 0 72 q 18 20 0 34" fill="none" stroke="${C.paper}" stroke-width="8" stroke-linecap="round"/><path d="M 88 -58 q 18 40 0 72 q -18 20 0 34" fill="none" stroke="${C.paper}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="0" cy="-170" r="118" fill="none" stroke="${C.amber}" stroke-width="8"/>
    <path d="M 0.0 -320.0 L 40.0 -225.0 L 142.7 -216.4 L 64.7 -149.0 L 88.2 -48.6 L 0.0 -102.0 L -88.2 -48.6 L -64.7 -149.0 L -142.7 -216.4 L -40.0 -225.0 Z" fill="${C.violet}" stroke="${C.amber}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M 0.0 -252.0 L 22.3 -200.7 L 78.0 -195.3 L 36.1 -158.3 L 48.2 -103.7 L 0.0 -132.0 L -48.2 -103.7 L -36.1 -158.3 L -78.0 -195.3 L -22.3 -200.7 Z" fill="${C.amber}" stroke="${C.paper}" stroke-width="6" stroke-linejoin="round"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["CHRISTMAS", "RUN"],
  tagline: "SHARE THE SEASON IN MOTION",
  dates: 'DECEMBER 12-25, 2027',
  occasion: "CHRISTMAS DAY - DECEMBER 25",
  colors: C,
  distances: [5, 10, 21, 50],
  nameScale: 0.95,
  scene: (x, y, scale) => motif(x + 14 * scale, y - 30 * scale, scale * 0.86),
  emblem: (x, y) => motif(x, y - 8, 0.5),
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
