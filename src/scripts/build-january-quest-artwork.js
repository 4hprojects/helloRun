'use strict';

/*
 * Draws the artwork for January Active Quest 2027. This file is the editable source.
 *
 *   node src/scripts/build-january-quest-artwork.js
 *   ... --out <dir>   default docs/campaigns/january-active-quest-2027
 *
 * The text uses the Lato Black font, which must be installed. The app only needs the
 * exported images. The Active Quest logo is placed as it is, only scaled.
 */

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { CAMPAIGN } = require('../content/events/january-active-quest-2027');

const ROOT = path.resolve(__dirname, '../..');
const PREFIX = CAMPAIGN.slug;
const LOGO_PATH = path.join(ROOT, 'assets/events/active-quest/active-quest-logo.webp');
const HELLORUN_LOGO_PATH = path.join(ROOT, 'src/public/images/helloRun-icon.png');
const DISTANCES = '25K  50K  75K  100K  150K  200K';

/** What one edition changes. `scene` draws the background picture around (cx, horizon). */
const JANUARY = Object.freeze({
  slug: PREFIX,
  month: 'JANUARY',
  dates: 'JANUARY 1–31, 2027',
  tagline: CAMPAIGN.tagline,
  colors: Object.freeze({
    navy: '#0b1b3a', dusk: '#1f3566', ridge: '#14274f', amber: '#ffb000', gold: '#ffd36b', ember: '#e8741e', white: '#ffffff'
  }),
  scene: null
});

// Set from the edition before drawing.
let EDITION = JANUARY;
let COLOR = JANUARY.colors;
const escapeXml = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function text(x, y, size, value, { fill = COLOR.white, anchor = 'start', spacing = 0, weight = 900 } = {}) {
  return `<text x="${x}" y="${y}" font-family="Lato" font-weight="${weight}" font-size="${size}" letter-spacing="${spacing}" text-anchor="${anchor}" fill="${fill}">${escapeXml(value)}</text>`;
}

/** Rounded label. */
function pill(x, y, width, height, label, { fill = COLOR.amber, color = COLOR.navy, size = height * 0.48 } = {}) {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${fill}"/>
    ${text(x + width / 2, y + height / 2 + size * 0.36, size, label, { fill: color, anchor: 'middle' })}`;
}

/**
 * A new year's sunrise: the sun sits on the horizon between two ridges and a road runs from
 * the bottom edge toward it. `horizon` is the y of the sun's centre.
 */
function sunrise(width, height, cx, horizon, r) {
  if (EDITION.scene) return EDITION.scene({ width, height, cx, horizon, r, colors: COLOR });
  let rays = '';
  for (let i = 0; i <= 10; i += 1) {
    const angle = Math.PI + (i / 10) * Math.PI;
    const at = (radius) => `${(cx + radius * Math.cos(angle)).toFixed(1)} ${(horizon + radius * Math.sin(angle)).toFixed(1)}`;
    rays += `M${at(r * 1.2)}L${at(r * 1.55)}`;
  }
  const depth = height - horizon;
  const ridge = (lift, fill) => {
    const points = [[0, 0.1], [0.12, 0.55], [0.27, 0.12], [0.42, 0.7], [0.58, 0.2], [0.72, 0.62], [0.86, 0.15], [1, 0.5]]
      .map(([fx, fy]) => `${Math.round(fx * width)},${Math.round(horizon + depth * lift - r * fy * 0.55)}`);
    return `<polygon points="0,${height} ${points.join(' ')} ${width},${height}" fill="${fill}"/>`;
  };
  return `<circle cx="${cx}" cy="${horizon}" r="${r * 1.9}" fill="url(#glow)"/>
    <path d="${rays}" stroke="${COLOR.gold}" stroke-width="${r * 0.08}" stroke-linecap="round"/>
    <circle cx="${cx}" cy="${horizon}" r="${r}" fill="url(#sun)"/>
    ${ridge(0.12, COLOR.dusk)}${ridge(0.45, COLOR.ridge)}
    <path d="M${cx - r * 0.05} ${horizon + depth * 0.1} C ${cx + r * 0.9} ${horizon + depth * 0.4} ${cx - r * 1.1} ${horizon + depth * 0.6} ${cx - r * 0.75} ${height}
      L ${cx + r * 0.75} ${height} C ${cx - r * 0.45} ${horizon + depth * 0.6} ${cx + r * 1.15} ${horizon + depth * 0.4} ${cx + r * 0.05} ${horizon + depth * 0.1} Z" fill="${COLOR.amber}"/>
    <path d="M${cx} ${horizon + depth * 0.1} C ${cx + r * 1.02} ${horizon + depth * 0.4} ${cx - r * 0.78} ${horizon + depth * 0.6} ${cx} ${height}"
      fill="none" stroke="${COLOR.navy}" stroke-width="${r * 0.045}" stroke-linecap="round" stroke-dasharray="${r * 0.17} ${r * 0.13}"/>`;
}

/** White tile behind the HelloRun mark, so the unaltered logo keeps its contrast. */
function lockup(x, y, size) {
  return {
    markup: `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.22}" fill="${COLOR.white}"/>
      ${text(x + size * 1.2, y + size * 0.69, size * 0.54, 'HelloRun')}`,
    logo: { file: HELLORUN_LOGO_PATH, left: Math.round(x + size * 0.12), top: Math.round(y + size * 0.12), size: Math.round(size * 0.76) }
  };
}

function svg(width, height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${COLOR.navy}"/><stop offset="1" stop-color="${COLOR.dusk}"/>
      </linearGradient>
      <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${COLOR.gold}"/><stop offset="0.6" stop-color="${COLOR.amber}"/><stop offset="1" stop-color="${COLOR.ember}"/>
      </linearGradient>
      <radialGradient id="glow">
        <stop offset="0" stop-color="${COLOR.ember}" stop-opacity="0.75"/><stop offset="1" stop-color="${COLOR.ember}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#bg)"/>${body}</svg>`;
}

