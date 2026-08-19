/**
 * Exams — entity definition, validation, derived state and CRUD.
 * Phase 5, M1 (data layer only — no DOM, no rendering, no integration).
 * Storage key: `studenthub.v1.exams` (array of exam records).
 *
 * Record shape (PHASE 5 spec v2 §A1):
 * { id, subjectId, title, date, startTime, endTime, location, notes,
 *   cancelled, createdAt, updatedAt }
 *
 * `cancelled` is the ONLY stored status: "upcoming" and "past" are facts
 * derivable from the date and the clock, and a stored "done" flag would drift
 * from reality the moment a student forgets to tick it.
 *
 * Exams reference subjects by id only. Per decision D1 a deleted subject
 * KEEPS its exams and unlinks them — an exam ("Mock paper") is still a real
 * event without a subject.
 */

import { createCollection } from '../core/collection.js';
import {
  compareDate,
  daysBetween,
  isValidDate,
  isValidTime,
  minutesNow,
  normaliseTime,
  todayISO,
  toMinutes,
} from '../core/datetime.js';

export const LIMITS = Object.freeze({
  title: 80,
  location: 60,
  notes: 500,
});

/** Display cap for a countdown that has stopped being actionable. */
const WEEKS_FROM_DAYS = 14;

const str = (value, max) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const multiline = (value, max) => String(value ?? '').trim().slice(0, max);

/**
 * Read a time defensively.
 *
 * `normaliseTime()` is deliberately lenient because Phase 2 built it for typed
 * input ("930" -> "09:30"), which means it also turns garbage such as "xx"
 * into "00:00". That is fine for a keyboard, wrong for storage: sanitizing a
 * corrupt record must never invent midnight. A value is only considered a time
 * if it actually contains a digit.
 *
 * @returns {{provided: boolean, value: string}}
 */
function readTime(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return { provided: false, value: '' };
  if (!/\d/.test(raw)) return { provided: true, value: '' };
  const normalised = normaliseTime(raw);
  return { provided: true, value: isValidTime(normalised) ? normalised : '' };
}

/**
 * Shrink a record to the known shape; return null to drop it entirely.
 *
 * Repair rather than destroy (Phase 3/4 convention): a malformed time is
 * cleared but the exam survives. Only a record with no usable title or date
 * is dropped, because it cannot be placed on a timeline or named in a list.
 */
function sanitizeExam(record) {
  if (!record || typeof record !== 'object') return null;

  const title = str(record.title, LIMITS.title);
  if (!title) return null;

  const date = isValidDate(record.date) ? record.date : '';
  if (!date) return null;

  const startTime = readTime(record.startTime).value;

  let endTime = readTime(record.endTime).value;
  // An end time is meaningless without a start, and cannot precede it.
  if (!startTime) endTime = '';
  else if (endTime && toMinutes(endTime) <= toMinutes(startTime)) endTime = '';

  const now = new Date().toISOString();

  return {
    id: String(record.id || ''),
    subjectId: record.subjectId ? String(record.subjectId) : '',
    title,
    date,
    startTime,
    endTime,
    location: str(record.location, LIMITS.location),
    notes: multiline(record.notes, LIMITS.notes),
    cancelled: record.cancelled === true,
    createdAt: record.createdAt || now,
    updatedAt: record.updatedAt || record.createdAt || now,
  };
}

export const exams = createCollection('exams', sanitizeExam);

/* ---------------------------------------------------------------------------
   Derived state (spec §A2) — computed, never stored.
   Every helper accepts an explicit `today`/`now` so behaviour is testable at
   any boundary without touching the system clock.
   --------------------------------------------------------------------------- */

/** An exam with a start time but no end time: started, end unknown. */
export function hasStarted(exam, today = todayISO(), now = minutesNow()) {
  if (!exam || exam.date !== today) return false;
  if (!exam.startTime || exam.endTime) return false;
  return toMinutes(exam.startTime) <= now;
}

export function inProgress(exam, today = todayISO(), now = minutesNow()) {
  if (!exam || exam.date !== today) return false;
  if (!exam.startTime || !exam.endTime) return false;
  return toMinutes(exam.startTime) <= now && now < toMinutes(exam.endTime);
}

/**
 * Past when the date has gone, or when today's exam has a known end time that
 * has passed. Without an end time an exam stays "today" until midnight — the
 * app cannot know when it finished.
 */
export function isPast(exam, today = todayISO(), now = minutesNow()) {
  if (!exam) return false;
  if (compareDate(exam.date, today) < 0) return true;
  if (exam.date !== today) return false;
  return Boolean(exam.endTime) && toMinutes(exam.endTime) <= now;
}

export const isToday = (exam, today = todayISO(), now = minutesNow()) =>
  Boolean(exam) && exam.date === today && !isPast(exam, today, now);

