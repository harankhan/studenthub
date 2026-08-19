/**
 * Attendance — per-session records, identity, arithmetic and CRUD.
 * Phase 5, M3 (data layer only — no DOM, no rendering, no integration).
 * Storage key: `studenthub.v1.attendance`
 *
 * Record shape (spec v2 §2.1):
 * { id, sessionKey, subjectId, date, entryId, status, note, createdAt, updatedAt }
 *
 * Why per-session records rather than two counters per subject: counters
 * cannot say *which* day was missed, cannot be corrected reliably and cannot
 * produce a history. A year of five classes a day is ~900 records ≈ 70 KB.
 *
 * All arithmetic is defined in spec v2 §1 and implemented here as total
 * functions: no boundary (target 0, target 100, held 0) can divide by zero.
 */

import { createCollection } from '../core/collection.js';
import { compareDate, isValidDate, monthKey, todayISO } from '../core/datetime.js';

/** Comparison tolerance for percentage arithmetic (spec §1.1). */
export const EPSILON = 1e-9;

/** Above this, a "classes needed" figure stops being actionable (spec §1.4). */
export const GUIDANCE_CAP = 999;

export const STATUSES = Object.freeze([
  { id: 'present', label: 'Present', counts: { attended: true, held: true } },
  { id: 'absent', label: 'Absent', counts: { attended: false, held: true } },
  { id: 'excused', label: 'Excused', counts: { attended: false, held: false } },
  { id: 'cancelled', label: 'Cancelled', counts: { attended: false, held: false } },
]);

const STATUS_IDS = STATUSES.map((s) => s.id);
export const DEFAULT_STATUS = 'present';
export const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label || 'Unknown';

export const LIMITS = Object.freeze({ note: 200 });

const str = (value, max) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/* ---------------------------------------------------------------------------
   Session identity (spec §2.2) — the key is STORED, never recomputed.
   --------------------------------------------------------------------------- */

export const timetableSessionKey = (date, entryId) => `${date}#e#${entryId}`;
export const adHocSessionKey = (date, subjectId, ordinal) =>
  `${date}#a#${subjectId}#${ordinal}`;

/** Parse the ordinal out of an ad-hoc key; 0 when it is not an ad-hoc key. */
function ordinalOf(sessionKey) {
  const match = /#a#[^#]*#(\d+)$/.exec(String(sessionKey || ''));
  return match ? Number(match[1]) : 0;
}

/**
 * Shrink a record to the known shape; return null to drop it entirely.
 * A record without a subject or a usable date cannot be counted, so it goes.
 * A missing/malformed sessionKey is regenerated in ad-hoc form (spec §2.3).
 */
function sanitizeRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (!record.id) return null;

  const subjectId = record.subjectId ? String(record.subjectId) : '';
  if (!subjectId) return null;

  const date = isValidDate(record.date) ? record.date : '';
  if (!date) return null;

  const entryId = record.entryId ? String(record.entryId) : '';
  const status = STATUS_IDS.includes(record.status) ? record.status : DEFAULT_STATUS;

  let sessionKey = String(record.sessionKey || '').trim();
  if (!sessionKey || !sessionKey.startsWith(`${date}#`)) {
    sessionKey = entryId
      ? timetableSessionKey(date, entryId)
      : adHocSessionKey(date, subjectId, 1);
  }

  const now = new Date().toISOString();

  return {
    id: String(record.id),
    sessionKey,
    subjectId,
    date,
    entryId,
    status,
    note: str(record.note, LIMITS.note),
    createdAt: record.createdAt || now,
    updatedAt: record.updatedAt || record.createdAt || now,
  };
}

export const attendance = createCollection('attendance', sanitizeRecord);

/**
 * Resolve duplicate session keys (spec §2.3).
 *
 * `createCollection` sanitises record-by-record and therefore cannot compare
 * two records with each other, so the collision rule lives here: after any
 * load, the newer `updatedAt` wins and the older duplicate is dropped, with a
 * single warning. Called at start-up and by `reloadAttendance()`.
 *
 * @returns {number} how many duplicates were removed
 */
