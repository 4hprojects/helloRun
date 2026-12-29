'use strict';

/*
 * Draws the 1080 x 1350 image people post to Instagram. Text is drawn as shapes from the bundled
 * Inter font, so the result does not depend on the fonts installed on the server.
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const fontkit = require('fontkit');
const sharp = require('sharp');
const logger = require('../utils/logger');

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 80;
const TEXT_WIDTH = WIDTH - MARGIN * 2;
const PICTURE = Object.freeze({ left: MARGIN, top: 180, width: TEXT_WIDTH, height: 620 });
const PUBLIC_DIRECTORY = path.resolve(__dirname, '../public');
const LOGO_PATH = path.join(PUBLIC_DIRECTORY, 'images/helloRun-icon.png');
const MAX_PICTURE_BYTES = 8 * 1024 * 1024;
const PICTURE_TIMEOUT_MS = 4000;
const PICTURE_TYPES = /^image\/(jpeg|png|webp)\b/i;
const MAX_CACHED_CARDS = 60;

const openFont = (weight) => ['latin', 'latin-ext'].map((subset) => (
  fontkit.openSync(require.resolve(`@fontsource/inter/files/inter-${subset}-${weight}-normal.woff2`))
));
const FONTS = Object.freeze({ regular: openFont(500), bold: openFont(800) });

/** Splits text into runs by the font file that has each character. Unknown characters are dropped. */
function toRuns(text, fonts) {
  const runs = [];
  for (const character of Array.from(String(text || '').normalize('NFC'))) {
    const font = fonts.find((candidate) => candidate.hasGlyphForCodePoint(character.codePointAt(0)));
    if (!font) continue;
    const last = runs[runs.length - 1];
    if (last?.font === font) last.text += character;
    else runs.push({ font, text: character });
  }
  return runs;
}

function measure(text, fonts, size) {
  return toRuns(text, fonts).reduce((sum, run) => sum + (run.font.layout(run.text).advanceWidth / run.font.unitsPerEm) * size, 0);
}

function drawText(text, x, y, size, fonts, fill) {
  let cursor = x;
  const shapes = [];
  for (const run of toRuns(text, fonts)) {
    const scale = size / run.font.unitsPerEm;
    const layout = run.font.layout(run.text);
    layout.glyphs.forEach((glyph, index) => {
      const position = layout.positions[index];
      const shape = glyph.path.toSVG();
      if (shape) shapes.push(`<path transform="translate(${(cursor + position.xOffset * scale).toFixed(2)} ${y}) scale(${scale} ${-scale})" d="${shape}"/>`);
      cursor += position.xAdvance * scale;
    });
  }
  return `<g fill="${fill}">${shapes.join('')}</g>`;
}

function shorten(line, fonts, size) {
  const characters = Array.from(line);
  while (characters.length && measure(`${characters.join('').trimEnd()}…`, fonts, size) > TEXT_WIDTH) characters.pop();
  return `${characters.join('').trimEnd()}…`;
}

function wrap(text, fonts, size, maxLines) {
  const lines = [];
  let current = '';
  for (const word of String(text || '').trim().split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate, fonts, size) <= TEXT_WIDTH || !current) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  const fits = lines.length <= maxLines && lines.every((line) => measure(line, fonts, size) <= TEXT_WIDTH);
  if (fits) return { lines, fits };
  const kept = lines.slice(0, maxLines);
  if (lines.length > maxLines) kept[maxLines - 1] = `${kept[maxLines - 1]} ${lines[maxLines]}`;
  return { lines: kept.map((line) => (measure(line, fonts, size) <= TEXT_WIDTH ? line : shorten(line, fonts, size))), fits };
}

function fitTitle(title) {
  for (let size = 76; size > 48; size -= 4) {
    const { lines, fits } = wrap(title, FONTS.bold, size, 3);
    if (fits) return { lines, size };
  }
  return { lines: wrap(title, FONTS.bold, 48, 3).lines, size: 48 };
}

/** Only files HelloRun serves, or files in its own image storage. Anything else is refused. */
function resolvePictureSource(value) {
  const source = String(value || '').trim();
  if (!source) return null;
  if (source.startsWith('/') && !source.startsWith('//')) {
    const file = path.resolve(PUBLIC_DIRECTORY, `.${path.posix.normalize(source.split(/[?#]/)[0])}`);
    return file.startsWith(`${PUBLIC_DIRECTORY}${path.sep}`) ? { file } : null;
  }
  try {
    const storage = new URL(String(process.env.R2_PUBLIC_BASE_URL || '').trim());
    const url = new URL(source);
    return url.protocol === 'https:' && url.origin === storage.origin && !url.username ? { url: url.href } : null;
  } catch (_) {
    return null;
  }
}

async function readLimited(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_PICTURE_BYTES) throw new Error('Picture is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function loadPicture(value) {
  const source = resolvePictureSource(value);
  if (!source) return null;
  try {
    if (source.file) return await fs.readFile(source.file);
    const response = await fetch(source.url, { redirect: 'error', signal: AbortSignal.timeout(PICTURE_TIMEOUT_MS) });
    if (!response.ok || !PICTURE_TYPES.test(response.headers.get('content-type') || '')) return null;
    return await readLimited(response);
  } catch (error) {
    logger.warn('Share image picture could not be loaded:', { error: error.message });
    return null;
  }
}