export const isUpcoming = (exam, today = todayISO(), now = minutesNow()) =>
  Boolean(exam) && !exam.cancelled && !isPast(exam, today, now);

export const daysUntil = (exam, today = todayISO()) =>
  exam && isValidDate(exam.date) ? daysBetween(today, exam.date) : null;

/** 'cancelled' | 'past' | 'upcoming' */
export function examStatus(exam, today = todayISO(), now = minutesNow()) {
  if (!exam) return 'upcoming';
  if (exam.cancelled) return 'cancelled';
  return isPast(exam, today, now) ? 'past' : 'upcoming';
}

export const STATUS_LABELS = Object.freeze({
  cancelled: 'Cancelled',
  past: 'Past',
  upcoming: 'Upcoming',
});

/**
 * Countdown label (spec §A2, corrected).
 * Now · Started · Today · Tomorrow · in N days · in N weeks · N days ago
 */
export function countdownLabel(exam, today = todayISO(), now = minutesNow()) {
  if (!exam || !isValidDate(exam.date)) return '';

  if (inProgress(exam, today, now)) return 'Now';
  if (hasStarted(exam, today, now)) return 'Started';

  const days = daysBetween(today, exam.date);
  if (days === null) return '';

  if (days < 0) {
    const past = Math.abs(days);
    return past === 1 ? '1 day ago' : `${past} days ago`;
  }

  if (days === 0) return isPast(exam, today, now) ? 'Today' : 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < WEEKS_FROM_DAYS) return `in ${days} days`;

  const weeks = Math.round(days / 7);
  return weeks === 1 ? 'in 1 week' : `in ${weeks} weeks`;
}

/** "09:00 — 11:00", "from 09:00", or '' when no time is recorded. */
export function timeLabel(exam) {
  if (!exam?.startTime) return '';
  return exam.endTime ? `${exam.startTime} — ${exam.endTime}` : `from ${exam.startTime}`;
}

/* ---------------------------------------------------------------------------
   Ordering & queries
   --------------------------------------------------------------------------- */

const startMinutes = (exam) => (exam.startTime ? toMinutes(exam.startTime) : -1);

/** Upcoming: soonest first, then earliest start, then creation order. */
export function compareUpcoming(a, b) {
  const byDate = compareDate(a.date, b.date);
  if (byDate !== 0) return byDate;
  const byStart = startMinutes(a) - startMinutes(b);
  if (byStart !== 0) return byStart;
  return String(a.createdAt).localeCompare(String(b.createdAt));
}

/** Past: most recent first. */
export function comparePast(a, b) {
  const byDate = compareDate(b.date, a.date);
  if (byDate !== 0) return byDate;
  const byStart = startMinutes(b) - startMinutes(a);
  if (byStart !== 0) return byStart;
  return String(b.createdAt).localeCompare(String(a.createdAt));
}

const compareSubject = (a, b) =>
  String(a.subjectId).localeCompare(String(b.subjectId)) || compareUpcoming(a, b);

export const SORTS = [
  { id: 'date', label: 'Date', compare: compareUpcoming },
  { id: 'subject', label: 'Subject', compare: compareSubject },
];

export const DEFAULT_SORT = 'date';

export const sortComparator = (id) =>
  SORTS.find((s) => s.id === id)?.compare || compareUpcoming;

export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
];

export const DEFAULT_FILTER = 'all';

export function matchesFilter(exam, filter, today = todayISO(), now = minutesNow()) {
  const status = examStatus(exam, today, now);
  switch (filter) {
    case 'upcoming':
      return status === 'upcoming';
    case 'past':
      return status === 'past';
    case 'all':
    default:
      return true;
  }
}

/**
 * @param {{filter?: string, subjectId?: string, sort?: string, today?: string, now?: number}} [options]
 */
export function listExams(options = {}) {
  const {
    filter = DEFAULT_FILTER,
    subjectId = '',
    sort = DEFAULT_SORT,
    today = todayISO(),
    now = minutesNow(),
  } = options;

  return exams
    .all()
    .filter((exam) => (subjectId ? exam.subjectId === subjectId : true))
    .filter((exam) => matchesFilter(exam, filter, today, now))
    .sort(sortComparator(sort));
}

/** The two headings the list renders. */
export function groupExams(options = {}) {
  const today = options.today ?? todayISO();
  const now = options.now ?? minutesNow();
  const all = listExams({ ...options, filter: 'all' });

  const upcoming = all
    .filter((exam) => examStatus(exam, today, now) !== 'past')
    .sort(compareUpcoming);
  const past = all
    .filter((exam) => examStatus(exam, today, now) === 'past')
    .sort(comparePast);

  return { upcoming, past, total: all.length };
}

export const getExam = (id) => exams.byId(id);
export const hasExams = () => exams.count() > 0;
export const countExams = () => exams.count();

