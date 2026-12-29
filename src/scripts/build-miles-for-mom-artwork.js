'use strict';

/*
 * Draws the artwork for Miles for Mom 2027: flowers above a curving route. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-miles-for-mom-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/miles-for-mom-2027');

const C = Object.freeze({
  night: '#4a1f2a', indigo: '#9c3f4f', violet: '#f08a7a', amber: '#ffd3a5', paper: '#fff7f4', shade: '#ffe3dc', mint: '#ffd9d1', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -215 40 C -60 40 -200 -80 -20 -90 C 140 -100 60 -20 215 -70" fill="none" stroke="${C.violet}" stroke-width="20" stroke-linecap="round"/>
    <path d="M -215 40 C -60 40 -200 -80 -20 -90 C 140 -100 60 -20 215 -70" fill="none" stroke="${C.white}" stroke-width="5" stroke-linecap="round" stroke-dasharray="18 24"/>
    ${[[0, -215, 62, C.amber], [-130, -140, 44, C.violet], [135, -165, 50, C.shade]].map(([x, y, s, c]) => [0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="${x}" cy="${y - s * 0.6}" rx="${s * 0.36}" ry="${s * 0.6}" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${s * 0.3}" fill="${C.white}"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["MILES FOR", "MOM"],
  tagline: "EVERY MILE, WITH LOVE",
  dates: 'MAY 3-9, 2027',
  occasion: "MOTHER'S DAY",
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
