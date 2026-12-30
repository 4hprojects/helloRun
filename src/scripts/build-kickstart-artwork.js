'use strict';

/*
 * Draws the artwork for one Kickstart Run edition, or for the 20.26K Year-End Run. This file
 * is the editable source.
 *
 *   node src/scripts/build-kickstart-artwork.js --year 2027
 *   node src/scripts/build-kickstart-artwork.js --theme year-end
 *   ... --distances 5,10,21    distances shown on the artwork
 *   ... --fee "FREE REGISTRATION"
 *   ... --out <dir>            default docs/campaigns/kickstart-run-<year>
 *
 * The text uses the Lato Black font, which must be installed. The app only needs the
 * exported images. The HelloRun logo is placed as it is, only scaled.
 */

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { DEFAULT_DISTANCES_KM, TAGLINE, getEdition } = require('../content/events/kickstart-run');
const { DISTANCE_KM, TAGLINE: YEAR_END_TAGLINE } = require('../content/events/year-end-run-2026');

const ROOT = path.resolve(__dirname, '../..');
const LOGO_PATH = path.join(__dirname, '../public/images/helloRun-icon.png');
const BRAND = Object.freeze({
  navy: '#07182f', blue: '#0f4c81', sky: '#5bb6e8', orange: '#f26b1d', amber: '#ff9a2e', aqua: '#2ee6c9', white: '#ffffff'
});

// Set from the theme before drawing.
let COLOR = BRAND;

const escapeXml = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function text(x, y, size, value, { fill = COLOR.white, anchor = 'start', italic = true, spacing = 0, weight = 900 } = {}) {
  return `<text x="${x}" y="${y}" font-family="Lato" font-weight="${weight}" font-style="${italic ? 'italic' : 'normal'}" font-size="${size}" letter-spacing="${spacing}" text-anchor="${anchor}" fill="${fill}">${escapeXml(value)}</text>`;
}

/** Contour lines: nested closed curves with a gentle wobble. */
function topography(cx, cy, rings, step, opacity) {
  let paths = '';
  for (let ring = 1; ring <= rings; ring += 1) {
    const points = [];
    for (let i = 0; i <= 90; i += 1) {
      const angle = (i / 90) * Math.PI * 2;
      const radius = ring * step * (1 + 0.14 * Math.sin(angle * 3 + ring * 0.45) + 0.07 * Math.cos(angle * 5 - ring * 0.3));
      points.push(`${(cx + radius * Math.cos(angle) * 1.25).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`);
    }
    paths += `<polygon points="${points.join(' ')}"/>`;
  }
  return `<g fill="none" stroke="${COLOR.sky}" stroke-width="1.6" opacity="${opacity}">${paths}</g>`;
}

/** Running-track bend: concentric lanes around one centre. */
function track(cx, cy, inner, lane, lanes) {
  let art = `<circle cx="${cx}" cy="${cy}" r="${inner + (lane * lanes) / 2}" fill="none" stroke="${COLOR.orange}" stroke-width="${lane * lanes}"/>`;
  for (let i = 0; i <= lanes; i += 1) {
    art += `<circle cx="${cx}" cy="${cy}" r="${inner + lane * i}" fill="none" stroke="${COLOR.white}" stroke-width="${Math.max(2, lane * 0.07)}" opacity="0.85"/>`;
  }
  return art;
}

/** A GPS route with a start dot and a finish pin. */
function route(points, width) {
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  const [startX, startY] = points[0];
  const [endX, endY] = points[points.length - 1];
  const r = width * 2;
  return `<path d="${d}" fill="none" stroke="${COLOR.navy}" stroke-width="${width * 2.4}" stroke-linejoin="round" stroke-linecap="round" opacity="0.55"/>
    <path d="${d}" fill="none" stroke="${COLOR.aqua}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${width * 2.6} ${width * 1.8}"/>
    <circle cx="${startX}" cy="${startY}" r="${r}" fill="${COLOR.aqua}" stroke="${COLOR.white}" stroke-width="${width * 0.7}"/>
    <path d="M${endX} ${endY} c ${-r * 0.5} ${-r * 1.1} ${-r * 1.4} ${-r * 1.7} ${-r * 1.4} ${-r * 2.8} a ${r * 1.4} ${r * 1.4} 0 1 1 ${r * 2.8} 0 c 0 ${r * 1.1} ${-r * 0.9} ${r * 1.7} ${-r * 1.4} ${r * 2.8} z" fill="${COLOR.orange}" stroke="${COLOR.white}" stroke-width="${width * 0.7}"/>
    <circle cx="${endX}" cy="${endY - r * 2.8}" r="${r * 0.55}" fill="${COLOR.white}"/>`;
}

