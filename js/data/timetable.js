/**
 * Timetable entries — entity definition, validation, conflict detection, CRUD.
 * Storage key: `studenthub.v1.timetable` (array of entry records).
 *
 * Record shape:
 * { id, subjectId, day, startTime, endTime, room, teacherOverride, notes,
 *   color, createdAt, updatedAt }
 *
 * Entries reference subjects by id only — never a copy of the subject — so
 * editing a subject instantly updates every class that uses it.
 */

import { createCollection } from '../core/collection.js';
import { isDayKey, isValidTime, normaliseTime, overlaps, toMinutes } from '../core/datetime.js';
import { SUBJECT_COLORS } from './subjects.js';

const LIMITS = { room: 30, teacherOverride: 60, notes: 300 };

const str = (value, max) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const multiline = (value, max) => String(value ?? '').trim().slice(0, max);

function sanitizeEntry(record) {
  if (!record || typeof record !== 'object') return null;

  const day = String(record.day || '').toLowerCase();
  const startTime = normaliseTime(record.startTime);
  const endTime = normaliseTime(record.endTime);

  // A record without a usable day or times cannot be placed on a grid.
  if (!isDayKey(day) || !isValidTime(startTime) || !isValidTime(endTime)) return null;
  if (toMinutes(endTime) <= toMinutes(startTime)) return null;

  return {
    id: String(record.id || ''),
    // A missing subject is tolerated (shown as "Unlinked class") rather than
    // silently deleting the student's schedule.
    subjectId: record.subjectId ? String(record.subjectId) : '',
    day,
    startTime,
    endTime,
    room: str(record.room, LIMITS.room),
    teacherOverride: str(record.teacherOverride, LIMITS.teacherOverride),
    notes: multiline(record.notes, LIMITS.notes),
    color: SUBJECT_COLORS.some((c) => c.id === record.color) ? record.color : '',
    createdAt: record.createdAt || new Date().toISOString(),
    updatedAt: record.updatedAt || new Date().toISOString(),
  };
}

export const timetable = createCollection('timetable', sanitizeEntry);

/* ---------------------------------------------------------------------------
   Queries
   --------------------------------------------------------------------------- */

const byStart = (a, b) => toMinutes(a.startTime) - toMinutes(b.startTime);

export const listEntries = () =>
  timetable.all().sort((a, b) => a.day.localeCompare(b.day) || byStart(a, b));

export const entriesForDay = (day) =>
  timetable.where((entry) => entry.day === day).sort(byStart);

export const entriesForSubject = (subjectId) =>
  timetable.where((entry) => entry.subjectId === subjectId).sort(byStart);

export const countForSubject = (subjectId) =>
  timetable.where((entry) => entry.subjectId === subjectId).length;

export const getEntry = (id) => timetable.byId(id);

export const hasEntries = () => timetable.count() > 0;

/** Cascade used when a subject is deleted. Returns how many were removed. */
export const removeEntriesForSubject = (subjectId) =>
  timetable.removeWhere((entry) => entry.subjectId === subjectId);

/**
 * Classes that clash with the given slot on the same day.
 * @returns {Array} conflicting entries (empty when the slot is free)
 */
export function findConflicts({ day, startTime, endTime, excludeId = null }) {
  return entriesForDay(day).filter(
    (entry) =>
      entry.id !== excludeId && overlaps(startTime, endTime, entry.startTime, entry.endTime)
  );
}

/* ---------------------------------------------------------------------------
   Validation
   --------------------------------------------------------------------------- */

export function validateEntry(input, { excludeId = null } = {}) {
  const errors = {};
  const day = String(input.day || '').toLowerCase();
  const startTime = normaliseTime(input.startTime);
  const endTime = normaliseTime(input.endTime);

  if (!input.subjectId) errors.subjectId = 'Choose a subject.';
  if (!isDayKey(day)) errors.day = 'Choose a day.';

  if (!startTime) errors.startTime = 'Start time is required.';
  else if (!isValidTime(startTime)) errors.startTime = 'Use a valid 24-hour time, e.g. 09:00.';

  if (!endTime) errors.endTime = 'End time is required.';
  else if (!isValidTime(endTime)) errors.endTime = 'Use a valid 24-hour time, e.g. 10:00.';

  if (isValidTime(startTime) && isValidTime(endTime) && toMinutes(endTime) <= toMinutes(startTime)) {
    errors.endTime = 'End time must be after the start time.';
  }

  const value = {
    subjectId: String(input.subjectId || ''),
    day,
    startTime,
    endTime,
    room: str(input.room, LIMITS.room),
    teacherOverride: str(input.teacherOverride, LIMITS.teacherOverride),
    notes: multiline(input.notes, LIMITS.notes),
    color: SUBJECT_COLORS.some((c) => c.id === input.color) ? input.color : '',
  };

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value,
    // Conflicts are a warning, not an error: the user may knowingly overlap.
    conflicts:
      Object.keys(errors).length === 0
        ? findConflicts({ day, startTime, endTime, excludeId })
        : [],
  };
}

export function createEntry(input) {
  const { valid, errors, value, conflicts } = validateEntry(input);
  if (!valid) return { ok: false, errors, conflicts };
  return { ok: true, entry: timetable.create(value), conflicts };
}

export function updateEntry(id, input) {
  const existing = timetable.byId(id);
  if (!existing) return { ok: false, errors: { subjectId: 'This class no longer exists.' }, conflicts: [] };

  // Merge over the stored record so a partial patch never wipes other fields.
  const { valid, errors, value, conflicts } = validateEntry({ ...existing, ...input }, {
    excludeId: id,
  });
  if (!valid) return { ok: false, errors, conflicts };
  const entry = timetable.update(id, value);
  if (!entry) return { ok: false, errors: { subjectId: 'This class no longer exists.' } };
  return { ok: true, entry, conflicts };
}

export const deleteEntry = (id) => timetable.remove(id);
