'use strict';

/*
 * Draws the artwork for Valor Run 2027: a sun rising over memorial ridges. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-valor-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/valor-run-2027');

const C = Object.freeze({
  night: '#161e3f', indigo: '#2b3a72', violet: '#c4505c', amber: '#f2c14e', paper: '#f7f6fa', shade: '#e3e2ee', mint: '#efd9dc', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -215 10 L -110 -100 L -55 -55 L 0 -125 L 55 -55 L 110 -100 L 215 10 Z" fill="${C.indigo}"/>
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M -13 -268 L 0 -325 L 13 -268 Z" fill="${C.amber}" transform="rotate(${a} 0 -215)"/>`).join('')}
    <circle cx="0" cy="-215" r="46" fill="${C.amber}"/>
    <path d="M -215 25 Q -110 -20 0 10 T 215 -5" fill="none" stroke="${C.violet}" stroke-width="18" stroke-linecap="round"/>
    <path d="M -190 55 Q -90 15 10 40 T 190 30" fill="none" stroke="${C.shade}" stroke-width="10" stroke-linecap="round" stroke-dasharray="20 26"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["VALOR", "RUN"],
  tagline: "EVERY STEP REMEMBERS",
  dates: 'APRIL 3-9, 2027',
  occasion: "ARAW NG KAGITINGAN",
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