/** Chequered starting line. */
function startLine(x, y, width, cell) {
  let art = '';
  for (let i = 0; i * cell < width; i += 1) {
    for (let row = 0; row < 2; row += 1) {
      art += `<rect x="${x + i * cell}" y="${y + row * cell}" width="${cell}" height="${cell}" fill="${(i + row) % 2 ? COLOR.navy : COLOR.white}"/>`;
    }
  }
  return art;
}

function svg(width, height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${COLOR.navy}"/><stop offset="1" stop-color="${COLOR.blue}"/>
    </linearGradient></defs>
    <rect width="${width}" height="${height}" fill="url(#bg)"/>${body}</svg>`;
}

/** Distance chips. Returns the markup; `x` is the left edge, or the centre when centred. */
function chips(x, y, height, distances, { centred = false } = {}) {
  const longest = Math.max(...distances.map((km) => `${km}K`.length));
  const width = height * Math.max(2.15, longest * 0.42);
  const gap = height * 0.28;
  const left = centred ? x - (distances.length * width + (distances.length - 1) * gap) / 2 : x;
  return distances.map((km, i) => {
    const cx = left + i * (width + gap);
    return `<rect x="${cx}" y="${y}" width="${width}" height="${height}" rx="${height * 0.22}" fill="${COLOR.white}"/>
      ${text(cx + width / 2, y + height * 0.73, height * 0.62, `${km}K`, { fill: COLOR.navy, anchor: 'middle' })}`;
  }).join('');
}

function pill(x, y, width, height, label) {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${COLOR.orange}"/>
    ${text(x + width / 2, y + height * 0.69, height * 0.5, label, { anchor: 'middle' })}`;
}

/** The unaltered mark, directly on the background, beside its name. */
function logoLockup(x, y, size) {
  return {
    markup: text(x + size * 1.2, y + size * 0.69, size * 0.54, 'HelloRun', { italic: false }),
    logo: { left: Math.round(x), top: Math.round(y), size }
  };
}

/** Largest size up to `size` at which an uppercase headline still fits `width`. */
const fit = (value, size, width) => Math.min(size, Math.floor(width / (String(value).length * 0.56)));

/**
 * Event cards crop the 3:1 cover to about 2.13:1 from the centre, so every word and the logo
 * stay between x=270 and x=1530. Only decoration goes outside that.
 */
function coverDesign({ headline, tagline, distances, fee, dates }) {
  const lockup = logoLockup(310, 52, 72);
  return {
    width: 1800,
    height: 600,
    logo: lockup.logo,
    body: `${topography(1420, 180, 16, 34, 0.22)}
      ${track(1900, 730, 250, 56, 4)}
      ${route([[1130, 450], [1220, 390], [1210, 300], [1300, 250], [1390, 290], [1430, 190], [1510, 150]], 9)}
      ${lockup.markup}
      ${text(302, 262, fit(headline[0], 138, 800), headline[0])}
      ${text(302, 388, fit(headline[1], 138, 800), headline[1], { fill: COLOR.amber })}
      ${text(312, 444, 34, tagline, { fill: COLOR.aqua, spacing: 1 })}
      ${text(312, 490, 27, `VIRTUAL RUN  •  ${dates}`, { italic: false, spacing: 1 })}
      ${chips(312, 510, 54, distances)}
      ${pill(distances.length > 1 ? 760 : 480, 510, 360, 54, fee)}
      <rect x="1225" y="510" width="295" height="54" rx="27" fill="${COLOR.navy}"/>
      ${text(1372, 547, 30, 'hellorun.online', { anchor: 'middle', italic: false })}`
  };
}

