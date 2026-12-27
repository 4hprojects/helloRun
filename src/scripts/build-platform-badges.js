'use strict';

/*
 * Draws the artwork for the badges HelloRun itself awards and writes one WebP per badge code to
 * src/public/images/badges. Run it after adding or changing a badge here:
 *   node src/scripts/build-platform-badges.js [outputDirectory]
 * The text uses the Lato Black font, which must be installed. The app only needs the WebP files.
 */

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const OUTPUT_DIRECTORY = path.join(__dirname, '../public/images/badges');
const LOGO_PATH = path.join(__dirname, '../public/images/helloRun-icon.png');
const SIZE = 512;
const COLOR = Object.freeze({
  orange: '#f25c0a', green: '#0a5c32', deep: '#063d22', gold: '#f3c35c', cream: '#fff5df', white: '#ffffff'
});

// Sky top, sky bottom, sun, far hills, near hills.
const SCENES = Object.freeze({
  dawn: ['#fff3d6', '#fbd68c', '#f98230', '#a9cf86', '#3f9b52'],
  day: ['#9fdcf5', '#e9f8ff', '#ffc93f', '#8fcf8a', '#2f9150'],
  golden: ['#ffd98a', '#ff9f4a', '#fff0b8', '#c98b3d', '#2b7a45'],
  dusk: ['#5b3f8f', '#f2725c', '#ffd166', '#7b4b82', '#24523f'],
  night: ['#0d1f4a', '#38589c', '#ffe9ad', '#27406f', '#0f3b33'],
  teal: ['#c9f3ea', '#59c3b0', '#ffe08a', '#3aa392', '#0f6d5c'],
  blue: ['#d6eaff', '#6fb1ef', '#ffffff', '#4a8bd0', '#1d5596']
});

const BANNER = Object.freeze({ community: '#0b74b5', distance: COLOR.orange, series: '#0b7a69', organiser: '#1b4f8f' });

const BADGES = Object.freeze([
  { code: 'hellorun-community', group: 'community', scene: 'day', lines: ['HELLORUN', 'COMMUNITY'], art: () => logoArt() },
  { code: 'global-distance-5k', group: 'distance', scene: 'dawn', lines: ['FIRST 5K'], stars: 1, art: () => numberArt('5K') },
  { code: 'global-distance-50k', group: 'distance', scene: 'day', lines: ['50K CLUB'], stars: 2, art: () => numberArt('50K') },
  { code: 'global-distance-100k', group: 'distance', scene: 'golden', lines: ['100K CLUB'], stars: 3, art: () => numberArt('100K') },
  { code: 'global-distance-500k', group: 'distance', scene: 'dusk', lines: ['500K CLUB'], stars: 4, art: () => numberArt('500K') },
  { code: 'global-distance-1000k', group: 'distance', scene: 'night', lines: ['1000K CLUB'], stars: 5, art: () => numberArt('1000K') },
  { code: 'active-quest-first-quest', group: 'series', scene: 'teal', lines: ['FIRST QUEST'], art: () => numberArt('1', 'QUEST') },
  { code: 'active-quest-triple-quest', group: 'series', scene: 'teal', lines: ['TRIPLE QUEST'], art: () => numberArt('3', 'MONTHS') },
  { code: 'active-quest-half-year-quest', group: 'series', scene: 'golden', lines: ['HALF-YEAR', 'QUEST'], art: () => numberArt('6', 'MONTHS') },
  { code: 'active-quest-year-round-quest', group: 'series', scene: 'dusk', lines: ['YEAR-ROUND', 'QUEST'], art: () => numberArt('12', 'MONTHS') },
  { code: 'active-quest-annual-quest-finisher', group: 'series', scene: 'night', lines: ['ANNUAL QUEST', 'FINISHER'], art: () => trophyArt() },
  { code: 'organiser-verified', group: 'organiser', scene: 'blue', lines: ['VERIFIED', 'ORGANIZER'], art: () => checkArt() },
  { code: 'organiser-first-published-event', group: 'organiser', scene: 'blue', lines: ['FIRST', 'EVENT'], art: () => flagArt() },
  { code: 'organiser-first-confirmed-registration', group: 'organiser', scene: 'blue', lines: ['FIRST', 'REGISTRATION'], art: () => ticketArt() },
  { code: 'organiser-five-published-events', group: 'organiser', scene: 'golden', lines: ['EVENT', 'BUILDER'], art: () => calendarArt() },
  { code: 'organiser-hundred-confirmed-registrations', group: 'organiser', scene: 'golden', lines: ['COMMUNITY', 'BUILDER'], art: () => peopleArt() }
]);

const point = (angle, radius) => {
  const radians = (angle * Math.PI) / 180;
  return [500 + radius * Math.sin(radians), 500 - radius * Math.cos(radians)].map((value) => Number(value.toFixed(1)));
};

