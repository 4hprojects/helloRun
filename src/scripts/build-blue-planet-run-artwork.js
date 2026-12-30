'use strict';

/*
 * Draws the artwork for Blue Planet Run 2027: fish and coral above rolling waves. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-blue-planet-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/blue-planet-run-2027');

const C = Object.freeze({
  night: '#062b4f', indigo: '#0e6ba8', violet: '#f2705c', amber: '#ffd166', paper: '#f3faff', shade: '#d9efff', mint: '#8fdcf2', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${[[-120, 0, 1], [105, 8, 0.8]].map(([x, y, k]) => `<g stroke="${C.violet}" stroke-width="${22 * k}" stroke-linecap="round" fill="none" transform="translate(${x} ${y})"><path d="M 0 0 V ${-150 * k}"/><path d="M 0 ${-60 * k} Q ${-55 * k} ${-70 * k} ${-55 * k} ${-130 * k}"/><path d="M 0 ${-85 * k} Q ${55 * k} ${-95 * k} ${52 * k} ${-165 * k}"/></g>`).join('')}
    ${[[10, -225, 1, C.amber], [115, -285, 0.65, C.mint], [-125, -290, 0.55, C.white]].map(([x, y, k, c]) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}"><ellipse cx="0" cy="0" rx="62" ry="36"/><path d="M 52 0 L 108 -38 V 38 Z"/><circle cx="-30" cy="-8" r="8" fill="${C.night}"/></g>`).join('')}
    ${[[5, C.mint], [42, C.white]].map(([y, c]) => `<path d="M -215 ${y} q 36 -30 72 0 t 72 0 t 72 0 t 72 0 t 72 0 t 72 0" fill="none" stroke="${c}" stroke-width="13" stroke-linecap="round"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["BLUE PLANET", "RUN"],
  nameScale: 0.86,
  tagline: "RUN FOR THE BLUE",
  dates: 'JUNE 2-8, 2027',
  occasion: "WORLD OCEANS DAY",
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
