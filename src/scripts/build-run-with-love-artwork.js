'use strict';

/*
 * Draws the artwork for Run with Love 2027: two running trails that meet as a heart, in rose
 * and coral. Layouts come from the Miles for Learning builder. All shapes are drawn here.
 *
 *   node src/scripts/build-run-with-love-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/run-with-love-2027');

const C = Object.freeze({
  night: '#5a1230', indigo: '#b32458', violet: '#ff9d8a', amber: '#ff7f66', paper: '#fff1ec', shade: '#ffd5cc', mint: '#ffc2b4', white: '#ffffff'
});

/**
 * Two trails start together at the bottom point of the heart, one up each side, and meet at
 * the top. Drawn around (0,0) at the bottom point, 400 wide and 360 tall.
 */
function heart(x, y, scale) {
  const side = (s) => `M0 0 C ${s * 70} -70 ${s * 205} -140 ${s * 200} -245 C ${s * 196} -350 ${s * 55} -385 0 -285`;
  const trail = (s, color) => `<path d="${side(s)}" fill="none" stroke="${color}" stroke-width="52" stroke-linecap="round"/>
    <path d="${side(s)}" fill="none" stroke="${C.night}" stroke-width="6" stroke-linecap="round" stroke-dasharray="22 24"/>`;
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${trail(-1, C.amber)}${trail(1, C.paper)}
    <circle cx="0" cy="-285" r="30" fill="${C.mint}" stroke="${C.white}" stroke-width="10"/>
    <circle cx="0" cy="0" r="30" fill="${C.mint}" stroke="${C.white}" stroke-width="10"/>
  </g>`;
}

const RUN_WITH_LOVE = Object.freeze({
  slug: SLUG,
  name: ['RUN WITH', 'LOVE'],
  tagline: 'EVERY KILOMETRE SHOWS YOU CARE',
  dates: 'FEBRUARY 8-14, 2027',
  occasion: 'VALENTINE\'S DAY',
  colors: C,
  scene: (x, y, scale) => heart(x, y - 10 * scale, 0.92 * scale),
  emblem: (x, y) => heart(x, y + 40, 0.56),
  wideHeroInset: 805,
  wideHeroScale: 0.76,
  bareLogo: true
});

if (require.main === module) {
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '';
  buildArtwork({ edition: RUN_WITH_LOVE, outputDirectory: out && path.resolve(out) }).then((files) => {
    files.forEach((name) => console.log(name));
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { RUN_WITH_LOVE };