const logo = (left, top, size) => ({ file: LOGO_PATH, left, top, size });

/**
 * Event cards crop the 3:1 cover to about 2.13:1 from the centre, so every word and both
 * logos stay between x=270 and x=1530.
 */
function coverDesign() {
  const mark = lockup(1246, 34, 58);
  return {
    width: 1800,
    height: 600,
    logos: [logo(296, 22, 150), mark.logo],
    body: `${sunrise(1800, 600, 1290, 390, 185)}${mark.markup}
      ${text(300, 262, 118, EDITION.month)}
      ${text(300, 376, 118, '2027', { fill: COLOR.amber })}
      ${text(304, 432, 34, EDITION.tagline, { fill: COLOR.gold })}
      ${text(304, 476, 27, `${EDITION.dates}  •  25K–200K`, { spacing: 1 })}
      ${pill(300, 500, 350, 58, 'FREE REGISTRATION')}
      ${pill(668, 500, 270, 58, 'hellorun.online', { fill: COLOR.white })}`
  };
}

function posterDesign() {
  const mid = { anchor: 'middle' };
  const mark = lockup(70, 1530, 56);
  return {
    width: 1080,
    height: 1620,
    logos: [logo(410, 26, 260), mark.logo],
    body: `${sunrise(1080, 1620, 540, 1105, 240)}
      ${text(540, 430, 180, EDITION.month, mid)}
      ${text(540, 600, 180, '2027', { ...mid, fill: COLOR.amber })}
      ${text(540, 672, 46, EDITION.tagline, { ...mid, fill: COLOR.gold })}
      <rect x="60" y="1250" width="960" height="250" rx="40" fill="${COLOR.navy}" opacity="0.92"/>
      ${text(540, 1318, 52, EDITION.dates, mid)}
      ${text(540, 1378, 40, DISTANCES, { ...mid, fill: COLOR.gold })}
      ${pill(230, 1404, 620, 82, 'FREE REGISTRATION')}
      ${mark.markup}`
  };
}

function squareDesign() {
  const mid = { anchor: 'middle' };
  const mark = lockup(788, 40, 56);
  return {
    width: 1080,
    height: 1080,
    logos: [logo(56, 26, 170), mark.logo],
    body: `${sunrise(1080, 1080, 540, 750, 145)}${mark.markup}
      ${text(540, 300, 150, EDITION.month, mid)}
      ${text(540, 440, 150, '2027', { ...mid, fill: COLOR.amber })}
      ${text(540, 504, 42, EDITION.tagline, { ...mid, fill: COLOR.gold })}
      <rect x="60" y="820" width="960" height="232" rx="40" fill="${COLOR.navy}" opacity="0.92"/>
      ${text(540, 882, 46, EDITION.dates, mid)}
      ${text(540, 938, 36, DISTANCES, { ...mid, fill: COLOR.gold })}
      ${pill(250, 960, 580, 72, 'FREE REGISTRATION')}`
  };
}