export const examsForSubject = (subjectId) =>
  exams.where((exam) => exam.subjectId === subjectId).sort(compareUpcoming);

export const countForSubject = (subjectId) =>
  exams.where((exam) => exam.subjectId === subjectId).length;

export const subjectIdsWithExams = () => [
  ...new Set(exams.all().map((exam) => exam.subjectId).filter(Boolean)),
];

/**
 * The dashboard's "Next exam": the soonest exam that is neither past nor
 * cancelled. Deterministic when two exams share a date and time.
 * @returns {{exam: object, days: number, label: string}|null}
 */
export function nextExam(today = todayISO(), now = minutesNow()) {
  const candidates = exams
    .all()
    .filter((exam) => isUpcoming(exam, today, now))
    .sort(compareUpcoming);

  if (!candidates.length) return null;
  const [exam] = candidates;
  return {
    exam,
    days: daysBetween(today, exam.date),
    label: countdownLabel(exam, today, now),
  };
}

export const countUpcoming = (today = todayISO(), now = minutesNow()) =>
  exams.all().filter((exam) => isUpcoming(exam, today, now)).length;

/* ---------------------------------------------------------------------------
   Validation (spec §A5)
   --------------------------------------------------------------------------- */

export function validateExam(input) {
  const errors = {};
  const title = str(input?.title, LIMITS.title);
  const date = String(input?.date || '').trim();
  const start = readTime(input?.startTime);
  const end = readTime(input?.endTime);
  const startTime = start.value;
  const endTime = end.value;

  if (!title) errors.title = 'Exam title is required.';

  if (!date) errors.date = 'Enter a valid date.';
  else if (!isValidDate(date)) errors.date = 'Enter a valid date.';

  if (start.provided && !startTime) {
    errors.startTime = 'Use a valid 24-hour time, e.g. 09:00.';
  }

  if (end.provided) {
    if (!endTime) errors.endTime = 'Use a valid 24-hour time, e.g. 11:00.';
    else if (!startTime) errors.endTime = 'Add a start time first.';
    else if (toMinutes(endTime) <= toMinutes(startTime)) {
      errors.endTime = 'End time must be after the start time.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: {
      subjectId: String(input?.subjectId || ''),
      title,
      date: isValidDate(date) ? date : '',
      startTime,
      endTime: startTime && endTime && toMinutes(endTime) > toMinutes(startTime) ? endTime : '',
      location: str(input?.location, LIMITS.location),
      notes: multiline(input?.notes, LIMITS.notes),
      cancelled: input?.cancelled === true,
    },
  };
}

/* ---------------------------------------------------------------------------
   Mutations — every result reports `persisted` (Phase 4 write-result plumbing)
   --------------------------------------------------------------------------- */

export function createExam(input = {}) {
  const { valid, errors, value } = validateExam(input);
  if (!valid) return { ok: false, errors, exam: null, persisted: true };
  const exam = exams.create(value);
  return { ok: true, errors: {}, exam, persisted: exams.lastWriteOk };
}

/** Partial patch merged over the stored record (Phase 2–4 convention). */
export function updateExam(id, patch = {}) {
  const existing = exams.byId(id);
  if (!existing) {
    return { ok: false, errors: { title: 'This exam no longer exists.' }, exam: null, persisted: true };
  }

  const { valid, errors, value } = validateExam({ ...existing, ...patch });
  if (!valid) return { ok: false, errors, exam: null, persisted: true };

  const exam = exams.update(id, value);
  if (!exam) {
    return { ok: false, errors: { title: 'This exam no longer exists.' }, exam: null, persisted: true };
  }
  return { ok: true, errors: {}, exam, persisted: exams.lastWriteOk };
}

export function deleteExam(id) {
  const removed = exams.remove(id);
  return { ok: removed, persisted: exams.lastWriteOk };
}

/** Toggle, or force with an explicit boolean. Reversible, no data loss. */
export function setCancelled(id, cancelled) {
  const existing = exams.byId(id);
  if (!existing) {
    return { ok: false, errors: { title: 'This exam no longer exists.' }, exam: null, persisted: true };
  }
  const next = cancelled === undefined ? !existing.cancelled : Boolean(cancelled);
  return updateExam(id, { cancelled: next });
}

/**
 * Decision D1: deleting a subject keeps its exams and unlinks them.
 * @returns {number} how many exams were unlinked
 */
export function unlinkExamsFromSubject(subjectId) {
  // One write, one notification (collection.updateWhere) — see the note there.
  return exams.updateWhere((exam) => exam.subjectId === subjectId, { subjectId: '' });
}

/** Register a handler for failed writes (used by the UI from M2). */
export const onExamsWriteError = (handler) => exams.onWriteError(handler);
