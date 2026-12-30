'use strict';

/*
 * Draws the artwork for Global Endurance Challenge: a sun over track lanes and a dotted route. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-global-endurance-challenge-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/global-endurance-challenge-2027');

const C = Object.freeze({
  night: '#2a103d', indigo: '#6a2c91', violet: '#ff7a3d', amber: '#ffcf4a', paper: '#fdf7ff', shade: '#f1e4f8', mint: '#7ee0d2', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="0" cy="-185" r="105" fill="${C.amber}"/>
    <path d="M -215 -185 H -135 M 135 -185 H 215 M 0 -322 V -305" stroke="${C.amber}" stroke-width="14" stroke-linecap="round"/>
    ${[[220, 92, C.violet], [172, 68, C.white], [124, 44, C.violet]].map(([rx, ry, c]) => `<ellipse cx="0" cy="-40" rx="${rx}" ry="${ry}" fill="none" stroke="${c}" stroke-width="16"/>`).join('')}
    <path d="M -96 -4 C -20 -40 -50 -105 20 -130 C 70 -150 40 -190 70 -225" fill="none" stroke="${C.night}" stroke-width="16" stroke-linecap="round" stroke-dasharray="4 30"/>
    <circle cx="70" cy="-228" r="20" fill="${C.mint}" stroke="${C.night}" stroke-width="7"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["GLOBAL ENDURANCE", "CHALLENGE"],
  tagline: "KEEP GOING, WHEREVER YOU ARE",
  dates: 'SEPTEMBER 10-19, 2027',
  occasion: "10 DAYS OF ENDURANCE",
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
