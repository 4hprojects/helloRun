'use strict';

/*
 * Draws the artwork for ASEAN60 Unity Challenge: the number 60 above eleven tiles. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-asean60-unity-challenge-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/asean60-unity-challenge-2027');

const C = Object.freeze({
  night: '#08204a', indigo: '#1c5ba8', violet: '#f0663f', amber: '#ffd166', paper: '#f5f9ff', shade: '#e1ecfb', mint: '#7fd6d0', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <g transform="scale(0.86)"><text x="0" y="-175" text-anchor="middle" font-family="Lato" font-weight="900" font-size="160" fill="${C.amber}">60</text>
    ${[...[-180, -108, -36, 36, 108, 180].map((x, i) => [x, -100, i]), ...[-144, -72, 0, 72, 144].map((x, i) => [x, -38, i + 6])].map(([x, y, i]) => `<path d="M ${x} ${y - 36} L ${x + 31} ${y - 18} V ${y + 18} L ${x} ${y + 36} L ${x - 31} ${y + 18} V ${y - 18} Z" fill="${[C.violet, C.mint, C.amber][i % 3]}" stroke="${C.white}" stroke-width="6"/>`).join('')}
    <path d="M -215 40 C -120 -2 -40 62 40 34 C 110 10 170 22 215 12" fill="none" stroke="${C.white}" stroke-width="10" stroke-linecap="round" stroke-dasharray="4 24"/></g>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["ASEAN60 UNITY", "CHALLENGE"],
  tagline: "SIXTY YEARS, SIDE BY SIDE",
  dates: 'AUGUST 1-14, 2027',
  occasion: "1967 - 2027",
  colors: C,
  distances: [5, 10, 21, 60],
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