export function reconcileSessions() {
  const seen = new Map(); // sessionKey -> record
  const doomed = new Set();

  for (const record of attendance.all()) {
    const previous = seen.get(record.sessionKey);
    if (!previous) {
      seen.set(record.sessionKey, record);
      continue;
    }
    const keepNew = String(record.updatedAt) >= String(previous.updatedAt);
    doomed.add(keepNew ? previous.id : record.id);
    if (keepNew) seen.set(record.sessionKey, record);
  }

  if (!doomed.size) return 0;
  const removed = attendance.removeWhere((record) => doomed.has(record.id));
  console.warn(`[attendance] resolved ${removed} duplicate session key(s)`);
  return removed;
}

reconcileSessions();

/** Reload from storage and re-apply the duplicate rule. */
export function reloadAttendance() {
  attendance.reload();
  reconcileSessions();
}

/* ---------------------------------------------------------------------------
   Queries
   --------------------------------------------------------------------------- */

const byDateDesc = (a, b) => compareDate(b.date, a.date) || String(b.createdAt).localeCompare(String(a.createdAt));

export const getRecord = (id) => attendance.byId(id);
export const countRecords = () => attendance.count();
export const hasRecords = () => attendance.count() > 0;

export const recordForSession = (sessionKey) =>
  attendance.all().find((record) => record.sessionKey === sessionKey) || null;

export const recordForTimetableSession = (date, entryId) =>
  recordForSession(timetableSessionKey(date, entryId));

export const recordsForDate = (date) =>
  attendance.where((record) => record.date === date);

export const recordsForSubject = (subjectId) =>
  attendance.where((record) => record.subjectId === subjectId).sort(byDateDesc);

export const countForSubject = (subjectId) =>
  attendance.where((record) => record.subjectId === subjectId).length;

export const recordsInMonth = (key) =>
  attendance.where((record) => monthKey(record.date) === key).sort(byDateDesc);

export const monthsWithRecords = () =>
  [...new Set(attendance.all().map((record) => monthKey(record.date)).filter(Boolean))].sort().reverse();

export const subjectIdsWithRecords = () =>
  [...new Set(attendance.all().map((record) => record.subjectId).filter(Boolean))];

/** Earliest and latest dates for a subject — used by the delete dialog (M7). */
export function dateRangeForSubject(subjectId) {
  const dates = attendance
    .where((record) => record.subjectId === subjectId)
    .map((record) => record.date)
    .sort();
  if (!dates.length) return null;
  return { from: dates[0], to: dates[dates.length - 1] };
}

/** History grouped by date, newest first. */
export function historyByDate({ subjectId = '', month = '' } = {}) {
  const records = attendance
    .all()
    .filter((record) => (subjectId ? record.subjectId === subjectId : true))
    .filter((record) => (month ? monthKey(record.date) === month : true))
    .sort(byDateDesc);

  const groups = new Map();
  for (const record of records) {
    if (!groups.has(record.date)) groups.set(record.date, []);
    groups.get(record.date).push(record);
  }
  return [...groups.entries()].map(([date, items]) => ({ date, records: items }));
}

/* ---------------------------------------------------------------------------
   Arithmetic (spec v2 §1) — every function is total.
   --------------------------------------------------------------------------- */

/** Raw counts for a set of records. */
export function tally(records) {
  const counts = { present: 0, absent: 0, excused: 0, cancelled: 0 };
  for (const record of records) {
    if (counts[record.status] === undefined) continue;
    counts[record.status] += 1;
  }
  const held = counts.present + counts.absent;
  return { ...counts, held, ratio: held === 0 ? null : counts.present / held };
}

/**
 * Displayed percentage (spec §1.2). Rounded, but clamped to 1–99 for any
 * inexact ratio so the UI can never claim a perfect or zero score.
 */
export function percentDisplay(ratio) {
  if (ratio === null || ratio === undefined) return null;
  if (ratio >= 1) return 100;
  if (ratio <= 0) return 0;
  return Math.min(99, Math.max(1, Math.round(ratio * 100)));
}

/** Comparison uses the exact ratio, never the rounded display value. */
export function meetsTarget(ratio, target) {
  if (ratio === null || ratio === undefined) return null;
  return ratio * 100 >= Number(target) - EPSILON;
}

