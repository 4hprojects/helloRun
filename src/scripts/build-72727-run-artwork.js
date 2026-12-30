'use strict';

/*
 * Draws the artwork for 72727 Run: the number 72727 above two mirrored routes. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-72727-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/72727-run-2027');

const C = Object.freeze({
  night: '#141a46', indigo: '#3b46a8', violet: '#d94f8a', amber: '#ffd166', paper: '#f7f8ff', shade: '#e6e8fb', mint: '#7fe0d3', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${[1, -1].map((k) => `<g transform="scale(${k} 1)"><path d="M 215 45 C 90 35 200 -60 95 -90 C 30 -110 20 -60 0 -55" fill="none" stroke="${C.violet}" stroke-width="22" stroke-linecap="round"/><path d="M 215 45 C 90 35 200 -60 95 -90 C 30 -110 20 -60 0 -55" fill="none" stroke="${C.white}" stroke-width="5" stroke-linecap="round" stroke-dasharray="14 22"/><circle cx="215" cy="45" r="24" fill="${C.amber}"/></g>`).join('')}
    <text x="0" y="-160" text-anchor="middle" font-family="Lato" font-weight="900" font-size="140" fill="${C.amber}">72727</text>
    <path d="M -200 -128 H 200" stroke="${C.mint}" stroke-width="10" stroke-linecap="round"/>
    <circle cx="0" cy="-55" r="30" fill="${C.mint}"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["72727", "RUN"],
  tagline: "SAME FORWARDS AND BACK",
  dates: 'JULY 27, 2027',
  occasion: "7 / 27 / 27",
  colors: C,
  distances: [3, 5, 7.27],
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
