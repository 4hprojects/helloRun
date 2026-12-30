'use strict';

/*
 * Draws the artwork for Cordillera 40 Challenge: the number 40 above mountains and rice terraces. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-cordillera-40-challenge-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/cordillera-40-challenge-2027');

const C = Object.freeze({
  night: '#10291f', indigo: '#2f6b4a', violet: '#c9641f', amber: '#f4c95d', paper: '#f6fbf6', shade: '#e0efe2', mint: '#9fd28a', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <text x="0" y="-205" text-anchor="middle" font-family="Lato" font-weight="900" font-size="150" fill="${C.amber}">40</text>
    <path d="M -220 -60 L -110 -200 L -20 -100 L 90 -215 L 220 -60 Z" fill="#6fae80"/>
    ${[[-95, C.mint], [-55, C.violet], [-15, C.mint], [25, C.violet]].map(([y, c], i) => `<path d="M ${-200 - i * 7} ${y + 30} C -130 ${y - 35} -50 ${y + 15} 20 ${y - 5} C 100 ${y - 28} 160 ${y + 5} ${200 + i * 7} ${y + 12} L ${200 + i * 7} ${y + 30} Z" fill="${c}" stroke="${C.white}" stroke-width="4"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["CORDILLERA 40", "CHALLENGE"],
  tagline: "FORTY YEARS, STEP BY STEP",
  dates: 'JULY 2-15, 2027',
  occasion: "1987 - 2027",
  colors: C,
  distances: [5, 10, 21, 40],
  nameScale: 0.7,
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
