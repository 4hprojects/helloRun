'use strict';

/*
 * Draws the artwork for World Strides Challenge: a road winding beside water under a gold sun. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-world-strides-challenge-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/world-strides-challenge-2027');

const C = Object.freeze({
  night: '#0b2a4a', indigo: '#14507f', violet: '#6db3dd', amber: '#f2b134', paper: '#f3f8fc', shade: '#d8e9f5', mint: '#d3ecfa', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="90" cy="-250" r="55" fill="${C.amber}"/>
    <path d="M -220 -130 Q -150 -200 -70 -150 T 60 -160 T 220 -130 L 220 30 L -220 30 Z" fill="${C.indigo}"/>
    ${[-80, -45, -10].map((yy) => `<path d="M -215 ${yy} q 27 -18 54 0 t 54 0 t 54 0" fill="none" stroke="${C.violet}" stroke-width="10" stroke-linecap="round"/>`).join('')}
    <path d="M -70 30 C 210 -20 -20 -90 150 -150 L 185 -140 C 80 -85 320 -15 90 30 Z" fill="${C.amber}"/>
    <path d="M 10 22 C 220 -30 30 -90 166 -143" fill="none" stroke="${C.white}" stroke-width="7" stroke-linecap="round" stroke-dasharray="18 20"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["WORLD STRIDES", "CHALLENGE"],
  tagline: "EVERY ROAD, ONE RUN",
  dates: 'MARCH 15-28, 2027',
  occasion: "A ROAD RUNNING CHALLENGE",
  colors: C,
  distances: [5, 10, 21, 50],
  nameScale: 0.72,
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