function text(value, x, y, size, { fill = COLOR.white, stroke = COLOR.deep, width = 0, spacing = 0 } = {}) {
  const attributes = `x="${x}" y="${y}" font-family="Lato" font-weight="900" font-size="${size}" text-anchor="middle" letter-spacing="${spacing}"`;
  const outline = width ? `<text ${attributes} fill="${stroke}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round">${value}</text>` : '';
  return `${outline}<text ${attributes} fill="${fill}">${value}</text>`;
}

function star(x, y, radius, fill = COLOR.gold) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const angle = (index * Math.PI) / 5;
    const size = index % 2 ? radius * 0.45 : radius;
    return `${(x + size * Math.sin(angle)).toFixed(1)},${(y - size * Math.cos(angle)).toFixed(1)}`;
  });
  return `<polygon points="${points.join(' ')}" fill="${fill}"/>`;
}

function numberArt(value, label) {
  const size = { 1: 400, 2: 370, 3: 300, 4: 240, 5: 200 }[value.length];
  const middle = label ? 400 : 440;
  const number = text(value, 500, middle + size * 0.36, size, { width: 44, spacing: -4 });
  return label ? `${number}${text(label, 500, 648, 88, { fill: COLOR.gold, width: 26, spacing: 4 })}` : number;
}

function logoArt() {
  const logo = fs.readFileSync(LOGO_PATH).toString('base64');
  return `<circle cx="500" cy="425" r="248" fill="${COLOR.white}" stroke="${COLOR.gold}" stroke-width="14"/>
    <image x="318" y="235" width="364" height="376" href="data:image/png;base64,${logo}"/>`;
}

const outlined = (shape) => `<g stroke="${COLOR.deep}" stroke-width="22" stroke-linejoin="round" stroke-linecap="round">${shape}</g>`;

function trophyArt() {
  return `${outlined(`
    <path d="M372 285 C270 285 275 440 405 450 M628 285 C730 285 725 440 595 450" fill="none" stroke-width="62"/>
    <path d="M372 285 C270 285 275 440 405 450 M628 285 C730 285 725 440 595 450" fill="none" stroke="${COLOR.gold}" stroke-width="26"/>
    <path d="M360 235 H640 C640 400 610 500 500 515 C390 500 360 400 360 235 Z" fill="${COLOR.gold}"/>
    <path d="M470 512 H530 V580 H470 Z" fill="${COLOR.gold}"/>
    <path d="M395 580 H605 V640 H395 Z" fill="${COLOR.orange}"/>`)}
    ${star(500, 365, 82, COLOR.white)}`;
}

