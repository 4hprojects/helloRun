'use strict';

/*
 * Draws the artwork for Southeast Asia Unity Run: a sun over hills with two woven routes. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-southeast-asia-unity-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/southeast-asia-unity-run-2027');

const C = Object.freeze({
  night: '#3b0f24', indigo: '#9c2f4a', violet: '#ff8c42', amber: '#ffd166', paper: '#fff7f0', shade: '#f8e5da', mint: '#7fd8c3', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="0" cy="-215" r="78" fill="${C.amber}"/>
    <path d="M -215 -70 Q -150 -200 -85 -105 Q -20 -215 55 -100 Q 130 -185 215 -70 Z" fill="${C.mint}"/>
    <path d="M -215 -70 H 215" stroke="${C.white}" stroke-width="10" stroke-linecap="round"/>
    ${[[C.violet, -34, 1], [C.white, -34, -1]].map(([c, y, d]) => `<path d="M -210 ${y} C -140 ${y - 55 * d} -70 ${y - 55 * d} 0 ${y} S 140 ${y + 55 * d} 210 ${y}" fill="none" stroke="${c}" stroke-width="20" stroke-linecap="round"/>`).join('')}
    ${[-210, 0, 210].map((x) => `<circle cx="${x}" cy="-34" r="18" fill="${C.amber}" stroke="${C.night}" stroke-width="7"/>`).join('')}
    <path d="M -150 30 H -90 M -30 42 H 40 M 100 30 H 160" stroke="${C.mint}" stroke-width="10" stroke-linecap="round"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["SOUTHEAST ASIA", "UNITY RUN"],
  tagline: "MANY TRAILS, ONE REGION",
  dates: 'SEPTEMBER 18-29, 2027',
  occasion: "12 DAYS OF REGIONAL SPIRIT",
  colors: C,
  distances: [5, 10, 21, 50],
  nameScale: 0.7,
  scene: (x, y, scale) => motif(x + 14 * scale, y - 30 * scale, scale * 0.86),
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