function squareDesign({ headline, tagline, distances, fee, dates }) {
  const lockup = logoLockup(70, 62, 84);
  return {
    width: 1080,
    height: 1080,
    logo: lockup.logo,
    body: `${topography(850, 210, 18, 32, 0.22)}
      ${track(1140, 1190, 300, 50, 4)}
      ${route([[600, 205], [690, 165], [745, 200], [850, 120], [900, 155], [990, 110]], 8)}
      ${lockup.markup}
      ${text(62, 390, fit(headline[0], 182, 950), headline[0])}
      ${text(62, 550, fit(headline[1], 182, 950), headline[1], { fill: COLOR.amber })}
      ${text(72, 622, 46, tagline, { fill: COLOR.aqua })}
      ${startLine(0, 660, 620, 18)}
      ${text(72, 752, 40, 'VIRTUAL RUN', { italic: false, spacing: 3 })}
      ${text(72, 808, 46, dates, { italic: false })}
      ${chips(72, 842, 80, distances)}
      ${pill(72, 950, 520, 78, fee)}
      <rect x="760" y="974" width="300" height="56" rx="28" fill="${COLOR.navy}"/>
      ${text(910, 1012, 32, 'hellorun.online', { anchor: 'middle', italic: false })}`
  };
}

function storyDesign({ headline, tagline, distances, fee, dates }) {
  const lockup = logoLockup(330, 180, 104);
  const centre = { anchor: 'middle' };
  return {
    width: 1080,
    height: 1920,
    logo: lockup.logo,
    body: `${topography(880, 420, 24, 34, 0.2)}
      ${track(540, 2240, 450, 62, 4)}
      ${route([[150, 1475], [270, 1405], [360, 1455], [500, 1390], [640, 1465], [780, 1400], [930, 1430]], 10)}
      ${lockup.markup}
      ${text(540, 560, fit(headline[0], 176, 960), headline[0], centre)}
      ${text(540, 724, fit(headline[1], 176, 960), headline[1], { ...centre, fill: COLOR.amber })}
      ${text(540, 808, 47, tagline, { ...centre, fill: COLOR.aqua })}
      ${startLine(0, 862, 1080, 24)}
      ${text(540, 1000, 50, 'VIRTUAL RUN', { ...centre, italic: false, spacing: 4 })}
      ${text(540, 1070, 56, dates, { ...centre, italic: false })}
      ${chips(540, 1112, 104, distances, { centred: true })}
      ${pill(230, 1248, 620, 100, fee)}
      <rect x="340" y="1515" width="400" height="76" rx="38" fill="${COLOR.navy}"/>
      ${text(540, 1566, 42, 'hellorun.online', { ...centre, italic: false })}`
  };
}

function linkDesign({ headline, tagline, distances, fee, dates }) {
  const lockup = logoLockup(64, 40, 68);
  return {
    width: 1200,
    height: 630,
    logo: lockup.logo,
    body: `${topography(960, 180, 14, 30, 0.22)}
      ${track(1260, 720, 210, 46, 4)}
      ${route([[760, 460], [830, 390], [820, 300], [920, 260], [1000, 300], [1060, 200], [1140, 170]], 8)}
      ${lockup.markup}
      ${text(56, 238, fit(headline[0], 124, 700), headline[0])}
      ${text(56, 350, fit(headline[1], 124, 700), headline[1], { fill: COLOR.amber })}
      ${text(64, 405, 34, tagline, { fill: COLOR.aqua })}
      ${text(64, 462, 30, `VIRTUAL RUN  •  ${dates}`, { italic: false })}
      ${chips(64, 486, 58, distances)}
      ${pill(64, 558, 400, 54, fee)}
      ${text(500, 595, 30, 'hellorun.online', { italic: false })}`
  };
}

/** Text-free: the event page draws its own title over the left side. */
function heroDesign(width, height, points = [[1150, 520], [1290, 420], [1270, 300], [1420, 240], [1570, 310], [1660, 180], [1860, 130]]) {
  const s = height / 667;
  const scaled = (points) => points.map(([x, y]) => [Math.round(width - (2000 - x) * s), Math.round(y * s)]);
  return {
    width,
    height,
    body: `${topography(width * 0.74, height * 0.34, 18, 36 * s, 0.26)}
      ${track(width * 1.01, height * 1.2, 290 * s, 64 * s, 4)}
      ${route(scaled(points), 11 * s)}
      <g transform="rotate(-8 ${width * 0.62} ${height * 0.9})">${startLine(width * 0.45, height * 0.86, width * 0.3, 26 * s)}</g>`
  };
}

