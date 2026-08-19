/**
 * Date & time utilities — the single source of truth for days and times.
 * Times are stored as "HH:MM" 24-hour strings; days as short keys ('mon'…).
 * Keeping both as stable primitives makes records human-readable in storage
 * and immune to timezone drift.
 */

import { settings } from './settings.js';

export const DAYS = [
  { key: 'mon', label: 'Monday', short: 'Mon', index: 1 },
  { key: 'tue', label: 'Tuesday', short: 'Tue', index: 2 },
  { key: 'wed', label: 'Wednesday', short: 'Wed', index: 3 },
  { key: 'thu', label: 'Thursday', short: 'Thu', index: 4 },
  { key: 'fri', label: 'Friday', short: 'Fri', index: 5 },
  { key: 'sat', label: 'Saturday', short: 'Sat', index: 6 },
  { key: 'sun', label: 'Sunday', short: 'Sun', index: 0 },
];

const BY_KEY = new Map(DAYS.map((day) => [day.key, day]));
const BY_INDEX = new Map(DAYS.map((day) => [day.index, day]));

export const isDayKey = (key) => BY_KEY.has(key);
export const dayByKey = (key) => BY_KEY.get(key) || null;
export const dayLabel = (key) => BY_KEY.get(key)?.label || 'Unknown day';
export const dayShort = (key) => BY_KEY.get(key)?.short || '—';

/** Today's day key, from the device clock. */
export const todayKey = (date = new Date()) => BY_INDEX.get(date.getDay()).key;

/**
 * Days ordered by the user's "week starts on" preference
 * (1 = Monday, 0 = Sunday — matches Date.getDay()).
 */
export function orderedDays(startsOn = settings.value('weekStartsOn')) {
  const start = Number(startsOn) === 0 ? 0 : 1;
  const ordered = [...DAYS].sort((a, b) => {
    const norm = (d) => (d.index - start + 7) % 7;
    return norm(a) - norm(b);
  });
  return ordered;
}

/* ---------------------------------------------------------------------------
   Times
   --------------------------------------------------------------------------- */

const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export const isValidTime = (value) => TIME_RE.test(String(value || '').trim());

