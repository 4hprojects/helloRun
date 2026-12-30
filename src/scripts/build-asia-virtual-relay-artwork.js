'use strict';

/*
 * Draws the artwork for Asia Virtual Relay 2027: three joined route legs and a baton. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-asia-virtual-relay-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/asia-virtual-relay-2027');

const C = Object.freeze({
  night: '#0b1f4d', indigo: '#12617f', violet: '#f2663b', amber: '#ffd166', paper: '#f4fbfa', shade: '#dcf1ee', mint: '#6fd3c5', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M -215 40 C -190 -40 -120 -55 -82 -85" fill="none" stroke="${C.mint}" stroke-width="30" stroke-linecap="round"/>
    <path d="M -82 -85 C -30 -125 40 -90 78 -160" fill="none" stroke="${C.amber}" stroke-width="30" stroke-linecap="round"/>
    <path d="M 78 -160 C 110 -215 170 -225 200 -290" fill="none" stroke="${C.violet}" stroke-width="30" stroke-linecap="round"/>
    ${[[-82, -85], [78, -160]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="30" fill="${C.white}"/><circle cx="${x}" cy="${y}" r="13" fill="${C.night}"/>`).join('')}
    <g transform="translate(-70 -235) rotate(-28)"><rect x="-105" y="-24" width="210" height="48" rx="24" fill="${C.white}"/><rect x="-35" y="-24" width="70" height="48" fill="${C.amber}"/></g>
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["ASIA VIRTUAL", "RELAY"],
  tagline: "ONE LEG AT A TIME",
  dates: 'AUGUST 12-13, 2027',
  occasion: "AN INDIVIDUAL RELAY-INSPIRED RUN",
  colors: C,
  nameScale: 0.84,
  scene: (x, y, scale) => motif(x, y - 30 * scale, scale),
  emblem: (x, y) => motif(x, y - 4, 0.54),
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
