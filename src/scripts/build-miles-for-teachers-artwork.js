'use strict';

/*
 * Draws the artwork for Miles for Teachers 2027: a stack of books under a chalk route and a star. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-miles-for-teachers-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/miles-for-teachers-2027');

const C = Object.freeze({
  night: '#14262b', indigo: '#2e6a63', violet: '#ff9f6b', amber: '#ffd76a', paper: '#fbf7ee', shade: '#eee5d3', mint: '#9fdcc0', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -205 -150 C -140 -235 -70 -150 -20 -215 S 90 -300 175 -265" fill="none" stroke="${C.white}" stroke-width="10" stroke-linecap="round" stroke-dasharray="3 24"/>
    <path d="M 175 -318 L 190 -282 L 228 -280 L 199 -256 L 208 -219 L 175 -240 L 142 -219 L 151 -256 L 122 -280 L 160 -282 Z" fill="${C.amber}"/>
    ${[[C.violet, -170, -105, 320], [C.mint, -140, -50, 310], [C.amber, -180, 5, 340]].map(([c, x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="50" rx="10" fill="${c}"/><rect x="${x + w - 66}" y="${y + 9}" width="56" height="32" rx="4" fill="${C.paper}"/><path d="M ${x + 34} ${y} V ${y + 50} M ${x + 52} ${y} V ${y + 50}" stroke="${C.night}" stroke-width="6"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["MILES FOR", "TEACHERS"],
  tagline: "EVERY LESSON LEAVES A TRAIL",
  dates: 'OCTOBER 1-7, 2027',
  occasion: "WORLD TEACHERS' DAY - OCTOBER 5",
  colors: C,
  scene: (x, y, scale) => motif(x, y - 30 * scale, scale),
  emblem: (x, y) => motif(x, y - 10, 0.56),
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
