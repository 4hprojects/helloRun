'use strict';

/*
 * Draws the artwork for Explore More Run 2027: a dashed route with map pins over sage and teal
 * hills. Layouts come from the Miles for Learning builder. All shapes are drawn here; no real
 * landmark or cultural motif is used.
 *
 *   node src/scripts/build-explore-more-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/explore-more-run-2027');

const C = Object.freeze({
  night: '#0f3d3a', indigo: '#1f6f68', violet: '#a9c8a0', amber: '#e8b04b', paper: '#f6f3e6', shade: '#d5e4cf', mint: '#c2dcb0', white: '#ffffff'
});

/** A map pin whose point is at (x,y). */
function pin(x, y, size, color) {
  return `<path d="M${x} ${y} C ${x - size * 0.2} ${y - size * 0.55} ${x - size * 0.55} ${y - size * 0.7} ${x - size * 0.55} ${y - size * 1.05}
      A ${size * 0.55} ${size * 0.55} 0 1 1 ${x + size * 0.55} ${y - size * 1.05} C ${x + size * 0.55} ${y - size * 0.7} ${x + size * 0.2} ${y - size * 0.55} ${x} ${y} Z" fill="${color}" stroke="${C.white}" stroke-width="${size * 0.09}"/>
    <circle cx="${x}" cy="${y - size * 1.05}" r="${size * 0.2}" fill="${C.white}"/>`;
}

/** Hills and a route between three pins, drawn around (0,0) at the bottom centre. */
function landscape(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="70" cy="-270" r="70" fill="${C.amber}" opacity="0.85"/>
    <path d="M-220 10 L -90 -210 L 10 -70 L 90 -170 L 220 10 Z" fill="${C.violet}"/>
    <path d="M-220 30 Q -110 -110 20 -50 T 220 -60 L 220 30 Z" fill="${C.mint}"/>
    <path d="M-165 0 C -40 -20 -150 -80 -20 -100 C 110 -118 20 -175 120 -215" fill="none" stroke="${C.night}" stroke-width="13" stroke-linecap="round" stroke-dasharray="24 24"/>
    ${pin(-165, 0, 52, C.amber)}${pin(-20, -100, 46, C.indigo)}${pin(120, -215, 70, C.amber)}
  </g>`;
}

const EXPLORE = Object.freeze({
  slug: SLUG,
  name: ['EXPLORE', 'MORE RUN'],
  tagline: 'GO FURTHER, TRAVEL KINDLY',
  dates: 'FEBRUARY 11-17, 2027',
  occasion: 'GLOBAL TOURISM RESILIENCE DAY',
  colors: C,
  scene: (x, y, scale) => landscape(x, y - 30 * scale, scale),
  emblem: (x, y) => landscape(x, y + 30, 0.62),
  wideHeroInset: 805,
  wideHeroScale: 0.76
});

if (require.main === module) {
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '';
  buildArtwork({ edition: EXPLORE, outputDirectory: out && path.resolve(out) }).then((files) => {
    files.forEach((name) => console.log(name));
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { EXPLORE };
