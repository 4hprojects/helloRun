'use strict';

/*
 * Draws the artwork for Katipunan Run 2027: a lantern before rays of light, framed by laurel leaves. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-katipunan-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/katipunan-run-2027');

const C = Object.freeze({
  night: '#2a0e14', indigo: '#6e1f26', violet: '#9e2a2b', amber: '#f0c25a', paper: '#fdf6ea', shade: '#f3e4c9', mint: '#e8d3a0', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${[...Array(9)].map((_, i) => `<path d="M -9 -150 L 0 -325 L 9 -150 Z" fill="${C.amber}" transform="rotate(${(i - 4) * 20} 0 -90)"/>`).join('')}
    <circle cx="0" cy="-90" r="96" fill="${C.indigo}" stroke="${C.amber}" stroke-width="8"/>
    <path d="M -42 -142 H 42 L 30 -164 H -30 Z" fill="${C.paper}"/>
    <path d="M -46 -134 H 46 L 34 -34 H -34 Z" fill="${C.violet}" stroke="${C.paper}" stroke-width="7"/>
    <path d="M 0 -118 C 30 -88 22 -56 0 -52 C -22 -56 -30 -88 0 -118 Z" fill="${C.amber}"/>
    <rect x="-44" y="-30" width="88" height="20" rx="6" fill="${C.paper}"/>
    ${[-1, 1].map((s) => [[96, 22, 20], [130, -2, 38], [158, -34, 56], [176, -74, 74]].map(([x, y, a]) => `<ellipse cx="${s * x}" cy="${y}" rx="13" ry="32" fill="${C.mint}" transform="rotate(${s * (90 - a)} ${s * x} ${y})"/>`).join('')).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["KATIPUNAN", "RUN"],
  tagline: "EVERY STEP REMEMBERS",
  dates: 'NOVEMBER 24-30, 2027',
  occasion: "BONIFACIO DAY - NOVEMBER 30",
  colors: C,
  scene: (x, y, scale) => motif(x, y - 30 * scale, scale),
  emblem: (x, y) => motif(x, y - 8, 0.55),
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