/** Story: nothing important in the top 250px or bottom 300px, where app controls sit. */
function storyDesign() {
  const mid = { anchor: 'middle' };
  const mark = lockup(70, 1570, 56);
  return {
    width: 1080,
    height: 1920,
    logos: [logo(430, 250, 220), mark.logo],
    body: `${sunrise(1080, 1920, 540, 1220, 200)}
      ${text(540, 630, 180, EDITION.month, mid)}
      ${text(540, 800, 180, '2027', { ...mid, fill: COLOR.amber })}
      ${text(540, 872, 46, EDITION.tagline, { ...mid, fill: COLOR.gold })}
      <rect x="60" y="1320" width="960" height="250" rx="40" fill="${COLOR.navy}" opacity="0.92"/>
      ${text(540, 1388, 52, EDITION.dates, mid)}
      ${text(540, 1448, 40, DISTANCES, { ...mid, fill: COLOR.gold })}
      ${pill(230, 1472, 620, 82, 'FREE REGISTRATION')}
      ${mark.markup}`
  };
}

function linkDesign() {
  const mark = lockup(948, 30, 52);
  return {
    width: 1200,
    height: 630,
    logos: [logo(56, 24, 150), mark.logo],
    body: `${sunrise(1200, 630, 930, 410, 170)}${mark.markup}
      ${text(56, 270, 122, EDITION.month)}
      ${text(56, 388, 122, '2027', { fill: COLOR.amber })}
      ${text(62, 446, 34, EDITION.tagline, { fill: COLOR.gold })}
      ${text(62, 492, 28, `${EDITION.dates}  •  25K–200K`, { spacing: 1 })}
      ${pill(56, 520, 360, 62, 'FREE REGISTRATION')}
      ${pill(434, 520, 250, 62, 'hellorun.online', { fill: COLOR.white })}`
  };
}

/** Text-free: the event page draws its own title over the left side. */
function heroDesign(width, height) {
  const r = height * 0.3;
  // Wide layouts may move the motif left, clear of the event page's registration card.
  const inset = width > 1500 && EDITION.wideHeroInset ? EDITION.wideHeroInset : r * 1.8;
  return { width, height, body: sunrise(width, height, width - inset, height * 0.62, r) };
}

const DESIGNS = Object.freeze({
  'cover.webp': coverDesign,
  'poster.jpg': posterDesign,
  'square.jpg': squareDesign,
  'story.jpg': storyDesign,
  'link-preview.jpg': linkDesign,
  'hero-wide.webp': () => heroDesign(2000, 667),
  'hero-phone.webp': () => heroDesign(900, 576)
});

async function render(design) {
  const layers = await Promise.all((design.logos || []).map(async ({ file, left, top, size }) => ({
    input: await sharp(file).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer(),
    left,
    top
  })));
  const base = await sharp(Buffer.from(svg(design.width, design.height, design.body))).png().toBuffer();
  return sharp(base).composite(layers);
}

async function buildArtwork({ edition = JANUARY, outputDirectory = path.join(ROOT, 'docs/campaigns', edition.slug) } = {}) {
  EDITION = edition;
  COLOR = edition.colors;
  fs.mkdirSync(outputDirectory, { recursive: true });
  const files = [];
  for (const [suffix, design] of Object.entries(DESIGNS)) {
    const image = await render(design());
    const target = path.join(outputDirectory, `${edition.slug}-${suffix}`);
    await (suffix.endsWith('.jpg') ? image.jpeg({ quality: 88, mozjpeg: true }) : image.webp({ quality: 86 })).toFile(target);
    files.push(target);
  }
  return files;
}

if (require.main === module) {
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : undefined;
  buildArtwork({ outputDirectory: out && path.resolve(out) }).then((files) => {
    for (const name of files) console.log(`${path.relative(ROOT, name)}  ${Math.round(fs.statSync(name).size / 1024)} KB`);
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { PREFIX, JANUARY, buildArtwork };