/** "09:30" -> 570. Returns null when unparseable. */
export function toMinutes(value) {
  const match = TIME_RE.exec(String(value || '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** 570 -> "09:30" */
export function fromMinutes(total) {
  const safe = Math.max(0, Math.min(24 * 60 - 1, Math.round(Number(total) || 0)));
  const h = String(Math.floor(safe / 60)).padStart(2, '0');
  const m = String(safe % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/** Normalise loose input such as "9:5" or "0930" to "09:05" / "09:30". */
export function normaliseTime(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const digits = raw.replace(/[^\d]/g, '');
  let h;
  let m;
  if (raw.includes(':')) {
    [h, m] = raw.split(':');
  } else if (digits.length === 3) {
    h = digits.slice(0, 1);
    m = digits.slice(1);
  } else if (digits.length === 4) {
    h = digits.slice(0, 2);
    m = digits.slice(2);
  } else {
    h = digits;
    m = '0';
  }
  const hh = Number(h);
  const mm = Number(m);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh > 23 || mm > 59) return raw;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Display helper — 24h by default, which students read fastest on a grid. */
export const formatTime = (value) => (isValidTime(value) ? value : '—');

export const formatRange = (start, end) => `${formatTime(start)} — ${formatTime(end)}`;

/** Duration in minutes, or null when either end is invalid. */
export function durationMinutes(start, end) {
  const a = toMinutes(start);
  const b = toMinutes(end);
  if (a === null || b === null) return null;
  return b - a;
}

export function formatDuration(start, end) {
  const total = durationMinutes(start, end);
  if (total === null || total <= 0) return '';
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Minutes since midnight for "right now" — used by the Next class card. */
export const minutesNow = (date = new Date()) => date.getHours() * 60 + date.getMinutes();

/** Do [aStart,aEnd) and [bStart,bEnd) overlap? Inputs are "HH:MM". */
export function overlaps(aStart, aEnd, bStart, bEnd) {
  const a1 = toMinutes(aStart);
  const a2 = toMinutes(aEnd);
  const b1 = toMinutes(bStart);
  const b2 = toMinutes(bEnd);
  if ([a1, a2, b1, b2].some((v) => v === null)) return false;
  return a1 < b2 && b1 < a2;
}

/* ---------------------------------------------------------------------------
   Calendar dates (Phase 3 — appended, nothing above is changed)

   A due date is a calendar fact, not an instant, so it is stored as a plain
   "YYYY-MM-DD" local date string. That sidesteps every timezone/DST problem
   and keeps the stored record readable, exactly like the "HH:MM" times above.
   --------------------------------------------------------------------------- */

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Is this a real calendar date in YYYY-MM-DD form? */
export function isValidDate(value) {
  const match = DATE_RE.exec(String(value || '').trim());
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(y, m - 1, d);
  return (
    probe.getFullYear() === y && probe.getMonth() === m - 1 && probe.getDate() === d
  );
}

/** Date object -> "YYYY-MM-DD" using local time (never UTC-shifted). */
export function toISODate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "YYYY-MM-DD" -> Date at local midnight, or null when unparseable. */
export function parseISODate(value) {
  if (!isValidDate(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayISO = (date = new Date()) => toISODate(date);

/** -1 / 0 / 1, safe with invalid input (invalid sorts last). */
export function compareDate(a, b) {
  const va = isValidDate(a) ? a : '';
  const vb = isValidDate(b) ? b : '';
  if (va === vb) return 0;
  if (!va) return 1;
  if (!vb) return -1;
  return va < vb ? -1 : 1;
}

export function addDaysISO(value, days) {
  const date = parseISODate(value) || new Date();
  date.setDate(date.getDate() + Number(days || 0));
  return toISODate(date);
}

/** Whole days from `from` to `to` (negative = in the past). */
export function daysBetween(from, to) {
  const a = parseISODate(from);
  const b = parseISODate(to);
  if (!a || !b) return null;
  return Math.round((b - a) / 86400000);
}

/** The ISO date of the first day of `value`'s week, honouring weekStartsOn. */
export function startOfWeekISO(value = todayISO(), startsOn = settings.value('weekStartsOn')) {
  const date = parseISODate(value) || new Date();
  const start = Number(startsOn) === 0 ? 0 : 1;
  const shift = (date.getDay() - start + 7) % 7;
  date.setDate(date.getDate() - shift);
  return toISODate(date);
}

/** The day key ('mon'…'sun') for a calendar date. */
export function dayKeyForDate(value) {
  const date = parseISODate(value);
  return date ? todayKey(date) : null;
}

/**
 * Human due label: Yesterday / Today / Tomorrow / weekday within a week /
 * "12 Sep" / "12 Sep 2027" further out. Never throws on bad input.
 */
export function formatDueLabel(value, today = todayISO()) {
  if (!isValidDate(value)) return '';
  const diff = daysBetween(today, value);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';

  const date = parseISODate(value);
  if (diff > 1 && diff < 7) return dayLabel(todayKey(date));

  const day = date.getDate();
  const month = date.toLocaleString('en', { month: 'short' });
  const sameYear = date.getFullYear() === (parseISODate(today) || new Date()).getFullYear();
  return sameYear ? `${day} ${month}` : `${day} ${month} ${date.getFullYear()}`;
}

/** Due date + optional time, e.g. "Today · 18:00". */
export function formatDue(dateValue, timeValue, today = todayISO()) {
  const label = formatDueLabel(dateValue, today);
  if (!label) return '';
  return isValidTime(timeValue) ? `${label} · ${timeValue}` : label;
}

/* ---------------------------------------------------------------------------
   Months (Phase 5, M3 — appended, nothing above is changed)
   Used by the attendance history view to group records by calendar month.
   --------------------------------------------------------------------------- */

/** 'YYYY-MM-DD' -> 'YYYY-MM'. Returns '' for anything unparseable. */
export function monthKey(value) {
  return isValidDate(value) ? String(value).slice(0, 7) : '';
}

/** 'YYYY-MM' -> 'August 2026'. Returns '' when the key is malformed. */
export function formatMonthLabel(key) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(key || '').trim());
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return '';
  const date = new Date(year, month - 1, 1);
  return `${date.toLocaleString('en', { month: 'long' })} ${year}`;
}

/** Do two 'YYYY-MM-DD' dates fall in the same calendar month? */
export function isSameMonth(a, b) {
  const ka = monthKey(a);
  const kb = monthKey(b);
  return Boolean(ka) && ka === kb;
}
