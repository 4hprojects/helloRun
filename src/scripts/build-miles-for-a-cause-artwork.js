'use strict';

/*
 * Draws the artwork for Miles for a Cause 2027: three interlocking rings above a path, with people on each side. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-miles-for-a-cause-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/miles-for-a-cause-2027');

const C = Object.freeze({
  night: '#3a1606', indigo: '#7c2d12', violet: '#ff8a5c', amber: '#ffd27a', paper: '#fff7ee', shade: '#ffe8d2', mint: '#ffc9a3', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -12 -36 C 22 -12 -46 4 -96 52 H 96 C 46 8 46 -14 12 -36 Z" fill="${C.mint}"/>
    <g transform="translate(0 -60) scale(0.92)">
    <circle cx="-62" cy="-196" r="82" fill="none" stroke="${C.amber}" stroke-width="28"/>
    <circle cx="62" cy="-196" r="82" fill="none" stroke="${C.violet}" stroke-width="28"/>
    <circle cx="0" cy="-106" r="82" fill="none" stroke="${C.paper}" stroke-width="28"/>
    <path d="M -47.8 -115.2 A 82 82 0 0 1 -110.2 -129.7" fill="none" stroke="${C.amber}" stroke-width="28"/>
    </g>
    ${[[-186, 8], [-142, 34], [142, 34], [186, 8]].map(([x, y]) => `<g transform="translate(${x} ${y})" fill="${C.amber}"><circle cx="0" cy="-50" r="16"/><path d="M -24 0 C -24 -38 24 -38 24 0 Z"/></g>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["MILES FOR", "A CAUSE"],
  tagline: "GIVE TIME, MOVE TOGETHER",
  dates: 'DECEMBER 1-7, 2027',
  occasion: "INTERNATIONAL VOLUNTEER DAY - DEC 5",
  colors: C,
  scene: (x, y, scale) => motif(x, y - 30 * scale, scale),
  emblem: (x, y) => motif(x, y - 8, 0.52),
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
