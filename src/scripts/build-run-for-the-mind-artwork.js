'use strict';

/*
 * Draws the artwork for Run for the Mind 2027: a calm spiral path with leaves. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-run-for-the-mind-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/run-for-the-mind-2027');

const C = Object.freeze({
  night: '#0b2e33', indigo: '#1f6f73', violet: '#63b7a5', amber: '#ffd98e', paper: '#f4fbfa', shade: '#d9efec', mint: '#a6e3d6', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="0" cy="-145" r="170" fill="${C.shade}" opacity="0.18"/>
    <circle cx="0" cy="-145" r="132" fill="${C.shade}" opacity="0.22"/>
    <path d="M 0 -145 A 22 22 0 0 1 44 -145 A 44 44 0 0 1 -44 -145 A 66 66 0 0 1 88 -145 A 88 88 0 0 1 -88 -145 A 110 110 0 0 1 132 -145" fill="none" stroke="${C.mint}" stroke-width="18" stroke-linecap="round"/>
    <circle cx="132" cy="-145" r="20" fill="${C.amber}"/>
    <path d="M -215 20 C -120 -30 -40 40 40 8 S 160 -10 215 12" fill="none" stroke="${C.white}" stroke-width="12" stroke-linecap="round"/>
    ${[[-178, -20, -35], [180, -28, 35]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M 0 26 C -30 4 -26 -34 0 -54 C 26 -34 30 4 0 26 Z" fill="${C.violet}"/><path d="M 0 26 V -30" stroke="${C.white}" stroke-width="5" stroke-linecap="round"/></g>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["RUN FOR", "THE MIND"],
  tagline: "MOVE GENTLY. TALK OPENLY.",
  dates: 'OCTOBER 4-10, 2027',
  occasion: "WORLD MENTAL HEALTH DAY - OCTOBER 10",
  colors: C,
  distances: [3, 5, 10],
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