function checkArt() {
  const points = Array.from({ length: 24 }, (_, index) => {
    const angle = (index * Math.PI) / 12;
    const radius = index % 2 ? 190 : 225;
    return `${(500 + radius * Math.sin(angle)).toFixed(1)},${(435 - radius * Math.cos(angle)).toFixed(1)}`;
  });
  return `${outlined(`<polygon points="${points.join(' ')}" fill="${COLOR.orange}"/>`)}
    <path d="M398 440 L470 512 L606 362" fill="none" stroke="${COLOR.white}" stroke-width="58" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function flagArt() {
  return outlined(`<path d="M352 215 V670" fill="none" stroke-width="56"/><path d="M352 215 V670" fill="none" stroke="${COLOR.gold}" stroke-width="20"/>
    <path d="M378 235 C470 185 560 300 690 240 V455 C560 515 470 400 378 450 Z" fill="${COLOR.orange}"/>`) + star(530, 348, 76, COLOR.white);
}

function ticketArt() {
  return `<g transform="rotate(-12 500 440)">${outlined(`<path d="M275 315 H725 V390 A50 50 0 0 0 725 490 V565 H275 V490 A50 50 0 0 0 275 390 Z" fill="${COLOR.cream}"/>
    <path d="M598 335 V545" fill="none" stroke="${COLOR.orange}" stroke-width="14" stroke-dasharray="4 34"/>`)}
    <path d="M365 445 L422 502 L528 382" fill="none" stroke="${COLOR.green}" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

function calendarArt() {
  return `${outlined(`<rect x="310" y="245" width="380" height="385" rx="38" fill="${COLOR.cream}"/>
    <path d="M310 350 V283 A38 38 0 0 1 348 245 H652 A38 38 0 0 1 690 283 V350 Z" fill="${COLOR.orange}"/>
    <path d="M405 205 V280 M595 205 V280" fill="none" stroke-width="40"/>`)}
    ${text('5', 500, 588, 270, { fill: COLOR.green })}`;
}

function peopleArt() {
  const person = (x, y, scale, fill) => `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M-105 250 C-105 110 -60 70 0 70 C60 70 105 110 105 250 Z" fill="${fill}"/><circle cx="0" cy="0" r="66" fill="${COLOR.cream}"/></g>`;
  return outlined(`${person(345, 385, 0.95, COLOR.green)}${person(655, 385, 0.95, COLOR.green)}${person(500, 335, 1.25, COLOR.orange)}`);
}

function laurel(side) {
  return Array.from({ length: 7 }, (_, index) => {
    const angle = side * (62 + index * 10);
    return [-1, 1].map((edge) => {
      const [x, y] = point(angle, 423 + edge * 17);
      const turn = angle + (side > 0 ? 180 : 0) + (side > 0 ? -edge : edge) * 28 + (side > 0 ? 90 : -90) - side * 90;
      return `<ellipse cx="${x}" cy="${y}" rx="11" ry="28" transform="rotate(${turn} ${x} ${y})" fill="${COLOR.gold}"/>`;
    }).join('');
  }).join('');
}

function banner(lines, fill) {
  const tall = lines.length > 1;
  const top = tall ? 690 : 720;
  const bottom = tall ? 915 : 870;
  const longest = Math.max(...lines.map((line) => line.length));
  const size = Math.min(tall ? 98 : 112, Math.floor(700 / (longest * 0.7)));
  const gap = size * 1.02;
  const first = (top + bottom) / 2 - ((lines.length - 1) * gap) / 2 + size * 0.36;
  return `<path d="M70 ${top + 34} H190 V${bottom + 26} H70 L118 ${(top + bottom) / 2 + 30} Z M930 ${top + 34} H810 V${bottom + 26} H930 L882 ${(top + bottom) / 2 + 30} Z" fill="${COLOR.deep}" stroke="${COLOR.gold}" stroke-width="8"/>
    <rect x="125" y="${top}" width="750" height="${bottom - top}" rx="14" fill="${fill}" stroke="${COLOR.cream}" stroke-width="12"/>
    ${lines.map((line, index) => text(line, 500, first + index * gap, size, { spacing: 2 })).join('')}`;
}

function scene(name, wideSun) {
  const [top, bottom, sun, far, near] = SCENES[name];
  const rays = Array.from({ length: 12 }, (_, index) => {
    const angle = -82.5 + index * 15;
    const edge = (offset) => [500 + 700 * Math.sin(((angle + offset) * Math.PI) / 180), 560 - 700 * Math.cos(((angle + offset) * Math.PI) / 180)].map((value) => value.toFixed(0)).join(',');
    return `<polygon points="500,560 ${edge(-3.2)} ${edge(3.2)}" fill="${COLOR.white}" opacity="0.2"/>`;
  }).join('');
  const nightStars = name === 'night' ? [[270, 330], [350, 230], [650, 225], [735, 325], [500, 185]].map(([x, y]) => star(x, y, 17, COLOR.cream)).join('') : '';
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.75" stop-color="${bottom}"/></linearGradient>
    <clipPath id="window"><circle cx="500" cy="500" r="362"/></clipPath></defs>
    <g clip-path="url(#window)"><rect width="1000" height="1000" fill="url(#sky)"/>${rays}${nightStars}
      <circle cx="500" cy="${wideSun ? 470 : 560}" r="${wideSun ? 235 : 150}" fill="${sun}"/>
      <path d="M100 600 C230 500 330 540 460 610 C600 520 740 480 900 610 V1000 H100 Z" fill="${far}"/>
      <path d="M100 690 C300 600 520 640 640 670 C760 700 840 650 900 640 V1000 H100 Z" fill="${near}"/></g>`;
}

function buildBadgeSvg(badge) {
  const count = badge.stars || 0;
  const stars = Array.from({ length: count }, (_, index) => star(...point((index - (count - 1) / 2) * 17, 424), 34)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
    <circle cx="500" cy="500" r="492" fill="${COLOR.orange}"/><circle cx="500" cy="500" r="470" fill="${COLOR.green}"/>
    ${scene(badge.scene, badge.group === 'distance')}
    <circle cx="500" cy="500" r="368" fill="none" stroke="${COLOR.gold}" stroke-width="16"/>
    ${stars}${laurel(-1)}${laurel(1)}
    ${badge.art()}
    ${banner(badge.lines, BANNER[badge.group])}
  </svg>`;
}

async function buildPlatformBadges(outputDirectory = OUTPUT_DIRECTORY) {
  fs.mkdirSync(outputDirectory, { recursive: true });
  for (const badge of BADGES) {
    await sharp(Buffer.from(buildBadgeSvg(badge)))
      .resize(SIZE, SIZE)
      .webp({ quality: 88, alphaQuality: 100 })
      .toFile(path.join(outputDirectory, `${badge.code}.webp`));
  }
  return BADGES.length;
}

if (require.main === module) {
  buildPlatformBadges(process.argv[2])
    .then((count) => console.log(`Wrote ${count} badges.`))
    .catch((error) => { console.error(error); process.exitCode = 1; });
}

module.exports = { BADGES, buildPlatformBadges };
