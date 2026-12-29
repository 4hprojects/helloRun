'use strict';

/*
 * Draws the artwork for Lunar Run 2027: red and gold lanterns. Layouts come from the Miles for
 * Learning builder; this file holds what Lunar Run changes. All shapes are drawn here.
 *
 *   node src/scripts/build-lunar-run-artwork.js [--out <dir>]
 */

const path = require('node:path');
const { buildArtwork } = require('./build-miles-for-learning-artwork');
const { SLUG } = require('../content/events/lunar-run-2027');

const C = Object.freeze({
  night: '#5c0a12', indigo: '#b3121f', violet: '#ffc94d', amber: '#ffc94d', paper: '#fff6e0', shade: '#ffe3b0', mint: '#ffd97a', white: '#ffffff'
});

/** A round lantern centred on (x,y), with a cord up to `cordTop` and a tassel below. */
function lantern(x, y, r, cordTop) {
  const cap = (top) => `<rect x="${x - r * 0.45}" y="${top}" width="${r * 0.9}" height="${r * 0.2}" rx="${r * 0.06}" fill="${C.amber}"/>`;
  const rib = (rx) => `<ellipse cx="${x}" cy="${y}" rx="${r * rx}" ry="${r * 0.82}" fill="none" stroke="${C.amber}" stroke-width="${r * 0.035}" opacity="0.8"/>`;
  const tassel = [-2, -1, 0, 1, 2].map((i) => (
    `<line x1="${x + i * r * 0.05}" y1="${y + r * 1.12}" x2="${x + i * r * 0.1}" y2="${y + r * 1.62}"/>`
  )).join('');
  return `<line x1="${x}" y1="${cordTop}" x2="${x}" y2="${y - r}" stroke="${C.amber}" stroke-width="${Math.max(2, r * 0.04)}"/>
    <circle cx="${x}" cy="${y}" r="${r * 1.35}" fill="${C.amber}" opacity="0.12"/>
    <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.82}" fill="#e02b25"/>
    ${rib(0.66)}${rib(0.3)}
    ${cap(y - r * 0.96)}${cap(y + r * 0.76)}
    <circle cx="${x}" cy="${y + r * 1.06}" r="${r * 0.1}" fill="${C.amber}"/>
    <g stroke="${C.amber}" stroke-width="${r * 0.045}" stroke-linecap="round">${tassel}</g>`;
}

/** Three lanterns over rolling hills, in the space the layouts give to the motif. */
function scene(x, y, scale) {
  const at = (dx, dy) => [x + dx * scale, y + dy * scale];
  const hang = (dx, dy, r, top) => lantern(...at(dx, dy), r * scale, y + top * scale);
  const hill = (dy, fill, opacity) => `<path d="M${at(-260, 30).join(' ')} Q ${at(-110, dy).join(' ')} ${at(30, -10).join(' ')} T ${at(260, -20).join(' ')} L ${at(260, 30).join(' ')} Z" fill="${fill}" opacity="${opacity}"/>`;
  return `${hang(-145, -210, 62, -340)}${hang(150, -185, 54, -330)}${hang(15, -270, 112, -430)}
    ${hill(-150, C.amber, 0.5)}${hill(-80, C.amber, 0.9)}`;
}

/** The badge emblem, fitted between the two name lines and the FINISHER band. */
function emblem(x, y) {
  return `${lantern(x - 180, y - 130, 52, y - 210)}${lantern(x + 180, y - 130, 52, y - 210)}${lantern(x, y - 125, 80, y - 210)}`;
}

const LUNAR = Object.freeze({
  slug: SLUG,
  name: ['LUNAR', 'RUN'],
  tagline: 'LIGHT UP A NEW BEGINNING',
  dates: 'FEBRUARY 1-7, 2027',
  occasion: 'CHINESE NEW YEAR',
  colors: C,
  scene,
  emblem,
  wideHeroInset: 850
});

if (require.main === module) {
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '';
  buildArtwork({ edition: LUNAR, outputDirectory: out && path.resolve(out) }).then((files) => {
    files.forEach((name) => console.log(name));
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { LUNAR };