async function buildPicture(input) {
  const { width, height } = PICTURE;
  const source = sharp(input, { limitInputPixels: 50_000_000 }).rotate();
  const { data, info } = await source.resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true });
  const { isOpaque } = await sharp(data).stats();
  const ratio = info.width / info.height;
  if (isOpaque && ratio > 1.2 && ratio < 1.9) return sharp(data).resize(width, height, { fit: 'cover' }).png().toBuffer();

  const front = await sharp(data).resize(width - (isOpaque ? 0 : 60), height - (isOpaque ? 0 : 60), { fit: 'inside' }).png().toBuffer();
  const back = isOpaque
    ? sharp(data).resize(width, height, { fit: 'cover' }).blur(28).modulate({ brightness: 0.8 })
    : sharp({ create: { width, height, channels: 4, background: '#ffffff' } });
  return back.composite([{ input: front, gravity: 'centre' }]).png().toBuffer();
}

async function drawCard({ kicker, title, details = [], imageUrl }) {
  const logo = await fs.readFile(LOGO_PATH);
  let picture;
  try {
    picture = await buildPicture(await loadPicture(imageUrl) || logo);
  } catch (error) {
    logger.warn('Share image picture could not be drawn:', { error: error.message });
    picture = await buildPicture(logo);
  }

  const heading = fitTitle(title);
  const titleTop = 950;
  const lineHeight = Math.round(heading.size * 1.14);
  const detailTop = titleTop + (heading.lines.length - 1) * lineHeight + 62;
  const detailLines = details.filter(Boolean).slice(0, 2).map((line) => wrap(line, FONTS.regular, 36, 1).lines[0]).filter(Boolean);
  const corner = `<svg width="${PICTURE.width}" height="${PICTURE.height}"><rect width="100%" height="100%" rx="36"/></svg>`;
  const background = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4e8"/><stop offset="1" stop-color="#e3f3fb"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="14" fill="#f25c0a"/>
    <rect x="${PICTURE.left - 3}" y="${PICTURE.top - 3}" width="${PICTURE.width + 6}" height="${PICTURE.height + 6}" rx="39" fill="#d5e2ea"/>
    ${drawText('HelloRun', 172, 124, 48, FONTS.bold, '#0f172a')}
    ${drawText(String(kicker || '').toUpperCase(), MARGIN, 868, 28, FONTS.bold, '#c2410c')}
    ${heading.lines.map((line, index) => drawText(line, MARGIN, titleTop + index * lineHeight, heading.size, FONTS.bold, '#0f172a')).join('')}
    ${detailLines.map((line, index) => drawText(line, MARGIN, detailTop + index * 50, 36, FONTS.regular, '#475569')).join('')}
    <rect x="${MARGIN}" y="1262" width="${TEXT_WIDTH}" height="2" fill="#cbd9e2"/>
    ${drawText('hellorun.online', MARGIN, 1308, 30, FONTS.bold, '#0369a1')}
  </svg>`;

  const rounded = await sharp(picture).composite([{ input: Buffer.from(corner), blend: 'dest-in' }]).png().toBuffer();
  const smallLogo = await sharp(logo).resize(76, 76, { fit: 'inside' }).png().toBuffer();
  return sharp(Buffer.from(background))
    .composite([{ input: rounded, left: PICTURE.left, top: PICTURE.top }, { input: smallLogo, left: MARGIN, top: 70 }])
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 88 })
    .toBuffer();
}

/**
 * The 1200 x 630 JPEG that social networks show under a shared link. The whole artwork stays visible.
 * Returns null when the picture is not allowed or cannot be loaded.
 */
async function renderLinkImage(imageUrl) {
  const input = await loadPicture(imageUrl);
  if (!input) return null;
  const size = { width: 1200, height: 630 };
  const { data } = await sharp(input, { limitInputPixels: 50_000_000 }).rotate()
    .flatten({ background: '#ffffff' }).png().toBuffer({ resolveWithObject: true });
  const front = await sharp(data).resize({ ...size, fit: 'inside' }).png().toBuffer();
  return sharp(data).resize({ ...size, fit: 'cover' }).blur(28).modulate({ brightness: 0.8 })
    .composite([{ input: front, gravity: 'centre' }])
    .jpeg({ quality: 86 })
    .toBuffer();
}

const cards = new Map();

/** Identical cards are drawn once. Simultaneous requests share the same drawing. */
function renderShareCard(card) {
  const key = crypto.createHash('sha256').update(JSON.stringify(card)).digest('hex');
  if (cards.has(key)) {
    const cached = cards.get(key);
    cards.delete(key);
    cards.set(key, cached);
    return cached;
  }
  const drawing = drawCard(card).catch((error) => {
    cards.delete(key);
    throw error;
  });
  cards.set(key, drawing);
  if (cards.size > MAX_CACHED_CARDS) cards.delete(cards.keys().next().value);
  return drawing;
}

module.exports = { WIDTH, HEIGHT, renderShareCard, renderLinkImage, resolvePictureSource };
