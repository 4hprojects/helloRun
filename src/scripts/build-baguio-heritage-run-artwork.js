'use strict';

/*
 * Draws the artwork for Baguio Heritage Run 2027: pine trees and hills around a pond with a small boat. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-baguio-heritage-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/baguio-heritage-run-2027');

const C = Object.freeze({
  night: '#0e2a24', indigo: '#2f6f5e', violet: '#7fbf8e', amber: '#ffd58a', paper: '#f5faf6', shade: '#dcecdf', mint: '#a9ded9', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="55" cy="-215" r="72" fill="${C.amber}"/>
    <path d="M -220 -60 Q -120 -175 -20 -105 Q 80 -190 220 -75 V -40 H -220 Z" fill="${C.indigo}" stroke="${C.mint}" stroke-width="6"/>
    ${[[-170, 0.8], [-112, 1.15], [-55, 0.7], [132, 1.05], [186, 0.72]].map(([x, s]) => `<g transform="translate(${x} -48) scale(${s})"><path d="M 0 -200 L 34 -132 H 16 L 50 -74 H 24 L 62 -10 H -62 L -24 -74 H -50 L -16 -132 H -34 Z" fill="${C.violet}"/><rect x="-8" y="-12" width="16" height="30" fill="${C.shade}"/></g>`).join('')}
    <ellipse cx="0" cy="8" rx="220" ry="36" fill="${C.mint}"/>
    <path d="M -10 0 H 100 L 78 26 H 14 Z" fill="${C.white}"/><path d="M 44 0 V -54 L 92 -8 Z" fill="${C.amber}"/>
    <path d="M -150 14 H -80 M -60 34 H 10 M 120 20 H 170" stroke="${C.white}" stroke-width="8" stroke-linecap="round"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["BAGUIO HERITAGE", "RUN"],
  tagline: "AMONG THE PINES, ACROSS THE YEARS",
  dates: 'SEPTEMBER 1-7, 2027',
  occasion: "BAGUIO CHARTER DAY - SEPTEMBER 1",
  colors: C,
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
