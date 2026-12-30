'use strict';

/*
 * Draws the artwork for Bayani Run 2027: a rising sun over red and white road lines. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-bayani-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/bayani-run-2027');

const C = Object.freeze({
  night: '#0a1f5c', indigo: '#1d4fa8', violet: '#e0303f', amber: '#ffcc33', paper: '#f6f8ff', shade: '#e3e9fb', mint: '#ffd9a0', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${[-90,-70,-50,-30,-10,10,30,50,70,90].map((a, i) => `<g transform="translate(0 -70) rotate(${a})"><path d="M -10 -148 L 0 ${i % 2 ? -212 : -240} L 10 -148 Z" fill="${C.amber}"/></g>`).join('')}
    <path d="M -125 -70 A 125 125 0 0 1 125 -70 Z" fill="${C.amber}"/>
    <path d="M -220 -70 H 220" stroke="${C.white}" stroke-width="14" stroke-linecap="round"/>
    <path d="M -180 -28 H 180" stroke="${C.violet}" stroke-width="22" stroke-linecap="round"/>
    <path d="M -130 18 H 130" stroke="${C.white}" stroke-width="12" stroke-linecap="round" stroke-dasharray="4 28"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["BAYANI", "RUN"],
  tagline: "EVERYDAY COURAGE, EVERY KILOMETRE",
  dates: 'AUGUST 24-30, 2027',
  occasion: "NATIONAL HEROES DAY - AUGUST 30",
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
