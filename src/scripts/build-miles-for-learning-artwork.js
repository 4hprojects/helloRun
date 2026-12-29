'use strict';

/*
 * Draws the artwork for Miles for Learning 2027. This file is the editable source.
 *
 *   node src/scripts/build-miles-for-learning-artwork.js [--out <dir>]
 *
 * Motif: an open book whose pages lead into a path, on indigo. All shapes are drawn here; no
 * outside images are used. The text uses the Lato font, which must be installed. The HelloRun
 * logo is placed as it is, only scaled.
 */

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '../..');
const PREFIX = 'miles-for-learning-2027';
const LOGO_PATH = path.join(__dirname, '../public/images/helloRun-icon.png');

// Set from the edition before drawing.
let EDITION;
let C;

/** Editions with a long name shrink the title. */
const nameScale = () => EDITION.nameScale || 1;

function text(x, y, size, value, { fill = C.white, anchor = 'start', spacing = 0, weight = 900 } = {}) {
  return `<text x="${x}" y="${y}" font-family="Lato" font-weight="${weight}" font-size="${size}" letter-spacing="${spacing}" text-anchor="${anchor}" fill="${fill}">${value}</text>`;
}

/** Ruled notebook lines, faint, across the whole canvas. */
function ruled(width, height) {
  let art = '';
  for (let y = 56; y < height; y += 56) art += `<line x1="0" y1="${y}" x2="${width}" y2="${y}"/>`;
  return `<g stroke="${C.violet}" stroke-width="1.5" opacity="0.16">${art}</g>`;
}

/** Open book, drawn 400 wide around (0,0) at the bottom of the spine, then scaled. */
function book(x, y, scale) {
  const lines = (side) => [0, 1, 2, 3].map((i) => {
    const top = -128 + i * 26;
    return `<path d="M${side * 34} ${top + 6} q ${side * 68} -22 ${side * 136} 0" fill="none" stroke="${C.violet}" stroke-width="6" stroke-linecap="round" opacity="0.75"/>`;
  }).join('');
  const page = (side) => `<path d="M0 0 C ${side * 60} -36 ${side * 130} -36 ${side * 200} -8 L ${side * 200} -168 C ${side * 130} -200 ${side * 60} -192 0 -150 Z" fill="${side < 0 ? C.shade : C.paper}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M-214 -156 L-214 10 C -140 -18 -60 -14 0 24 C 60 -14 140 -18 214 10 L 214 -156 L 200 -160 L 200 -8 C 130 -36 60 -36 0 0 C -60 -36 -130 -36 -200 -8 L -200 -160 Z" fill="${C.amber}"/>
    ${page(-1)}${page(1)}${lines(-1)}${lines(1)}
    <line x1="0" y1="-150" x2="0" y2="0" stroke="${C.indigo}" stroke-width="5"/>
  </g>`;
}

/** A winding road that narrows into the distance, from (x1,y1) to (x2,y2). */
function road(x1, y1, x2, y2, width) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const c1 = [x1 + dx * 0.9, y1 + dy * 0.25];
  const c2 = [x1 - dx * 0.25, y1 + dy * 0.7];
  return `<path d="M${x1 - width / 2} ${y1} C ${c1[0] - width * 0.35} ${c1[1]} ${c2[0] - width * 0.12} ${c2[1]} ${x2 - width * 0.03} ${y2}
      L ${x2 + width * 0.03} ${y2} C ${c2[0] + width * 0.12} ${c2[1]} ${c1[0] + width * 0.35} ${c1[1]} ${x1 + width / 2} ${y1} Z" fill="${C.amber}" opacity="0.92"/>
    <path d="M${x1} ${y1} C ${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${x2} ${y2}" fill="none" stroke="${C.night}" stroke-width="${Math.max(3, width * 0.04)}" stroke-dasharray="${width * 0.2} ${width * 0.16}" stroke-linecap="round"/>
    <circle cx="${x2}" cy="${y2}" r="${width * 0.11}" fill="${C.mint}" stroke="${C.white}" stroke-width="${width * 0.035}"/>`;
}

/** The book with the path rising out of its spine. */
function bookScene(x, y, scale) {
  return `${road(x, y - 140 * scale, x + 90 * scale, y - 520 * scale, 120 * scale)}${book(x, y, scale)}`;
}

function frame(width, height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.night}"/><stop offset="1" stop-color="${C.indigo}"/>
    </linearGradient></defs>
    <rect width="${width}" height="${height}" fill="url(#bg)"/>${ruled(width, height)}${body}</svg>`;
}

function chips(x, y, height, { centred = false } = {}) {
  const distances = EDITION.distances || [5, 10, 21];
  const width = height * 2.15;
  const gap = height * 0.28;
  const left = centred ? x - (distances.length * width + (distances.length - 1) * gap) / 2 : x;
  return distances.map((km, i) => {
    const cx = left + i * (width + gap);
    return `<rect x="${cx}" y="${y}" width="${width}" height="${height}" rx="${height * 0.22}" fill="${C.white}"/>
      ${text(cx + width / 2, y + height * 0.72, height * 0.58, `${km}K`, { fill: C.night, anchor: 'middle' })}`;
  }).join('');
}

function pill(x, y, width, height, label) {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${C.amber}"/>
    ${text(x + width / 2, y + height * 0.68, height * 0.46, label, { anchor: 'middle', fill: C.night })}`;
}

