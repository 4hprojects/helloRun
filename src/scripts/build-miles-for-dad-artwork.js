'use strict';

/*
 * Draws the artwork for Miles for Dad 2027: two mountains with a trail between them. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-miles-for-dad-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/miles-for-dad-2027');

const C = Object.freeze({
  night: '#0c1c3d', indigo: '#2b4f8f', violet: '#c97f1a', amber: '#ffc65c', paper: '#f6f8fd', shade: '#e2e9f7', mint: '#ffe0ac', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -215 30 L -90 -185 L 35 30 Z" fill="#5b86cf"/>
    <path d="M -60 30 L 80 -250 L 215 30 Z" fill="${C.violet}"/>
    <path d="M 80 -250 L 46 -182 L 70 -196 L 88 -176 L 116 -180 Z" fill="${C.white}"/>
    <circle cx="-120" cy="-260" r="44" fill="${C.amber}"/>
    <path d="M -110 45 C 30 20 -40 -30 40 -60 C 90 -80 60 -110 78 -135" fill="none" stroke="${C.amber}" stroke-width="13" stroke-linecap="round" stroke-dasharray="20 22"/>
    <path d="M -220 40 H 220" stroke="${C.white}" stroke-width="9" stroke-linecap="round"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["MILES FOR", "DAD"],
  tagline: "SIDE BY SIDE",
  dates: 'JUNE 14-20, 2027',
  occasion: "FATHER'S DAY",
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
