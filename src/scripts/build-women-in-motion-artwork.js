'use strict';

/*
 * Draws the artwork for Women in Motion 2027: a sunrise over three flowing routes. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-women-in-motion-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/women-in-motion-2027');

const C = Object.freeze({
  night: '#2a1247', indigo: '#5b2a86', violet: '#b48be0', amber: '#ffc857', paper: '#f9f5fe', shade: '#e8dcf6', mint: '#ecdcff', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -130 -90 A 130 130 0 0 1 130 -90 Z" fill="${C.amber}"/>
    ${[-150, -120, -90, -60, -30].map((a) => `<path d="M 0 -250 L 0 -285" stroke="${C.amber}" stroke-width="12" stroke-linecap="round" transform="rotate(${a + 90} 0 -90)"/>`).join('')}
    <path d="M -220 -20 C -90 -100 40 30 220 -70" fill="none" stroke="${C.violet}" stroke-width="22" stroke-linecap="round"/>
    <path d="M -220 25 C -80 -55 60 75 220 -25" fill="none" stroke="${C.mint}" stroke-width="22" stroke-linecap="round"/>
    <path d="M -220 -65 C -100 -140 20 -20 220 -115" fill="none" stroke="${C.shade}" stroke-width="12" stroke-linecap="round" stroke-dasharray="20 26"/>
    <circle cx="220" cy="-115" r="18" fill="${C.white}"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["WOMEN IN", "MOTION"],
  tagline: "MOVE FORWARD TOGETHER",
  dates: 'MARCH 2-8, 2027',
  occasion: "INTERNATIONAL WOMEN'S DAY",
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