/** Circular finisher badge on a transparent background, drawn at 1024. */
function badgeSvg({ top, big, bigSize }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <circle cx="512" cy="512" r="500" fill="${COLOR.orange}"/>
    <circle cx="512" cy="512" r="456" fill="${COLOR.white}"/>
    <circle cx="512" cy="512" r="432" fill="${COLOR.navy}"/>
    <circle cx="512" cy="512" r="400" fill="none" stroke="${COLOR.aqua}" stroke-width="14" stroke-dasharray="44 30"/>
    ${text(512, 330, 128, top, { anchor: 'middle' })}
    ${text(500, 600, bigSize, big, { fill: COLOR.amber, anchor: 'middle' })}
    <rect x="90" y="650" width="844" height="150" rx="30" fill="${COLOR.aqua}"/>
    ${text(512, 767, 118, 'FINISHER', { fill: COLOR.navy, anchor: 'middle' })}
    ${text(512, 885, 62, 'HelloRun', { anchor: 'middle', italic: false })}
  </svg>`;
}

function kickstartTheme(year) {
  getEdition(year);
  return {
    prefix: `kickstart-run-${year}`,
    colors: BRAND,
    headline: ['KICKSTART', `RUN ${year}`],
    tagline: TAGLINE.toUpperCase(),
    dates: `JANUARY 1-14, ${year}`,
    distances: DEFAULT_DISTANCES_KM,
    badge: { top: 'KICKSTART', big: year, bigSize: 300 }
  };
}

/** Dusk colours and gold set the year-end run apart from the January event. */
function yearEndTheme() {
  return {
    prefix: 'year-end-run-2026',
    colors: Object.freeze({ ...BRAND, navy: '#170f30', blue: '#5b2a68', sky: '#b79be0', aqua: '#ffd166' }),
    headline: ['20.26K', 'YEAR-END RUN'],
    tagline: YEAR_END_TAGLINE.toUpperCase(),
    dates: 'DECEMBER 25-31, 2026',
    // Ends left of the event page's registration card.
    heroWideRoute: [[900, 560], [985, 470], [970, 370], [1065, 320], [1150, 380], [1205, 270], [1300, 220]],
    distances: [DISTANCE_KM],
    badge: { top: 'YEAR-END', big: '20.26K', bigSize: 230 }
  };
}

async function render(design) {
  const layers = [];
  if (design.logo) {
    const { left, top, size } = design.logo;
    const input = await sharp(LOGO_PATH).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
    layers.push({ input, left, top });
  }
  const base = await sharp(Buffer.from(svg(design.width, design.height, design.body))).png().toBuffer();
  return sharp(base).composite(layers);
}

async function buildArtwork({ theme, distancesKm, fee = 'FREE REGISTRATION', outputDirectory }) {
  COLOR = theme.colors;
  const directory = outputDirectory || path.join(ROOT, 'docs/campaigns', theme.prefix);
  fs.mkdirSync(directory, { recursive: true });
  const details = {
    headline: theme.headline, tagline: theme.tagline, dates: theme.dates, distances: distancesKm || theme.distances, fee
  };
  const file = (suffix) => path.join(directory, `${theme.prefix}-${suffix}`);
  const jpeg = { quality: 88, mozjpeg: true };

  await (await render(coverDesign(details))).webp({ quality: 86 }).toFile(file('cover.webp'));
  await (await render(squareDesign(details))).jpeg(jpeg).toFile(file('square.jpg'));
  await (await render(storyDesign(details))).jpeg(jpeg).toFile(file('story.jpg'));
  await (await render(linkDesign(details))).jpeg(jpeg).toFile(file('link-preview.jpg'));
  await (await render(heroDesign(2000, 667, theme.heroWideRoute))).webp({ quality: 84 }).toFile(file('hero-wide.webp'));
  await (await render(heroDesign(900, 576))).webp({ quality: 84 }).toFile(file('hero-phone.webp'));

  const badge = Buffer.from(badgeSvg(theme.badge));
  await sharp(badge).png({ compressionLevel: 9, palette: true }).toFile(file('badge-1024.png'));
  await sharp(badge).resize(200, 200).png({ compressionLevel: 9 }).toFile(file('badge-200.png'));
  return fs.readdirSync(directory).filter((name) => name.startsWith(`${theme.prefix}-`)).map((name) => path.join(directory, name));
}

if (require.main === module) {
  const readArg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
  buildArtwork({
    theme: readArg('--theme') === 'year-end' ? yearEndTheme() : kickstartTheme(Number(readArg('--year'))),
    distancesKm: readArg('--distances')?.split(',').map(Number),
    fee: readArg('--fee'),
    outputDirectory: readArg('--out') && path.resolve(readArg('--out'))
  }).then((files) => {
    for (const name of files) console.log(`${path.relative(ROOT, name)}  ${Math.round(fs.statSync(name).size / 1024)} KB`);
  }).catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { buildArtwork, kickstartTheme, yearEndTheme };
