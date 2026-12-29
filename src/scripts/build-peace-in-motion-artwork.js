'use strict';

/*
 * Draws the artwork for Peace in Motion 2027: three interwoven paths meeting at a shared circle. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-peace-in-motion-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/peace-in-motion-2027');

const C = Object.freeze({
  night: '#12324f', indigo: '#2d6593', violet: '#8ec5ee', amber: '#ffd27a', paper: '#f5faff', shade: '#dcecf8', mint: '#c5e2f7', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${[[C.violet, -140, -40], [C.mint, -90, -200], [C.shade, -40, -120]].map(([c, a, b]) => `<path d="M -220 ${a} C -90 ${a - 110} 20 ${b + 110} 220 ${b}" fill="none" stroke="${c}" stroke-width="24" stroke-linecap="round"/>`).join('')}
    <circle cx="0" cy="-118" r="100" fill="${C.night}" stroke="${C.white}" stroke-width="10"/>
    ${[[0, -168, C.white], [-46, -88, C.amber], [46, -88, C.violet]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="24" fill="${c}"/>`).join('')}
    ${[[-220, -140], [-220, -90], [-220, -40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="${C.white}"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["PEACE IN", "MOTION"],
  tagline: "MANY PATHS, ONE MOVEMENT",
  dates: 'APRIL 1-7, 2027',
  occasion: "SPORT FOR DEVELOPMENT AND PEACE",
  colors: C,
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
