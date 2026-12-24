'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const QRCode = require('qrcode');
const fontkit = require('fontkit');
const { measureText } = require('./race-bib-renderer.service');
const { formatMetric } = require('./year-in-motion-aggregate.service');
const { normalizeDesign, METRICS, SIZES, fail, health } = require('./year-in-motion.service');
const BODY_FACE = fontkit.openSync(require.resolve('@fontsource/inter/files/inter-latin-800-normal.woff2'));
const DISPLAY_FACE = fontkit.openSync(require.resolve('@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2'));
const LOGO = fs.readFileSync(path.resolve(__dirname, '../public/images/helloRun-icon.png')).toString('base64');
const CAMPAIGN_URL = 'https://hellorun.online/year-in-motion';
const escapeXml = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
let active = 0;
function shareProjection(summary, design) {
  if (!summary.allowedActions?.export) throw fail('No complete eligible summary is available to export.', 409);
  return { year: summary.year, period: summary.period || 'Approved HelloRun activity', distance: formatMetric(summary.metrics.distanceMeters, 'distanceMeters'),
    alias: design.showName ? design.alias : '', metrics: design.metrics.filter((key) => summary.metrics[key] !== null).map((key) => ({ label: METRICS[key], value: formatMetric(summary.metrics[key], key) })) };
}
function fittedText(value, width, maxSize, font = 'interExtraBold') {
  let size = maxSize;
  while (size > 14 && measureText(value, font, size) > width) size -= 1;
  if (measureText(value, font, size) > width) throw fail('This text does not fit. Choose a shorter display name.');
  return size;
}
async function buildSvg(summary, input = {}) {
  const design = normalizeDesign(input);
  const data = shareProjection(summary, design);
  const [width, height] = SIZES[design.size];
  const landscape = design.size === 'landscape';
  const story = design.size === 'story';
  const pad = landscape ? 48 : 64;
  const ink = design.theme === 'navy' ? '#F2EAD3' : '#0F172A';
  const background = design.theme === 'navy' ? '#0F172A' : '#F2EAD3';
  const heroY = landscape ? 205 : story ? 540 : 360;
  const gridY = landscape ? 330 : story ? 960 : 595;
  const gridWidth = width - pad * 2 - (landscape ? 230 : 0);
  const rowHeight = landscape ? 74 : story ? 170 : design.size === 'square' ? 88 : 100;
  const qrSize = landscape ? 160 : story ? 224 : 168;
  const qrX = width - pad - qrSize;
  const qrY = height - pad - qrSize - 24;
  const qr = await QRCode.toDataURL(CAMPAIGN_URL, { width: qrSize, margin: 4, errorCorrectionLevel: 'M', color: { dark: '#0F172A', light: '#FFFFFF' } });
  const text = (value, x, y, size, fill = ink, family = 'YimBody') => {
    const face = family === 'YimDisplay' ? DISPLAY_FACE : BODY_FACE;
    const layout = face.layout(String(value));
    if (layout.glyphs.some((glyph) => glyph.id === 0)) throw fail('Some display-name characters are not supported by this font. Choose another alias.');
    let cursor = 0;
    const paths = layout.glyphs.map((glyph, index) => {
      const position = layout.positions[index];
      const element = `<path transform="translate(${cursor + position.xOffset},${position.yOffset})" d="${glyph.path.toSVG()}"/>`;
      cursor += position.xAdvance;
      return element;
    }).join('');
    return `<g aria-label="${escapeXml(value)}" fill="${fill}" transform="translate(${x},${y}) scale(${size / face.unitsPerEm},${-size / face.unitsPerEm})">${paths}</g>`;
  };
  const metricCells = data.metrics.map((metric, index) => {
    const x = pad + index % 2 * gridWidth / 2;
    const y = gridY + Math.floor(index / 2) * rowHeight;
    return text(metric.value, x, y, fittedText(metric.value, gridWidth / 2 - 24, landscape ? 32 : 48))
      + text(metric.label, x, y + (landscape ? 25 : 36), landscape ? 16 : 22);
  }).join('');
  const body = `<rect width="${width}" height="${height}" fill="${background}"/>
    ${design.template === 'track' ? `<path d="M${width - 200},0 Q${width - 100},20 ${width},40" fill="none" stroke="#1495D1" stroke-width="24"/><path d="M0,${height - 48} Q48,${height - 24} 96,${height}" fill="none" stroke="#1495D1" stroke-width="20"/>` : ''}
    <image href="data:image/png;base64,${LOGO}" x="${pad}" y="${pad - 16}" width="48" height="48"/>
    ${text('HelloRun', pad + 64, pad + 20, 32)}${text(data.year, width - pad - 110, pad + 20, 36)}
    ${text('YEAR IN MOTION', pad, landscape ? 150 : 225, fittedText('YEAR IN MOTION', width - pad * 2, landscape ? 56 : 76, 'archivo'), ink, 'YimDisplay')}
    ${data.alias ? text(data.alias, pad, landscape ? 188 : 292, fittedText(data.alias, width - pad * 2, landscape ? 24 : 40)) : ''}
    <rect x="${pad}" y="${heroY}" width="${width - pad * 2}" height="${landscape ? 96 : 180}" rx="16" fill="#075F87"/>
    ${text(data.distance, pad + 24, heroY + (landscape ? 66 : 116), fittedText(data.distance, width - pad * 2 - 48, landscape ? 72 : 132), '#FFFDF8')}
    ${text('Total approved distance', pad + 24, heroY + (landscape ? 88 : 168), landscape ? 16 : 24, '#FFFDF8')}
    ${metricCells}
    <image href="${qr}" x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}"/>
    ${text('hellorun.online', pad, height - pad - 28, landscape ? 24 : 30)}
    ${text(`${data.year} · ${data.period}`, pad, height - pad + 8, landscape ? 16 : 20)}
    ${text('Explore HelloRun', qrX, height - pad, landscape ? 16 : 20)}`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`);
}
async function renderPng(summary, input) {
  if (active >= 2) throw fail('Image rendering is busy. Please retry.', 429);
  active += 1;
  const start = Date.now();
  try { const png = await sharp(await buildSvg(summary, input)).png({ compressionLevel: 6 }).toBuffer(); health.renders += 1; return png; }
  catch (error) { health.renderFailures += 1; throw error; }
  finally { active -= 1; health.lastRenderMs = Date.now() - start; }
}
module.exports = { shareProjection, buildSvg, renderPng, CAMPAIGN_URL, fittedText };
