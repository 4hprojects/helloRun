'use strict';

/*
 * Draws the artwork for Explore the World Run 2027: a folded map with a dotted route, pins, hills and an arch. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-explore-the-world-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/explore-the-world-run-2027');

const C = Object.freeze({
  night: '#06303d', indigo: '#14808c', violet: '#ee6c4d', amber: '#ffd27a', paper: '#fdf8ee', shade: '#efe5d0', mint: '#5fbf9f', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -215 -270 L -72 -235 L 72 -270 L 215 -235 V 25 L 72 -10 L -72 25 L -215 -10 Z" fill="${C.paper}"/>
    <path d="M -72 -235 L 72 -270 V -10 L -72 25 Z" fill="${C.shade}"/>
    <path d="M -198 -38 L -148 -122 L -118 -82 L -92 -118 L -48 -38 Z" fill="${C.mint}"/>
    <path d="M 98 -52 V -132 H 186 V -52 H 162 V -92 A 20 20 0 0 0 122 -92 V -52 Z" fill="${C.indigo}"/>
    <path d="M 88 -132 L 142 -168 L 196 -132 Z" fill="${C.violet}"/>
    <path d="M -175 -16 C -100 -30 -110 -150 -20 -140 C 60 -132 10 -55 80 -40 C 110 -34 130 -40 142 -50" fill="none" stroke="${C.night}" stroke-width="12" stroke-linecap="round" stroke-dasharray="3 24"/>
    ${[[-20, -140, 1], [142, -168, 0.8]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M 0 0 C -52 -58 -48 -112 0 -112 C 48 -112 52 -58 0 0 Z" fill="${C.violet}" stroke="${C.white}" stroke-width="8"/><circle cx="0" cy="-72" r="17" fill="${C.white}"/></g>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["EXPLORE THE", "WORLD RUN"],
  tagline: "TRAVEL KINDLY, ONE KILOMETRE AT A TIME",
  dates: 'SEPTEMBER 14-27, 2027',
  occasion: "WORLD TOURISM DAY - SEPTEMBER 27",
  colors: C,
  distances: [5, 10, 21, 50],
  nameScale: 0.76,
  scene: (x, y, scale) => motif(x + 14 * scale, y - 30 * scale, scale * 0.86),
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
