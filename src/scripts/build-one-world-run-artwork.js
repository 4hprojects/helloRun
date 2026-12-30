'use strict';

/*
 * Draws the artwork for One World Run 2027: a globe circled by a dotted route. Layouts come from the Miles for Learning
 * builder. All shapes are drawn here; no third-party logo or emblem is used.
 *
 *   node src/scripts/build-one-world-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/one-world-run-2027');

const C = Object.freeze({
  night: '#241454', indigo: '#4a35a8', violet: '#e0447c', amber: '#ffd23f', paper: '#faf8ff', shade: '#e9e3fb', mint: '#c9bcff', white: '#ffffff'
});

/** The motif, drawn around (0,0) at the bottom centre. */
function motif(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="0" cy="-130" r="145" fill="${C.violet}"/>
    ${[55, 105].map((w) => `<ellipse cx="0" cy="-130" rx="${w}" ry="145" fill="none" stroke="${C.mint}" stroke-width="7"/>`).join('')}
    ${[-205, -130, -55].map((y) => `<path d="M ${-Math.round(Math.sqrt(145 * 145 - (y + 130) ** 2))} ${y} H ${Math.round(Math.sqrt(145 * 145 - (y + 130) ** 2))}" stroke="${C.mint}" stroke-width="7"/>`).join('')}
    <ellipse cx="0" cy="-130" rx="215" ry="72" fill="none" stroke="${C.amber}" stroke-width="12" stroke-linecap="round" stroke-dasharray="26 22" transform="rotate(-18 0 -130)"/>
    ${[[-205, -63], [150, -240], [196, -176]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="24" fill="${C.amber}"/><circle cx="${x}" cy="${y}" r="9" fill="${C.white}"/>`).join('')}
  </g>`;
}

const ART = Object.freeze({
  slug: SLUG,
  name: ["ONE WORLD", "RUN"],
  tagline: "MOVING TOGETHER",
  dates: 'JUNE 1-14, 2027',
  occasion: "GLOBAL RUNNING DAY",
  colors: C,
  distances: [5, 10, 21, 50],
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
