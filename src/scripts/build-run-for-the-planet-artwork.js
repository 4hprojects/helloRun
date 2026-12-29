'use strict';

/*
 * Draws the artwork for Run for the Planet 2027: a planet above pines and a winding path. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-run-for-the-planet-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/run-for-the-planet-2027');

const C = Object.freeze({
  night: '#0a2f35', indigo: '#135e63', violet: '#6fbf73', amber: '#f2c14e', paper: '#f3faf7', shade: '#d9efe6', mint: '#bfe5cc', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="0" cy="-165" r="135" fill="#2f86c1"/>
    <path d="M -110 -240 Q -40 -290 10 -240 T 40 -170 Q -10 -130 -60 -160 T -110 -240 Z" fill="${C.violet}"/>
    <path d="M 40 -120 Q 90 -150 125 -130 Q 110 -70 60 -45 Q 30 -80 40 -120 Z" fill="${C.violet}"/>
    ${[[-180, 20, 110], [-130, 30, 75], [180, 20, 110], [130, 30, 75]].map(([x, y, h]) => `M ${x} ${y - h} l ${h * 0.32} ${h * 0.8} h ${-h * 0.64} Z`).map((d) => `<path d="${d}" fill="${C.mint}"/>`).join('')}
    <path d="M -220 40 Q -100 -40 0 5 T 220 10" fill="none" stroke="${C.amber}" stroke-width="18" stroke-linecap="round"/>
    <path d="M -175 -175 A 180 180 0 0 1 150 -270" fill="none" stroke="${C.white}" stroke-width="9" stroke-linecap="round" stroke-dasharray="18 22"/>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["RUN FOR", "THE PLANET"],
  tagline: "EVERY STEP ON COMMON GROUND",
  dates: 'APRIL 9-22, 2027',
  occasion: "EARTH DAY",
  colors: C,
  distances: [5, 10, 21, 50],
  nameScale: 0.82,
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
