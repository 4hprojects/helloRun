'use strict';

// Announcements start at midnight in the business timezone, independent of the runner's recap timezone.
function announcementForDate(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit'
  }).formatToParts(now).filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]));
  const year = parts.month === 12 ? parts.year : parts.month === 1 ? parts.year - 1 : 0;
  if (year < 2026) return null;
  if (parts.month === 12) return {
    year, period: 'preview', title: `Your ${year} year-to-date preview`,
    message: 'Explore your approved HelloRun activity so far. Your recap continues to update.',
    href: `/runner/year-in-motion?year=${year}`
  };
  if (parts.month === 1) return {
    year, period: 'recap', title: `Your ${year} full-year recap`,
    message: 'Explore your year in motion. Your recap can update when activity is approved or corrected.',
    href: `/runner/year-in-motion?year=${year}`
  };
  return null;
}
module.exports = { announcementForDate };
