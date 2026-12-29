'use strict';

/*
 * Draws the artwork for Asia in Motion 2027: colourful hills under a route with three waypoints. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-asia-in-motion-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/asia-in-motion-2027');

const C = Object.freeze({
  night: '#0d3b3f', indigo: '#14807a', violet: '#f2703a', amber: '#ffc857', paper: '#f4fbf9', shade: '#d8f1ea', mint: '#8fe3c8', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -215 45 C -150 -80 -80 -90 -10 45 Z" fill="${C.violet}"/>
    <path d="M -95 45 C -20 -150 70 -160 150 45 Z" fill="${C.amber}"/>
    <path d="M 55 45 C 110 -70 165 -75 215 45 Z" fill="${C.mint}"/>
    <path d="M -185 -135 Q -95 -285 0 -200 Q 95 -120 180 -265" fill="none" stroke="${C.white}" stroke-width="9" stroke-linecap="round" stroke-dasharray="3 24"/>
    ${[[-185, -135, C.amber], [0, -200, C.mint], [180, -265, C.violet]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="30" fill="${c}"/><circle cx="${x}" cy="${y}" r="11" fill="${C.white}"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["ASIA IN", "MOTION"],
  tagline: "MANY ROADS, ONE REGION",
  dates: 'MAY 28 - JUN 2, 2027',
  occasion: "ASIAN ATHLETICS WEEK",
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