/** The unaltered mark, directly on the background, beside its name. */
function lockup(x, y, size) {
  return {
    markup: text(x + size * 1.2, y + size * 0.69, size * 0.54, 'HelloRun'),
    logo: { left: Math.round(x), top: Math.round(y), size }
  };
}

/**
 * Event cards crop the 3:1 cover to about 2.13:1 from the centre, so every word and the logo
 * stay between x=270 and x=1530.
 */
function cover() {
  const mark = lockup(310, 46, 68);
  return {
    width: 1800,
    height: 600,
    logo: mark.logo,
    body: `${EDITION.scene(1360, 540, 0.82)}${mark.markup}
      ${text(306, 228, 98 * nameScale(), EDITION.name[0])}
      ${text(306, 332, 98 * nameScale(), `${EDITION.name[1]} 2027`, { fill: C.amber })}
      ${text(312, 386, 30, EDITION.tagline, { fill: C.mint })}
      ${text(312, 432, 27, `VIRTUAL RUN  •  ${EDITION.dates}`, { spacing: 1 })}
      ${text(312, 470, 24, EDITION.occasion, { fill: C.shade, spacing: 2, weight: 700 })}
      ${chips(312, 500, 54)}
      ${pill(EDITION.distances?.length > 3 ? 850 : 760, 500, 340, 54, 'FREE REGISTRATION')}`
  };
}

function square() {
  const mark = lockup(70, 58, 84);
  return {
    width: 1080,
    height: 1080,
    logo: mark.logo,
    body: `${EDITION.scene(850, 660, 0.8)}${mark.markup}
      ${text(66, 330, 112 * nameScale(), EDITION.name[0])}
      ${text(66, 450, 112 * nameScale(), EDITION.name[1], { fill: C.amber })}
      ${text(66, 570, 112, '2027')}
      ${text(72, 726, 44, EDITION.tagline, { fill: C.mint })}
      ${text(72, 790, 46, `VIRTUAL RUN  •  ${EDITION.dates}`, { weight: 700 })}
      ${text(72, 842, 32, EDITION.occasion, { fill: C.shade, spacing: 3, weight: 700 })}
      ${chips(72, 872, 80)}
      ${pill(72, 978, 520, 74, 'FREE REGISTRATION')}
      ${text(1010, 1026, 32, 'hellorun.online', { anchor: 'end' })}`
  };
}

function portrait() {
  const mark = lockup(70, 66, 92);
  return {
    width: 1080,
    height: 1350,
    logo: mark.logo,
    body: `${mark.markup}
      ${text(66, 330, 140 * nameScale(), EDITION.name[0])}
      ${text(66, 476, 140 * nameScale(), EDITION.name[1], { fill: C.amber })}
      ${text(66, 622, 140, '2027')}
      ${text(72, 696, 44, EDITION.tagline, { fill: C.mint })}
      ${EDITION.scene(780, 1010, 0.8)}
      ${text(72, 1088, 50, `VIRTUAL RUN  •  ${EDITION.dates}`, { weight: 700 })}
      ${text(72, 1140, 32, EDITION.occasion, { fill: C.shade, spacing: 3, weight: 700 })}
      ${chips(72, 1170, 72)}
      ${pill(72, 1262, 500, 68, 'FREE REGISTRATION')}
      ${text(1010, 1308, 32, 'hellorun.online', { anchor: 'end' })}`
  };
}

/** Story: nothing important in the top 250px or bottom 300px, where app controls sit. */
function story() {
  const mark = lockup(330, 260, 104);
  const mid = { anchor: 'middle' };
  return {
    width: 1080,
    height: 1920,
    logo: mark.logo,
    body: `${mark.markup}
      ${text(540, 530, 150 * nameScale(), EDITION.name[0], mid)}
      ${text(540, 690, 150 * nameScale(), EDITION.name[1], { ...mid, fill: C.amber })}
      ${text(540, 850, 150, '2027', mid)}
      ${text(540, 930, 46, EDITION.tagline, { ...mid, fill: C.mint })}
      ${EDITION.scene(520, 1335, 0.66)}
      ${text(540, 1408, 56, EDITION.dates, mid)}
      ${text(540, 1464, 34, EDITION.occasion, { ...mid, fill: C.shade, spacing: 2, weight: 700 })}
      ${chips(540, 1496, 88, { centred: true })}
      ${pill(250, 1610, 580, 90, 'FREE REGISTRATION')}
      ${text(540, 1800, 40, 'hellorun.online', mid)}`
  };
}

