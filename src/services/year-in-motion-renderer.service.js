'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const QRCode = require('qrcode');
const fontkit = require('fontkit');
const { findShareCard } = require('./year-in-motion-story.service');
const { PLATFORM_BADGE_CODES } = require('../utils/badge-artwork');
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
    walkingDistance: formatMetric(summary.metrics.walkingDistanceMeters || 0, 'walkingDistanceMeters'), splitActivity: summary.metrics.walks > 0,
    alias: design.showName ? design.alias : '', metrics: design.metrics.filter((key) => summary.metrics[key] !== null).map((key) => ({ label: key === 'badges' && summary.coverage?.unresolvedBadges > 0 ? 'Confirmed badges' : METRICS[key], value: formatMetric(summary.metrics[key], key) })) };
}
function fittedText(value, width, maxSize, font = 'interExtraBold') {
  let size = maxSize;
  while (size > 14 && measureText(value, font, size) > width) size -= 1;
  if (measureText(value, font, size) > width) throw fail('This text does not fit. Choose a shorter display name.');
  return size;
}
function outlinedText(value, x, y, size, fill, family = 'YimBody') {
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
}
async function buildSvg(summary, input = {}, cardId) {
  if (cardId !== undefined) return buildHighlightSvg(summary, input, cardId);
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
  const text = (value, x, y, size, fill = ink, family = 'YimBody') => outlinedText(value, x, y, size, fill, family);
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
    ${data.splitActivity ? [
      text(data.distance, pad + 24, heroY + (landscape ? 60 : 110), fittedText(data.distance, (width - pad * 2) / 2 - 48, landscape ? 48 : 76), '#FFFDF8'),
      text('Running distance', pad + 24, heroY + (landscape ? 84 : 154), landscape ? 16 : 24, '#FFFDF8'),
      text(data.walkingDistance, width / 2 + 24, heroY + (landscape ? 60 : 110), fittedText(data.walkingDistance, (width - pad * 2) / 2 - 48, landscape ? 48 : 76), '#FFFDF8'),
      text('Walking distance', width / 2 + 24, heroY + (landscape ? 84 : 154), landscape ? 16 : 24, '#FFFDF8')
    ].join('') : text(data.distance, pad + 24, heroY + (landscape ? 66 : 116), fittedText(data.distance, width - pad * 2 - 48, landscape ? 72 : 132), '#FFFDF8')
      + text('Running distance', pad + 24, heroY + (landscape ? 88 : 168), landscape ? 16 : 24, '#FFFDF8')}
    ${metricCells}
    <image href="${qr}" x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}"/>
    ${text('hellorun.online', pad, height - pad - 28, landscape ? 24 : 30)}
    ${text(`${data.year} · ${data.period}`, pad, height - pad + 8, landscape ? 16 : 20)}
    ${text('Explore HelloRun', qrX, height - pad, landscape ? 16 : 20)}`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`);
}
function cardLabel(value, width, size) {
  let label = String(value || '').normalize('NFC');
  if (BODY_FACE.layout(label).glyphs.some(glyph => glyph.id === 0)) label = 'HelloRun achievement';
  if (measureText(label, 'interExtraBold', size) <= width) return label;
  const points = Array.from(label);
  while (points.length && measureText(points.join('') + '…', 'interExtraBold', size) > width) points.pop();
  return points.join('') + '…';
}
async function localBadgeImage(url) {
  const match = /^\/images\/badges\/([a-z0-9-]+)\.webp$/i.exec(url || '');
  if (!match || !PLATFORM_BADGE_CODES.has(match[1])) return '';
  try { return `data:image/png;base64,${(await sharp(path.resolve(__dirname, '../public/images/badges', `${match[1]}.webp`)).png().toBuffer()).toString('base64')}`; }
  catch (_) { return ''; }
}
async function buildHighlightSvg(summary, input, id) {
  if (!summary.allowedActions?.export) throw fail('No complete eligible summary is available to export.', 409);
  const design = normalizeDesign(input);
  if (!['square', 'story'].includes(design.size)) throw fail('Highlight images support square or story size.');
  const card = findShareCard(summary, id);
  const [width, height] = SIZES[design.size];
  const story = design.size === 'story';
  const pad = 64;
  const ink = design.theme === 'navy' ? '#F2EAD3' : '#0F172A';
  const paper = design.theme === 'navy' ? '#0F172A' : '#F2EAD3';
  const text = (value, x, y, size, fill = ink) => outlinedText(value, x, y, size, fill);
  const label = (value, x, y, size = 24, limit = width - pad * 2, fill = ink) => text(cardLabel(value, limit, size), x, y, size, fill);
  const y = story ? 650 : 440;
  const gap = story ? 160 : 96;
  const qrSize = story ? 224 : 168;
  const qrY = height - pad - qrSize - 24;
  const qr = await QRCode.toDataURL(CAMPAIGN_URL, { width: qrSize, margin: 4, errorCorrectionLevel: 'M', color: { dark: '#0F172A', light: '#FFFFFF' } });
  const facts = card.facts.slice(0, 6).map((fact, index) => {
    const x = pad + index % 2 * (width - pad * 2) / 2;
    const fy = y + Math.floor(index / 2) * gap;
    return text(fact.value, x, fy, fittedText(fact.value, (width - pad * 2) / 2 - 32, story ? 64 : 48))
      + label(fact.label, x, fy + 32, 21, (width - pad * 2) / 2 - 32)
      + (fact.detail ? label(fact.detail, x, fy + 60, 18, (width - pad * 2) / 2 - 32) : '');
  }).join('');
  let detail = '';
  if (card.type === 'rhythm') {
    const max = Math.max(1, ...card.months.flatMap(month => [month.running, month.walking]));
    const chartY = y + (story ? 330 : 150);
    const chartHeight = story ? 340 : 120;
    detail = card.months.map((month, index) => {
      const x = pad + index * (width - pad * 2) / 12;
      const bars = [['running', design.theme === 'navy' ? '#55B9E8' : '#075F87', 0], ['walking', design.theme === 'navy' ? '#FA9A4B' : '#A94C12', 24]].map(([key, fill, offset]) => {
        const h = Math.max(0, month[key] / max * chartHeight);
        return `<rect x="${x + offset}" y="${chartY + chartHeight - h}" width="20" height="${h}" fill="${fill}"/>`;
      }).join('');
      return bars + label(month.name, x, chartY + chartHeight + 28, 16, 64);
    }).join('') + label('Running', pad, chartY - 24, 20, 200, design.theme === 'navy' ? '#55B9E8' : '#075F87') + label('Walking', pad + 240, chartY - 24, 20, 200, design.theme === 'navy' ? '#FA9A4B' : '#A94C12');
  }
  if (card.type === 'achievements') {
    const badgeY = y + (story ? 240 : 90);
    const trophy = '<path d="M6 4h12v6a6 6 0 0 1-12 0V4Zm0 2H3v3a4 4 0 0 0 4 4m11-7h3v3a4 4 0 0 1-4 4m-5 3v4m-4 0h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
    detail = (await Promise.all(card.badges.map(async (badge, index) => {
      const x = pad + index * (width - pad * 2) / 3;
      const image = await localBadgeImage(badge.imageUrl);
      return (image ? `<image href="${image}" x="${x}" y="${badgeY}" width="56" height="56"/>` : `<g color="${ink}" transform="translate(${x},${badgeY}) scale(2)">${trophy}</g>`)
        + label(badge.name, x, badgeY + 80, 20, 280) + label(badge.date, x, badgeY + 106, 17, 280);
    }))).join('');
    detail += card.events.map((event, index) => label(`${event.name} · ${event.date}`, pad, badgeY + 150 + index * 28, 18, width - pad * 2)).join('');
  }
  const coverage = summary.coverage.unresolvedBadges > 0
    ? `${summary.coverage.unresolvedBadges} ${summary.coverage.unresolvedBadges === 1 ? 'award' : 'awards'} unresolved. Badge counts shown are confirmed only.` : '';
  const body = `<rect width="${width}" height="${height}" fill="${paper}"/>
    <path d="M820 0 Q1000 80 1080 250" stroke="#1495D1" stroke-width="24" fill="none"/>
    <image href="data:image/png;base64,${LOGO}" x="${pad}" y="48" width="48" height="48"/>
    ${text('HelloRun', pad + 64, 84, 32)}${text(summary.year, width - pad - 110, 84, 36)}
    ${design.showName && design.alias ? text(design.alias, pad, 140, fittedText(design.alias, width - pad * 2, 28)) : ''}
    ${label(card.title, pad, story ? 250 : 210, 38)}
    <rect x="${pad}" y="${story ? 320 : 250}" width="${width - pad * 2}" height="${story ? 210 : 130}" rx="16" fill="#075F87"/>
    ${text(card.headline, pad + 24, story ? 455 : 335, fittedText(card.headline, width - pad * 2 - 48, story ? 90 : 72), '#FFFDF8')}
    ${facts}${detail}
    ${coverage ? label(coverage, pad, qrY - 48, 18) : ''}
    <image href="${qr}" x="${width - pad - qrSize}" y="${qrY}" width="${qrSize}" height="${qrSize}"/>
    ${text('hellorun.online', pad, height - pad - 28, 28)}
    ${label(`${summary.year} · ${summary.period || 'Approved HelloRun activity'}`, pad, height - pad + 8, 18, width - pad * 2 - qrSize - 32)}
    ${label('Explore HelloRun', width - pad - qrSize, height - pad, 17, qrSize)}`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`);
}
async function renderPng(summary, input, cardId) {
  if (active >= 2) throw fail('Image rendering is busy. Please retry.', 429);
  active += 1;
  const start = Date.now();
  try { const png = await sharp(await buildSvg(summary, input, cardId)).png({ compressionLevel: 6 }).toBuffer(); health.renders += 1; return png; }
  catch (error) { health.renderFailures += 1; throw error; }
  finally { active -= 1; health.lastRenderMs = Date.now() - start; }
}
module.exports = { buildHighlightSvg, shareProjection, buildSvg, renderPng, CAMPAIGN_URL, fittedText };
