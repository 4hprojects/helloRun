'use strict';

/*
 * Draws the artwork for Midnight Run 2027: a full moon, bats, hills and a carved pumpkin. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-midnight-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/midnight-run-2027');

const C = Object.freeze({
  night: '#161236', indigo: '#3b2f7a', violet: '#ff8a2a', amber: '#ffe08a', paper: '#f8f6ff', shade: '#cfc7f2', mint: '#9b8cf0', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="20" cy="-210" r="102" fill="${C.amber}"/>
    <circle cx="-12" cy="-238" r="16" fill="${C.shade}" opacity="0.6"/><circle cx="52" cy="-190" r="24" fill="${C.shade}" opacity="0.6"/>
    ${[[-150, -255, 1], [-95, -305, 0.7], [165, -285, 0.85]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M 0 0 C -10 -20 -34 -26 -52 -10 C -40 -10 -36 0 -34 8 C -26 -2 -14 2 -10 14 C -4 6 4 6 10 14 C 14 2 26 -2 34 8 C 36 0 40 -10 52 -10 C 34 -26 10 -20 0 0 Z" fill="${C.shade}"/></g>`).join('')}
    <path d="M -220 -20 Q -160 -112 -80 -58 Q -30 -98 30 -66 Q 120 -172 220 -20 Z" fill="${C.night}" stroke="${C.mint}" stroke-width="6"/>
    <g transform="translate(-112 -20)"><ellipse cx="0" cy="0" rx="66" ry="52" fill="${C.violet}"/><path d="M 0 -52 q 2 -26 24 -30" stroke="${C.mint}" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M -34 -12 L -20 -30 L -8 -12 Z M 8 -12 L 20 -30 L 34 -12 Z M -38 12 Q 0 46 38 12 L 22 18 L 10 10 L -2 22 L -16 12 L -26 18 Z" fill="${C.night}"/></g>
    <path d="M -10 32 C 40 -2 100 30 210 -6" fill="none" stroke="${C.white}" stroke-width="11" stroke-linecap="round" stroke-dasharray="4 26"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["MIDNIGHT", "RUN"],
  tagline: "MOONLIT MILES, ANY TIME OF DAY",
  dates: 'OCTOBER 25-31, 2027',
  occasion: "HALLOWEEN WEEK",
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
