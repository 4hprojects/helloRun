'use strict';

/*
 * Draws the artwork for Move for Health 2027: a welcoming path between hills with footprints. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-move-for-health-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/move-for-health-2027');

const C = Object.freeze({
  night: '#0c2a4a', indigo: '#1a6b8f', violet: '#4fd1bd', amber: '#ffe29a', paper: '#f4fbfe', shade: '#dceff7', mint: '#9fe3f0', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -215 -40 Q -110 -200 0 -120 Q 110 -230 215 -40 Z" fill="${C.indigo}" stroke="${C.mint}" stroke-width="6"/>
    <circle cx="4" cy="-235" r="46" fill="${C.amber}"/>
    <path d="M -34 -112 C 60 -80 -90 -40 -20 -4 C 20 16 10 26 -40 44 H 70 C 96 20 96 8 60 -8 C 0 -36 110 -70 -12 -112 Z" fill="${C.violet}"/>
    ${[[-160, 6, -20], [-124, -26, -8], [128, -20, 12], [166, 14, 24]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse cx="0" cy="0" rx="13" ry="21" fill="${C.white}"/><ellipse cx="0" cy="30" rx="9" ry="11" fill="${C.white}"/></g>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["MOVE FOR", "HEALTH"],
  tagline: "YOUR PACE, YOUR STEP",
  dates: 'NOVEMBER 8-14, 2027',
  occasion: "WORLD DIABETES DAY - NOVEMBER 14",
  colors: C,
  distances: [3, 5, 10],
  scene: (x, y, scale) => motif(x, y - 30 * scale, scale),
  emblem: (x, y) => motif(x, y - 8, 0.55),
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
