'use strict';

/*
 * Draws the artwork for Sakura Strides 2027: a blossoming branch over a brush circle, in rose
 * and ink. Layouts come from the Miles for Learning builder. All shapes are drawn here; no
 * marathon logo or emblem is used.
 *
 *   node src/scripts/build-sakura-strides-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/sakura-strides-2027');

const C = Object.freeze({
  night: '#2b2233', indigo: '#6d3b57', violet: '#b98aa0', amber: '#ffb3c6', paper: '#fff6f8', shade: '#f3dde4', mint: '#ffdbe4', white: '#ffffff'
});

/** A five-petal cherry blossom with notched petals. */
function blossom(x, y, size, petal, turn = 0) {
  const petals = [0, 72, 144, 216, 288].map((angle) => `<path d="M0 0 C ${-size * 0.62} ${-size * 0.42} ${-size * 0.46} ${-size * 1.05} ${-size * 0.14} ${-size}
      L 0 ${-size * 0.84} L ${size * 0.14} ${-size} C ${size * 0.46} ${-size * 1.05} ${size * 0.62} ${-size * 0.42} 0 0 Z" fill="${petal}" transform="rotate(${angle + turn})"/>`).join('');
  return `<g transform="translate(${x} ${y})">${petals}<circle r="${size * 0.2}" fill="${C.indigo}"/><circle r="${size * 0.09}" fill="${C.white}"/></g>`;
}

/** A brush circle, a branch and blossoms, drawn around (0,0) at the bottom centre. */
function branch(x, y, scale) {
  const limb = (d, width) => `<path d="${d}" fill="none" stroke="${C.violet}" stroke-width="${width}" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M 120 -255 A 150 150 0 1 0 160 -150" fill="none" stroke="${C.shade}" stroke-width="16" stroke-linecap="round" opacity="0.55"/>
    ${limb('M-220 10 C -120 -60 -60 -90 30 -130 S 160 -220 215 -245', 20)}
    ${limb('M-60 -88 C -50 -140 -70 -175 -100 -205', 12)}
    ${limb('M55 -141 C 105 -120 150 -118 190 -90', 12)}
    ${blossom(-100, -210, 58, C.amber, 8)}${blossom(20, -140, 72, C.mint, -10)}${blossom(150, -228, 62, C.amber, 24)}
    ${blossom(188, -88, 46, C.mint, 12)}${blossom(-148, -44, 42, C.amber, -20)}
    ${blossom(-190, -150, 16, C.mint)}${blossom(70, -30, 20, C.amber, 30)}
  </g>`;
}

const SAKURA = Object.freeze({
  slug: SLUG,
  name: ['SAKURA', 'STRIDES'],
  tagline: 'EVERY STRIDE IN BLOOM',
  dates: 'MARCH 1-14, 2027',
  occasion: 'A MARATHON SEASON CHALLENGE',
  colors: C,
  distances: [5, 10, 21, 50],
  scene: (x, y, scale) => branch(x, y - 30 * scale, scale),
  emblem: (x, y) => branch(x, y + 30, 0.62),
  wideHeroInset: 805,
  wideHeroScale: 0.76
});

if (require.main === module) {
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '';
  buildArtwork({ edition: SAKURA, outputDirectory: out && path.resolve(out) }).then((files) => {
    files.forEach((name) => console.log(name));
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { SAKURA };