function link() {
  const mark = lockup(64, 36, 66);
  return {
    width: 1200,
    height: 630,
    logo: mark.logo,
    body: `${EDITION.scene(940, 560, 0.92)}${mark.markup}
      ${text(60, 212, 96 * nameScale(), EDITION.name[0])}
      ${text(60, 314, 96 * nameScale(), `${EDITION.name[1]} 2027`, { fill: C.amber })}
      ${text(64, 368, 31, EDITION.tagline, { fill: C.mint })}
      ${text(64, 420, 30, `VIRTUAL RUN  •  ${EDITION.dates}`, { weight: 700 })}
      ${text(64, 460, 24, EDITION.occasion, { fill: C.shade, spacing: 2, weight: 700 })}
      ${chips(64, 482, 58)}
      ${pill(64, 558, 400, 52, 'FREE REGISTRATION')}
      ${text(500, 594, 28, 'hellorun.online')}`
  };
}

/** Text-free: the event page and the certificate draw their own text over the left side. */
function hero(width, height) {
  const scale = height / 667;
  // Wide layouts may move the motif left, clear of the event page's registration card.
  const inset = width > 1500 && EDITION.wideHeroInset ? EDITION.wideHeroInset : 420;
  return { width, height, body: EDITION.scene(width - inset * scale, height - 50 * scale, 1.05 * scale * (width > 1500 && EDITION.wideHeroScale || 1)) };
}

/** Circular finisher badge on a transparent background, drawn at 1024. */
function badge() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <circle cx="512" cy="512" r="500" fill="${C.amber}"/>
    <circle cx="512" cy="512" r="456" fill="${C.white}"/>
    <circle cx="512" cy="512" r="432" fill="${C.indigo}"/>
    <circle cx="512" cy="512" r="400" fill="none" stroke="${C.mint}" stroke-width="14" stroke-dasharray="44 30"/>
    ${text(512, 232, 70 * nameScale(), EDITION.name[0], { anchor: 'middle' })}
    ${text(512, 330, 100 * nameScale(), EDITION.name[1], { anchor: 'middle', fill: C.amber })}
    ${EDITION.emblem(512, 575, 1.05)}
    <rect x="90" y="630" width="844" height="140" rx="30" fill="${C.mint}"/>
    ${text(512, 736, 108, 'FINISHER', { fill: C.night, anchor: 'middle' })}
    ${text(512, 856, 72, '2027', { anchor: 'middle' })}
  </svg>`;
}

async function render(design) {
  const layers = [];
  if (design.logo) {
    const { left, top, size } = design.logo;
    const input = await sharp(LOGO_PATH).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
    layers.push({ input, left, top });
  }
  const base = await sharp(Buffer.from(frame(design.width, design.height, design.body))).png().toBuffer();
  return sharp(base).composite(layers);
}

const MILES = Object.freeze({
  slug: PREFIX,
  name: ['MILES FOR', 'LEARNING'],
  tagline: 'EVERY STEP OPENS A PAGE',
  dates: 'JANUARY 18-24, 2027',
  occasion: 'INTERNATIONAL DAY OF EDUCATION',
  colors: Object.freeze({
    night: '#141043', indigo: '#322a8c', violet: '#8f86e8', amber: '#ffc247', paper: '#fdf8ec', shade: '#d9d0f0', mint: '#7fe3c4', white: '#ffffff'
  }),
  scene: bookScene,
  emblem: book
});

async function buildArtwork({ edition = MILES, outputDirectory } = {}) {
  EDITION = edition;
  C = edition.colors;
  const directory = outputDirectory || path.join(ROOT, 'docs/campaigns', edition.slug);
  fs.mkdirSync(directory, { recursive: true });
  const file = (suffix) => path.join(directory, `${edition.slug}-${suffix}`);
  const jpeg = { quality: 88, mozjpeg: true };

  await (await render(cover())).webp({ quality: 86 }).toFile(file('cover.webp'));
  await (await render(square())).jpeg(jpeg).toFile(file('square.jpg'));
  await (await render(portrait())).jpeg(jpeg).toFile(file('portrait.jpg'));
  await (await render(story())).jpeg(jpeg).toFile(file('story.jpg'));
  await (await render(link())).jpeg(jpeg).toFile(file('link-preview.jpg'));
  await (await render(hero(2000, 667))).webp({ quality: 84 }).toFile(file('hero-wide.webp'));
  await (await render(hero(900, 576))).webp({ quality: 84 }).toFile(file('hero-phone.webp'));

  const art = Buffer.from(badge());
  await sharp(art).png({ compressionLevel: 9, palette: true }).toFile(file('badge-1024.png'));
  await sharp(art).resize(200, 200).png({ compressionLevel: 9 }).toFile(file('badge-200.png'));
  return fs.readdirSync(directory).filter((name) => /\.(png|jpg|webp)$/.test(name)).map((name) => path.join(directory, name));
}

if (require.main === module) {
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '';
  buildArtwork({ outputDirectory: out && path.resolve(out) }).then((files) => {
    for (const name of files) console.log(`${path.relative(ROOT, name)}  ${Math.round(fs.statSync(name).size / 1024)} KB`);
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { buildArtwork, text };
