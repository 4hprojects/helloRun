'use strict';

/*
 * Draws the artwork for Manggagawa Run 2027: a city skyline before a large sun. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-manggagawa-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/manggagawa-run-2027');

const C = Object.freeze({
  night: '#33220b', indigo: '#8a5c14', violet: '#c98a1e', amber: '#ffd34d', paper: '#fffbf0', shade: '#fbe9bd', mint: '#ffe9a8', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="0" cy="-175" r="115" fill="${C.amber}"/>
    ${[[-200, 120, 70], [-130, 190, 55], [-72, 140, 60], [-8, 230, 58], [54, 165, 62], [118, 205, 50], [170, 110, 50]].map(([x, h, w]) => `<rect x="${x}" y="${-h}" width="${w}" height="${h + 10}" fill="${C.indigo}"/>${[0, 1, 2].map((i) => `<rect x="${x + w * 0.3}" y="${-h + 18 + i * 30}" width="${w * 0.4}" height="10" fill="${C.shade}"/>`).join('')}`).join('')}
    <path d="M -220 40 L 220 40" stroke="${C.violet}" stroke-width="20" stroke-linecap="round"/>
    <path d="M -200 40 L 200 40" stroke="${C.white}" stroke-width="6" stroke-linecap="round" stroke-dasharray="26 28"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["MANGGAGAWA", "RUN"],
  tagline: "EVERY EFFORT COUNTS",
  dates: 'MAY 1-7, 2027',
  occasion: "LABOR DAY",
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
