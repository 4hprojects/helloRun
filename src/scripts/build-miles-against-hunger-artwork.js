'use strict';

/*
 * Draws the artwork for Miles Against Hunger 2027: grain stalks rising from a bowl between two leaves. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-miles-against-hunger-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/miles-against-hunger-2027');

const C = Object.freeze({
  night: '#1f3318', indigo: '#4e7a32', violet: '#d9852c', amber: '#ffd873', paper: '#fbf8ee', shade: '#efe8cf', mint: '#b7dc8b', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="0" cy="-190" r="86" fill="${C.shade}" opacity="0.18"/>
    ${[[-62, -20], [0, 0], [62, 20]].map(([x, a]) => `<g transform="translate(${x} -92) rotate(${a})"><path d="M 0 20 V -170" stroke="${C.amber}" stroke-width="10" stroke-linecap="round"/>${[-160, -125, -90].map((y) => `<path d="M 0 ${y} q -38 -6 -36 -46 q 36 4 36 46 z M 0 ${y} q 38 -6 36 -46 q -36 4 -36 46 z" fill="${C.amber}"/>`).join('')}<path d="M 0 -172 q -18 -26 0 -54 q 18 28 0 54 z" fill="${C.amber}"/></g>`).join('')}
    <path d="M -150 -88 H 150 C 140 -20 80 10 0 10 S -140 -20 -150 -88 Z" fill="${C.violet}"/>
    <path d="M -150 -88 H 150" stroke="${C.white}" stroke-width="14" stroke-linecap="round"/>
    ${[[-190, -30, -40], [190, -30, 40]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M 0 30 C -34 4 -30 -40 0 -62 C 30 -40 34 4 0 30 Z" fill="${C.mint}"/></g>`).join('')}
    <path d="M -180 36 H 180" stroke="${C.mint}" stroke-width="10" stroke-linecap="round" stroke-dasharray="4 26"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["MILES AGAINST", "HUNGER"],
  tagline: "EVERY PLATE MATTERS",
  dates: 'OCTOBER 10-16, 2027',
  occasion: "WORLD FOOD DAY - OCTOBER 16",
  colors: C,
  nameScale: 0.76,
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