/**
 * How many further classes may be missed while staying at or above target.
 * held 0 -> null · target ≤ 0 -> Infinity · target ≥ 100 -> 0
 */
export function canStillMiss(present, held, target) {
  if (!held) return null;
  const t = Number(target) / 100;
  if (Number(target) <= 0) return Infinity;
  if (Number(target) >= 100) return 0;
  return Math.max(0, Math.floor(present / t - held + EPSILON));
}

/**
 * How many consecutive attendances are needed to reach the target.
 * held 0 -> null · target ≤ 0 -> 0 · already meeting -> 0
 * target ≥ 100 with any absence -> null (unreachable)
 */
export function mustAttendNext(present, held, target) {
  if (!held) return null;
  const numericTarget = Number(target);
  if (numericTarget <= 0) return 0;

  const ratio = present / held;
  if (meetsTarget(ratio, numericTarget)) return 0;

  const absent = held - present;
  if (numericTarget >= 100) return absent > 0 ? null : 0;

  const t = numericTarget / 100;
  return Math.max(0, Math.ceil((t * held - present) / (1 - t) - EPSILON));
}

/** '999+' once a figure stops being actionable (spec §1.4). */
export const formatGuidanceNumber = (value) =>
  value > GUIDANCE_CAP ? `${GUIDANCE_CAP}+` : String(value);

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 'es'}`;

/** Chip state: 'nodata' | 'notarget' | 'ontrack' | 'below' */
export function chipState(stats, target) {
  if (stats.held === 0) return 'nodata';
  if (Number(target) <= 0) return 'notarget';
  return meetsTarget(stats.ratio, target) ? 'ontrack' : 'below';
}

/**
 * The single guidance line (spec §1.5) — exact wording, one string per state.
 */
export function guidanceText(stats, target) {
  const numericTarget = Number(target);

  if (stats.held === 0) {
    if (stats.cancelled === 0 && stats.excused === 0) return 'No classes recorded yet.';
    return `No classes counted yet — ${stats.cancelled} cancelled, ${stats.excused} excused.`;
  }

  if (numericTarget <= 0) return 'No attendance target set. Tracking only.';

  if (numericTarget >= 100) {
    if (stats.absent === 0) {
      return 'Any missed class will drop you below your 100% target.';
    }
    return `A 100% target can no longer be reached — you have missed ${plural(stats.absent, 'class')}.`;
  }

  if (meetsTarget(stats.ratio, numericTarget)) {
    const spare = canStillMiss(stats.present, stats.held, numericTarget);
    if (spare === 0) {
      return `At your target — missing one more class drops you below ${numericTarget}%.`;
    }
    return `You can miss ${spare} more ${spare === 1 ? 'class' : 'classes'} and stay at ${numericTarget}%.`;
  }

  const needed = mustAttendNext(stats.present, stats.held, numericTarget);
  if (needed !== null && needed > GUIDANCE_CAP) {
    return `Reaching ${numericTarget}% would take more than ${GUIDANCE_CAP} classes.`;
  }
  return `Attend ${plural(needed, 'class')} in a row to reach ${numericTarget}%.`;
}

/** Everything the UI needs for one scope (a subject, or everything). */
export function summarise(records, target) {
  const stats = tally(records);
  return {
    ...stats,
    target: Number(target),
    percent: percentDisplay(stats.ratio),
    meetsTarget: meetsTarget(stats.ratio, target),
    canStillMiss: canStillMiss(stats.present, stats.held, target),
    mustAttendNext: mustAttendNext(stats.present, stats.held, target),
    state: chipState(stats, target),
    guidance: guidanceText(stats, target),
  };
}

export const statsForSubject = (subjectId, target) =>
  summarise(attendance.where((record) => record.subjectId === subjectId), target);

export const overallStats = (target) => summarise(attendance.all(), target);

/** Per-subject breakdown for every subject that has records. */
export function statsBySubject(target) {
  return subjectIdsWithRecords().map((subjectId) => ({
    subjectId,
    ...statsForSubject(subjectId, target),
  }));
}

/* ---------------------------------------------------------------------------
   Validation & mutations
   --------------------------------------------------------------------------- */

export function validateSession(input, today = todayISO()) {
  const errors = {};
  const subjectId = String(input?.subjectId || '');
  const date = String(input?.date || '').trim();
  const status = input?.status;

  if (!subjectId) errors.subjectId = 'Choose a subject.';

  if (!date || !isValidDate(date)) errors.date = 'Enter a valid date.';
  else if (compareDate(date, today) > 0) {
    errors.date = 'You can only mark classes up to today.';
  }

  if (status && !STATUS_IDS.includes(status)) errors.status = 'Choose a valid status.';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: {
      subjectId,
      date,
      entryId: input?.entryId ? String(input.entryId) : '',
      status: STATUS_IDS.includes(status) ? status : DEFAULT_STATUS,
      note: str(input?.note, LIMITS.note),
    },
  };
}

/**
 * Mark a session. A timetable session (entryId set) can never be duplicated:
 * the same date+entry always resolves to the same stored key, so a second
 * mark updates the first (spec §2.3).
 */
export function upsertSession(input, today = todayISO()) {
  const { valid, errors, value } = validateSession(input, today);
  if (!valid) return { ok: false, errors, record: null, created: false, persisted: true };

  const sessionKey = value.entryId
    ? timetableSessionKey(value.date, value.entryId)
    : adHocSessionKey(value.date, value.subjectId, 1);

  const existing = recordForSession(sessionKey);
  if (existing) {
    const record = attendance.update(existing.id, { status: value.status, note: value.note });
    return { ok: true, errors: {}, record, created: false, persisted: attendance.lastWriteOk };
  }

  const record = attendance.create({ ...value, sessionKey });
  return { ok: true, errors: {}, record, created: true, persisted: attendance.lastWriteOk };
}

/**
 * Log an extra session that is not on the timetable. Always mints a NEW key,
 * so two ad-hoc sessions of the same subject on one day stay independent.
 * Ordinals are assigned once and never renumbered — gaps are harmless.
 */
export function logAdHocSession(input, today = todayISO()) {
  const { valid, errors, value } = validateSession({ ...input, entryId: '' }, today);
  if (!valid) return { ok: false, errors, record: null, created: false, persisted: true };

  const highest = attendance
    .where((record) => record.date === value.date && record.subjectId === value.subjectId && !record.entryId)
    .reduce((max, record) => Math.max(max, ordinalOf(record.sessionKey)), 0);

  const sessionKey = adHocSessionKey(value.date, value.subjectId, highest + 1);
  const record = attendance.create({ ...value, entryId: '', sessionKey });
  return { ok: true, errors: {}, record, created: true, persisted: attendance.lastWriteOk };
}

/** Edit an existing record (status and/or note). */
export function updateRecord(id, patch = {}) {
  const existing = attendance.byId(id);
  if (!existing) return { ok: false, errors: { status: 'This record no longer exists.' }, record: null, persisted: true };

  const status = patch.status !== undefined ? patch.status : existing.status;
  if (!STATUS_IDS.includes(status)) {
    return { ok: false, errors: { status: 'Choose a valid status.' }, record: null, persisted: true };
  }

  const record = attendance.update(id, {
    status,
    note: patch.note !== undefined ? str(patch.note, LIMITS.note) : existing.note,
  });
  return { ok: true, errors: {}, record, persisted: attendance.lastWriteOk };
}

export function deleteRecord(id) {
  const removed = attendance.remove(id);
  return { ok: removed, persisted: attendance.lastWriteOk };
}

/** Un-mark a session (tapping the same status again) — spec §B4. */
export function clearSession(sessionKey) {
  const existing = recordForSession(sessionKey);
  if (!existing) return { ok: false, persisted: true };
  return deleteRecord(existing.id);
}

/**
 * Decision D5: deleting a subject DELETES its attendance history, because a
 * session record is meaningless — and silently distorts the overall
 * percentage — without its subject. This is the one destructive cascade in
 * Phase 5 and the confirmation dialog (M7) states it explicitly.
 * @returns {number} how many records were deleted
 */
export function deleteAttendanceForSubject(subjectId) {
  return attendance.removeWhere((record) => record.subjectId === subjectId);
}

/** Register a handler for failed writes (used by the UI from M4). */
export const onAttendanceWriteError = (handler) => attendance.onWriteError(handler);
