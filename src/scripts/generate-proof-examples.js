'use strict';

/**
 * Draws the recreated run-proof examples used in blog articles.
 *
 * Every value here is invented. Never copy values, crops, or dates from a participant
 * submission into this file: activity proof is private under the Privacy Policy.
 *
 * Usage: node src/scripts/generate-proof-examples.js
 */

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const OUTPUT_DIRECTORY = path.join(__dirname, '..', 'public', 'images', 'blog', 'examples');
const LABEL = 'RECREATED EXAMPLE';
const WIDTH = 1200;
const FONT = "font-family=\"Inter, 'Noto Sans', 'DejaVu Sans', Arial, sans-serif\"";

const text = (x, y, value, { size = 32, weight = 400, fill = '#0f172a', anchor = 'start' } = {}) => (
  `<text x="${x}" y="${y}" ${FONT} font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${value}</text>`
);
const box = (x, y, width, height, { fill = '#ffffff', stroke = '#cbd5e1', radius = 24 } = {}) => (
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
);

function frame(height, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">
    <rect width="${WIDTH}" height="${height}" fill="#eef2f7"/>
    ${content}
    <rect x="0" y="${height - 64}" width="${WIDTH}" height="64" fill="#1e293b"/>
    ${text(WIDTH / 2, height - 22, `${LABEL} · INVENTED VALUES`, { size: 28, weight: 700, fill: '#ffffff', anchor: 'middle' })}
  </svg>`;
}

function metricGrid(metrics, top, left = 110, columnWidth = 500) {
  return metrics.map(([label, value], index) => {
    const x = left + (index % 2) * columnWidth;
    const y = top + Math.floor(index / 2) * 130;
    return text(x, y, label, { size: 28, fill: '#475569' }) + text(x, y + 54, value, { size: 48, weight: 700 });
  }).join('');
}

function activity({ title, date, metrics }) {
  const hasHeader = Boolean(title || date);
  const top = hasHeader ? 250 : 120;
  const bottom = top + Math.ceil(metrics.length / 2) * 130;
  return frame(bottom + 104, `${box(50, 40, 1100, bottom - 40)}
    ${title ? text(110, 118, title, { size: 48, weight: 700 }) : ''}
    ${date ? text(110, 170, date, { size: 30, fill: '#475569' }) : ''}
    ${metricGrid(metrics, top)}`);
}

function dailySummary({ date, steps, distance, bars }) {
  const chart = bars.map((height, index) => (
    `<rect x="${610 + index * 62}" y="${400 - height}" width="38" height="${height}" rx="8" fill="#0d9488"/>`
  )).join('');
  return frame(540, `${box(50, 40, 1100, 400)}
    ${text(110, 118, 'Daily summary', { size: 48, weight: 700 })}
    ${text(110, 170, date, { size: 30, fill: '#475569' })}
    ${text(110, 250, 'Steps', { size: 28, fill: '#475569' })}${text(110, 304, steps, { size: 48, weight: 700 })}
    ${text(110, 360, 'Distance', { size: 28, fill: '#475569' })}${text(110, 412, distance, { size: 44, weight: 700 })}
    ${chart}`);
}

const clearRun = {
  title: 'Evening Run',
  date: '12 October 2026, 5:40 PM',
  metrics: [['Distance', '6.00 km'], ['Moving Time', '45:00'], ['Avg Pace', '7:30 /km'], ['Elevation Gain', '40 m']]
};

const uploadPreview = () => frame(760, `${box(110, 40, 980, 620)}
  ${text(160, 108, 'Activity Screenshot', { size: 34, weight: 700 })}
  ${box(160, 140, 880, 390, { fill: '#f8fafc', stroke: '#93c5fd', radius: 16 })}
  ${text(210, 206, clearRun.title, { size: 40, weight: 700 })}
  ${text(210, 250, clearRun.date, { size: 26, fill: '#475569' })}
  ${metricGrid(clearRun.metrics, 320, 210, 420)}
  ${box(690, 560, 165, 62, { stroke: '#1d4ed8', radius: 12 })}${text(772, 600, 'Replace', { size: 28, weight: 700, fill: '#1d4ed8', anchor: 'middle' })}
  ${box(875, 560, 165, 62, { stroke: '#1d4ed8', radius: 12 })}${text(957, 600, 'Remove', { size: 28, weight: 700, fill: '#1d4ed8', anchor: 'middle' })}
  ${text(160, 600, 'Check the preview first.', { size: 26, fill: '#475569' })}`);

function reviewComparison() {
  const rows = [
    ['Distance', '4.60 km', '6.40 km', 'Mismatch', '#b91c1c', '#fee2e2'],
    ['Duration', '48:00', '48:00', 'Matched', '#15803d', '#ffffff'],
    ['Activity date', '9 Oct 2026', 'Not detected', 'Check image', '#92400e', '#ffffff'],
    ['Activity type', 'Run', 'Not detected', 'Check image', '#92400e', '#ffffff']
  ];
  const columns = [100, 380, 640, 900];
  const header = ['Field', 'Submitted', 'Detected', 'Result']
    .map((label, index) => text(columns[index], 190, label, { size: 28, weight: 700, fill: '#475569' })).join('');
  const body = rows.map(([field, submitted, detected, result, color, background], index) => {
    const y = 220 + index * 82;
    return `<rect x="70" y="${y}" width="1060" height="78" fill="${background}"/>
      ${text(columns[0], y + 50, field, { size: 30, weight: 700 })}${text(columns[1], y + 50, submitted, { size: 30 })}
      ${text(columns[2], y + 50, detected, { size: 30 })}${text(columns[3], y + 50, result, { size: 30, weight: 700, fill: color })}`;
  }).join('');
  return frame(670, `${box(50, 40, 1100, 530)}${text(100, 118, 'Submitted versus detected', { size: 42, weight: 700 })}${header}${body}`);
}

const EXAMPLES = Object.freeze({
  'accepted-matching-metrics': () => activity({ title: 'Morning Walk', date: '6 October 2026, 6:15 AM', metrics: [['Distance', '4.20 km'], ['Moving Time', '50:24']] }),
  'accepted-date-visible': () => activity({ title: 'Lunch Run', date: '7 October 2026, 12:10 PM', metrics: [['Distance', '5.00 km'], ['Moving Time', '35:00'], ['Avg Pace', '7:00 /km'], ['Elevation Gain', '15 m']] }),
  'accepted-walk-with-steps': () => activity({ title: 'Park Walk', date: '8 October 2026, 5:30 PM', metrics: [['Distance', '3.00 km'], ['Moving Time', '39:00'], ['Steps', '4,100'], ['Elevation Gain', '10 m']] }),
  'clarification-date-before-start': () => activity({ title: 'Early Run', date: '3 October 2026, 5:50 AM', metrics: [['Distance', '3.50 km'], ['Moving Time', '28:00']] }),
  'rejected-distance-mismatch': () => activity({ title: 'Friday Run', date: '9 October 2026, 6:00 AM', metrics: [['Distance', '6.40 km'], ['Moving Time', '48:00']] }),
  'rejected-unclear-image': () => activity({ title: 'Night Run', date: '10 October 2026, 8:00 PM', metrics: [['Distance', '7.20 km'], ['Moving Time', '57:36']] }),
  'rejected-cycling-activity': () => activity({ title: 'Weekend Ride', date: '11 October 2026, 7:00 AM', metrics: [['Distance', '25.00 km'], ['Moving Time', '1:15:00'], ['Avg Speed', '20.0 km/h'], ['Activity Type', 'Ride']] }),
  'rejected-reused-activity': () => activity({ title: 'Track Run', date: '5 October 2026, 6:30 AM', metrics: [['Distance', '5.50 km'], ['Moving Time', '41:15'], ['First submission', 'Entry 1'], ['Submitted again', 'Entry 2']] }),
  'rejected-no-identity': () => frame(330, `${box(50, 40, 1100, 190)}
    ${['Type', 'Date', 'Distance', 'Time', 'Account'].map((label, index) => text(90 + index * 210, 110, label, { size: 26, fill: '#475569' })).join('')}
    ${['Run', '4 Oct 2026', '7.00 km', '56:00', 'Not shown'].map((value, index) => text(90 + index * 210, 175, value, { size: 30, weight: 700, fill: index === 4 ? '#b91c1c' : '#0f172a' })).join('')}`),
  'rejected-daily-summary': () => dailySummary({ date: '2 October 2026', steps: '8,000', distance: '5.60 km', bars: [40, 90, 150, 70, 180, 120, 60, 30] }),
  'rejected-duration-mismatch': () => activity({ title: 'Long Run', date: '1 October 2026, 5:00 AM', metrics: [['Distance', '8.00 km'], ['Moving Time', '1:00:00']] }),
  'review-comparison-mismatch': reviewComparison,
  'clear-activity-detail': () => activity(clearRun),
  'overcropped-metrics-only': () => activity({ metrics: clearRun.metrics }),
  'daily-total-summary': () => dailySummary({ date: '13 October 2026', steps: '12,000', distance: '8.40 km', bars: [60, 110, 80, 200, 140, 170, 90, 50] }),
  'upload-preview-clear': uploadPreview
});

async function renderExample(name) {
  const svg = EXAMPLES[name]();
  const image = sharp(Buffer.from(svg));
  if (name !== 'rejected-unclear-image') return image.webp({ quality: 88 }).toBuffer();

  // Blur the activity but keep the "recreated example" strip readable.
  const { height } = await image.metadata();
  const strip = await sharp(Buffer.from(svg)).extract({ left: 0, top: height - 64, width: WIDTH, height: 64 }).png().toBuffer();
  return sharp(await image.blur(11).png().toBuffer())
    .composite([{ input: strip, left: 0, top: height - 64 }])
    .webp({ quality: 88 })
    .toBuffer();
}

async function main() {
  for (const name of Object.keys(EXAMPLES)) {
    fs.writeFileSync(path.join(OUTPUT_DIRECTORY, `${name}.webp`), await renderExample(name));
  }
  console.log(`Wrote ${Object.keys(EXAMPLES).length} recreated examples.`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { EXAMPLES, LABEL, renderExample };
