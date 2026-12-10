/**
 * Locale-aware date/time helpers shared by the DOM UI and the 3D event cards.
 *
 * Dates in config are "wall-clock" values for the wedding location, so we format
 * them in UTC from their raw Y-M-D components. That way a guest in another
 * timezone still sees exactly the date the couple typed.
 */

/** Parse the leading YYYY-MM-DD of a string. Returns null when invalid. */
export function parseYMD(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(str || ''));
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3] };
}

/** Parse "HH:MM" (also finds it inside an ISO date-time). */
export function parseHM(str) {
  const m = /(?:^|T)(\d{1,2}):(\d{2})/.exec(String(str || ''));
  if (!m) return null;
  return { h: +m[1], min: +m[2] };
}

function utcDate(ymd) {
  return new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d));
}

export function formatDateLong(dateStr, locale) {
  const ymd = parseYMD(dateStr);
  if (!ymd) return '';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(utcDate(ymd));
}

export function formatDateShort(dateStr, locale) {
  const ymd = parseYMD(dateStr);
  if (!ymd) return '';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
  }).format(utcDate(ymd));
}

/** Individual locale-formatted parts for the big finale date. */
export function dateParts(dateStr, locale) {
  const ymd = parseYMD(dateStr);
  if (!ymd) return { day: '', month: '', year: '', weekday: '' };
  const d = utcDate(ymd);
  const f = (opts) => new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(d);
  return {
    day: f({ day: 'numeric' }),
    month: f({ month: 'long' }),
    year: f({ year: 'numeric' }),
    weekday: f({ weekday: 'long' }),
  };
}

export function formatTime(timeStr, locale) {
  const hm = parseHM(timeStr);
  if (!hm) return '';
  const d = new Date(Date.UTC(1970, 0, 1, hm.h, hm.min));
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(d);
}

export function formatTimeRange(start, end, locale) {
  const a = formatTime(start, locale);
  const b = formatTime(end, locale);
  if (a && b) return `${a} – ${b}`;
  return a || b || '';
}
