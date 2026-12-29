'use strict';

/*
 * Draws the January Active Quest 2027 badges from the approved series badge art: greens
 * become the edition's navy, warm colours stay, and a "JANUARY 2027" plaque is added.
 *
 *   node src/scripts/build-january-quest-badges.js --source <dir with the series badge webp files>
 *
 * Writes to docs/campaigns/january-active-quest-2027/badges.
 */

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '../..');
const OUTPUT = path.join(ROOT, 'docs/campaigns/january-active-quest-2027/badges');
const LOGO_PATH = path.join(ROOT, 'assets/events/active-quest/active-quest-logo.webp');
const SIZE = 512;
const BADGES = Object.freeze({
  25: '25k-starter-quest', 50: '50k-active-quest', 75: '75k-momentum-quest',
  100: '100k-endurance-quest', 150: '150k-distance-quest', 200: '200k-ultra-quest'
});

// Navy ramp the greens are mapped onto, by brightness.
const DARK = [8, 18, 44];
const LIGHT = [112, 150, 214];

/** Recolours green, teal and blue pixels to navy; reds, ambers and creams are left alone. */
function toNavy(data, ramp = { dark: DARK, light: LIGHT }) {
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const cool = Math.max(g, b) - r;
    if (cool <= 0) continue;
    const light = Math.min(1, (0.3 * r + 0.59 * g + 0.11 * b) / 200);
    // Blend in gradually so anti-aliased edges do not fringe.
    const mix = Math.min(1, cool / 24);
    for (let c = 0; c < 3; c += 1) {
      data[i + c] = Math.round(data[i + c] * (1 - mix) + (ramp.dark[c] + (ramp.light[c] - ramp.dark[c]) * light) * mix);
    }
  }
  return data;
}

const JANUARY = Object.freeze({
  output: OUTPUT, label: 'JANUARY 2027', ramp: { dark: DARK, light: LIGHT }, fill: '#0b1b3a', stroke: '#ffb000', text: '#ffd36b'
});

const plaque = (edition) => `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
  <rect x="106" y="6" width="300" height="58" rx="29" fill="${edition.fill}" stroke="${edition.stroke}" stroke-width="6"/>
  <text x="256" y="46" font-family="Lato" font-weight="900" font-size="31" letter-spacing="1.5" text-anchor="middle" fill="${edition.text}">${edition.label}</text>
</svg>`;

async function editionBadge(sourcePath, edition) {
  const { data, info } = await sharp(sourcePath)
    .resize(SIZE, SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return sharp(toNavy(data, edition.ramp), { raw: info }).composite([{ input: Buffer.from(plaque(edition)) }]);
}

/** Six distance badges, plus one edition badge for participation, finish and rank awards. */
async function buildBadges({ sourceDirectory, edition = JANUARY, outputDirectory = edition.output }) {
  fs.mkdirSync(outputDirectory, { recursive: true });
  const sources = [
    ...Object.values(BADGES).map((name) => [`${name}.webp`, path.join(sourceDirectory, `${name}.webp`)]),
    ['edition.webp', LOGO_PATH]
  ];
  const files = [];
  for (const [name, source] of sources) {
    const target = path.join(outputDirectory, name);
    await (await editionBadge(source, edition)).webp({ quality: 90 }).toFile(target);
    files.push(target);
  }
  return files;
}

if (require.main === module) {
  const index = process.argv.indexOf('--source');
  if (index < 0) {
    console.error('--source <directory> is required.');
    process.exitCode = 1;
  } else {
    buildBadges({ sourceDirectory: path.resolve(process.argv[index + 1]) })
      .then((files) => files.forEach((name) => console.log(path.relative(ROOT, name))))
      .catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
  }
}

module.exports = { BADGES, JANUARY, buildBadges, toNavy };
