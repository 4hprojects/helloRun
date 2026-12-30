'use strict';

/*
 * Draws the artwork for Run Together 2027: two trails crossing from opposite sides. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-run-together-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/run-together-2027');

const C = Object.freeze({
  night: '#3a1638', indigo: '#8a2d6b', violet: '#f2703a', amber: '#ffc857', paper: '#fff8f2', shade: '#ffe8d9', mint: '#ffb3c7', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -215 40 C -90 30 -40 -90 40 -150 C 90 -190 120 -240 130 -280" fill="none" stroke="${C.amber}" stroke-width="30" stroke-linecap="round"/>
    <path d="M 215 40 C 90 30 40 -90 -40 -150 C -90 -190 -120 -240 -130 -280" fill="none" stroke="${C.mint}" stroke-width="30" stroke-linecap="round"/>
    ${[`M -215 40 C -90 30 -40 -90 40 -150 C 90 -190 120 -240 130 -280`, `M 215 40 C 90 30 40 -90 -40 -150 C -90 -190 -120 -240 -130 -280`].map((d) => `<path d="${d}" fill="none" stroke="${C.white}" stroke-width="6" stroke-linecap="round" stroke-dasharray="16 26"/>`).join('')}
    <circle cx="0" cy="-118" r="34" fill="${C.violet}" stroke="${C.white}" stroke-width="10"/>
    ${[[-215, 40, C.amber], [215, 40, C.mint]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="30" fill="${c}"/><circle cx="${x}" cy="${y}" r="11" fill="${C.white}"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["RUN", "TOGETHER"],
  nameScale: 0.84,
  tagline: "DIFFERENT TRAILS, ONE FINISH",
  dates: 'JULY 24-30, 2027',
  occasion: "FRIENDSHIP WEEK",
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
