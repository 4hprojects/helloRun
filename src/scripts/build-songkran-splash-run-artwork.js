'use strict';

/*
 * Draws the artwork for Songkran Splash Run 2027: water drops and flowers above gentle waves. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-songkran-splash-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/songkran-splash-run-2027');

const C = Object.freeze({
  night: '#06363d', indigo: '#0f7b85', violet: '#7fd8de', amber: '#ffb45c', paper: '#f2fbfb', shade: '#ffd9e0', mint: '#c8f0ef', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${[[-150, -150, 0.8], [0, -215, 1.15], [150, -140, 0.9]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M 0 -90 C 40 -30 60 0 60 30 A 60 60 0 0 1 -60 30 C -60 0 -40 -30 0 -90 Z" fill="${C.violet}"/>`).join('')}
    ${[[-75, -70, C.amber], [80, -60, C.shade]].map(([x, y, c]) => [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x}" cy="${y - 24}" rx="15" ry="24" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="11" fill="${C.white}"/>`).join('')}
    <path d="M -220 0 Q -150 -45 -75 0 T 75 0 T 220 0" fill="none" stroke="${C.mint}" stroke-width="18" stroke-linecap="round"/>
    <path d="M -220 40 Q -150 -5 -75 40 T 75 40 T 220 40" fill="none" stroke="${C.violet}" stroke-width="12" stroke-linecap="round"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["SONGKRAN", "SPLASH RUN"],
  tagline: "RENEW EVERY STEP",
  dates: 'APRIL 10-16, 2027',
  occasion: "THE SONGKRAN SEASON",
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
