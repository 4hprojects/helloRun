'use strict';

/*
 * Draws the artwork for Flower Festival Run 2027: original flowers over pine hills. No festival
 * logo or mascot is used. Layouts come from the Miles for Learning builder.
 *
 *   node src/scripts/build-flower-festival-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/flower-festival-run-2027');

const C = Object.freeze({
  night: '#173b2c', indigo: '#2f6b4a', violet: '#9fc7a8', amber: '#ffb84d', paper: '#fdf6e9', shade: '#d7e8d6', mint: '#ffc3d4', white: '#ffffff'
});

function flower(x, y, size, petal) {
  const petals = [0, 60, 120, 180, 240, 300].map((angle) => (
    `<ellipse cx="${x}" cy="${y - size * 0.56}" rx="${size * 0.32}" ry="${size * 0.52}" fill="${petal}" transform="rotate(${angle} ${x} ${y})"/>`
  )).join('');
  return `${petals}<circle cx="${x}" cy="${y}" r="${size * 0.3}" fill="${C.amber}" stroke="${C.white}" stroke-width="${size * 0.07}"/>`;
}

/** A pine with its trunk base at (x,y). */
function pine(x, y, height) {
  const tier = (top, half, bottom) => `<path d="M${x} ${y - height * top} L ${x + height * half} ${y - height * bottom} L ${x - height * half} ${y - height * bottom} Z" fill="${C.violet}"/>`;
  return `<rect x="${x - height * 0.035}" y="${y - height * 0.2}" width="${height * 0.07}" height="${height * 0.2}" fill="${C.shade}"/>
    ${tier(1, 0.2, 0.62)}${tier(0.78, 0.27, 0.38)}${tier(0.55, 0.33, 0.14)}`;
}

/** Pines, hills and three blooms, drawn around (0,0) at the bottom centre. */
function garden(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${pine(-150, -20, 250)}${pine(165, -30, 290)}
    <path d="M-220 30 Q -110 -90 10 -30 T 220 -40 L 220 30 Z" fill="${C.shade}"/>
    ${flower(5, -190, 118, C.mint)}${flower(-120, -55, 66, C.paper)}${flower(120, -65, 74, '#e98ac4')}
  </g>`;
}

const FLOWER = Object.freeze({
  slug: SLUG,
  name: ['FLOWER', 'FESTIVAL RUN'],
  tagline: 'BLOOM WITH EVERY STEP',
  dates: 'FEBRUARY 1-28, 2027',
  occasion: 'PANAGBENGA SEASON, BAGUIO',
  distances: [5, 10, 21, 50],
  nameScale: 0.8,
  colors: C,
  scene: (x, y, scale) => garden(x + 20 * scale, y - 10 * scale, 0.76 * scale),
  emblem: (x, y) => garden(x, y + 25, 0.62),
  wideHeroInset: 880,
  wideHeroScale: 0.66
});

if (require.main === module) {
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '';
  buildArtwork({ edition: FLOWER, outputDirectory: out && path.resolve(out) }).then((files) => {
    files.forEach((name) => console.log(name));
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { FLOWER };
