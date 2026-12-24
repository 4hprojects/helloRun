'use strict';

/*
 * Which price period applies at a given moment. Shared by registration (what is charged)
 * and the public page (what is shown), so the two cannot disagree at a cutoff.
 *
 * - `endAt` is inclusive, except when another period starts at that same instant: then the
 *   new price applies.
 * - The event builder stores minutes only, so "until 23:59, then from 00:00" leaves up to a
 *   minute with no period. The ending period covers that gap.
 */
const MAX_GAP_MS = 60 * 1000;

function parseDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** A blank price is null, never zero: zero means "free" and must be entered on purpose. */
function parsePeriodAmount(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function getActivePricingPeriod(periods = [], now = new Date()) {
  const at = now.getTime();
  if (!Number.isFinite(at)) return null;
  const parsed = (Array.isArray(periods) ? periods : [])
    .map((period) => {
      const startAt = parseDate(period?.startAt);
      const endAt = parseDate(period?.endAt);
      if (!startAt || !endAt) return null;
      return {
        code: String(period.code || '').trim(),
        label: String(period.label || '').trim(),
        amount: parsePeriodAmount(period.amount),
        startAt,
        endAt
      };
    })
    .filter(Boolean);

  const startsNow = parsed.some((period) => period.startAt.getTime() === at);
  const active = parsed.find((period) => period.startAt.getTime() <= at && at <= period.endAt.getTime()
    && !(startsNow && period.endAt.getTime() === at && period.startAt.getTime() < at));
  if (active) return active;

  return parsed.find((period) => {
    const end = period.endAt.getTime();
    return period.startAt.getTime() <= at && end < at && parsed.some((next) => {
      const start = next.startAt.getTime();
      return start > at && start - end <= MAX_GAP_MS;
    });
  }) || null;
}

module.exports = { getActivePricingPeriod, parsePeriodAmount };
