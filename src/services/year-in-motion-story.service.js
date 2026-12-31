'use strict';

const { hash } = require('../utils/year-in-motion-identity');
const { formatMetric } = require('./year-in-motion-aggregate.service');
const SHARE_CARDS = new Set(['overview', 'running', 'walking', 'rhythm', 'highlights', 'achievements', 'goal']);
function formatRecapDate(value, timezone = 'Asia/Manila') {
  if (!value) return '';
  const calendar = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
  const date = new Date(calendar ? `${value}T00:00:00Z` : value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-PH', { month: 'long', day: 'numeric', year: 'numeric', timeZone: calendar ? 'UTC' : timezone }).format(date) : '';
}
function safeArtwork(value) {
  if (typeof value !== 'string' || !value || value.includes('..')) return '';
  if (/^\/images\/[a-z0-9/_-]+\.(?:png|webp|jpg|jpeg)$/i.test(value)) return value;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    const bases = [process.env.R2_PUBLIC_BASE_URL, process.env.APP_URL].filter(Boolean);
    return bases.some(base => { const allowed = new URL(base); return url.origin === allowed.origin && url.pathname.startsWith(allowed.pathname.replace(/\/$/, '') + '/'); }) ? url.href : '';
  } catch (_) { return ''; }
}
function buildRecapStory(summary) {
  const m = summary.metrics;
  const hasActivity = m.runs > 0 || m.walks > 0;
  const primary = (m.walks || 0) > m.runs || ((m.walks || 0) === m.runs && (m.walkingDistanceMeters || 0) > m.distanceMeters) ? 'walking' : 'running';
  const date = value => formatRecapDate(value, summary.timezone);
  const badgesLabel = summary.coverage.unresolvedBadges > 0 ? 'Confirmed badges' : 'Badges earned';
  const overview = { id: 'overview', type: 'overview', title: 'Your year in motion', headline: String(summary.year), description: summary.period || 'Approved HelloRun activity', facts: [
    { label: 'Running distance', value: formatMetric(m.distanceMeters, 'distanceMeters') },
    { label: 'Walking distance', value: formatMetric(m.walkingDistanceMeters || 0, 'walkingDistanceMeters') },
    { label: 'Unique runs', value: String(m.runs) }, { label: 'Unique walks', value: String(m.walks || 0) },
    { label: 'Events completed', value: String(m.completedEvents) }, { label: badgesLabel, value: formatMetric(m.badges, 'badges') }
  ] };
  const cards = [{ id: 'intro', type: 'intro', title: 'Your year', headline: !hasActivity ? 'Your next chapter starts here.' : primary === 'walking' ? 'Walking led your year.' : 'Your running year, in motion.', description: !hasActivity ? 'No eligible approved runs or walks yet. Your approved activities will appear here.' : 'Every approved run and walk has a place in your story.', facts: summary.highlights.firstActivity ? [{ label: 'First qualifying activity', value: date(summary.highlights.firstActivity.date) }] : [], shareCard: 'overview' }];
  for (const type of [primary, primary === 'walking' ? 'running' : 'walking']) {
    const walking = type === 'walking';
    const count = walking ? m.walks : m.runs;
    if (!count) continue;
    cards.push({ id: type, type: 'distance', title: walking ? 'Your walking year' : 'Your running year', headline: formatMetric(walking ? m.walkingDistanceMeters : m.distanceMeters, 'distanceMeters'), description: summary.status === 'incomplete' ? `Confirmed approved ${walking ? 'walks' : 'runs'}; coverage incomplete.` : `Your unique approved ${walking ? 'walks' : 'runs'}, counted once.`, activity: type, facts: [
      { label: walking ? 'Walks' : 'Runs', value: String(count) },
      { label: 'Active days', value: String(walking ? m.walkingActiveDays : m.activeDays) },
      { label: 'Active months', value: String(walking ? m.walkingActiveMonths : m.activeMonths) }
    ], shareCard: type });
  }
  if (hasActivity) cards.push({ id: 'rhythm', type: 'rhythm', title: 'Your rhythm', headline: `${m.activityActiveDays || 0} days in motion.`, description: 'A day with both a run and a walk counts once. Your distances stay separate.', facts: [{ label: 'Active days', value: String(m.activityActiveDays || 0) }, { label: 'Active months', value: String(m.activityActiveMonths || 0) }], months: summary.months.map(month => ({ month: month.month, name: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, month.month - 1, 1))), running: month.distanceMeters, walking: month.walkingDistanceMeters || 0 })), shareCard: 'rhythm' });
  const efforts = [
    summary.highlights.longest ? { label: 'Longest approved run', value: formatMetric(summary.highlights.longest.distanceMeters, 'distanceMeters'), detail: date(summary.highlights.longest.date) } : null,
    summary.highlights.longestWalk ? { label: 'Longest approved walk', value: formatMetric(summary.highlights.longestWalk.distanceMeters, 'distanceMeters'), detail: date(summary.highlights.longestWalk.date) } : null
  ].filter(Boolean);
  if (efforts.length) cards.push({ id: 'highlights', type: 'highlights', title: 'Memorable efforts', headline: 'Efforts to remember.', description: 'Real moments from your approved HelloRun year.', facts: efforts, shareCard: 'highlights' });
  if (m.badges > 0 || m.completedEvents > 0 || summary.coverage.unresolvedBadges > 0) cards.push({ id: 'achievements', type: 'achievements', title: 'Your achievements', headline: m.badges === null ? `${m.completedEvents} events completed.` : `${m.badges} ${summary.coverage.unresolvedBadges > 0 ? `confirmed badge${m.badges === 1 ? '' : 's'}` : `badge${m.badges === 1 ? '' : 's'} earned`}.`, description: 'Activity, event completion and award dates can belong to different years.', facts: [{ label: badgesLabel, value: formatMetric(m.badges, 'badges') }, { label: 'Events completed', value: String(m.completedEvents) }], badges: (summary.achievements?.badges || []).map(badge => ({ name: badge.name, date: date(badge.date), imageUrl: safeArtwork(badge.imageUrl) })), events: (summary.achievements?.events || []).map(event => ({ name: event.name, date: date(event.date), href: /^\/events\/[a-z0-9-]+$/i.test(event.href || '') ? event.href : '/my-registrations' })), shareCard: 'achievements' });
  if (summary.goal?.targetMeters) cards.push({ id: 'goal', type: 'goal', title: 'Your running goal', headline: `${Math.round(m.distanceMeters / summary.goal.targetMeters * 100)}% of your target.`, description: 'Chosen by you. Walking stays separate from this running goal.', progress: Math.min(100, m.distanceMeters / summary.goal.targetMeters * 100), facts: [{ label: 'Running distance', value: formatMetric(m.distanceMeters, 'distanceMeters') }, { label: 'Your target', value: formatMetric(summary.goal.targetMeters, 'distanceMeters') }], shareCard: 'goal' });
  cards.push({ ...overview, id: 'closing', type: 'closing', title: 'Keep your year', headline: 'Your year, ready to share.', description: 'Choose a ready-made summary or make it yours in Summary Studio.', shareCard: 'overview' });
  return { revision: hash([summary.revision, summary.policyVersion, summary.goal?.version || 0, cards, overview, 'recap-1']), primaryActivity: hasActivity ? primary : null, cards, overview };
}
function findShareCard(summary, id) {
  if (!SHARE_CARDS.has(id)) throw Object.assign(new Error('Choose an available recap highlight.'), { status: 400 });
  const story = buildRecapStory(summary);
  const card = id === 'overview' ? story.overview : story.cards.find(entry => entry.id === id);
  if (!card) throw Object.assign(new Error('This highlight has no qualifying data for the selected year.'), { status: 400 });
  return card;
}
module.exports = { buildRecapStory, findShareCard, formatRecapDate, safeArtwork };
