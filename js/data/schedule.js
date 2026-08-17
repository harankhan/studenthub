/**
 * Cross-entity schedule helpers.
 *
 * Subjects and timetable entries stay independent modules; anything that
 * needs BOTH lives here, so views never re-implement joins and the dashboard
 * reads exactly the same source of truth as the timetable page.
 *
 *   localStorage → core/store → core/collection → data/{subjects,timetable}
 *                                                       ↓
 *                                                 data/schedule
 *                                                       ↓
 *                                    views: dashboard / subjects / timetable
 */

import { minutesNow, todayKey, toMinutes } from '../core/datetime.js';
import { colorValue, getSubject, subjects } from './subjects.js';
import {
  entriesForDay,
  removeEntriesForSubject,
  timetable,
} from './timetable.js';

/**
 * Join an entry with its subject. Never throws on a missing reference:
 * a dangling entry renders as an "Unlinked class" the user can fix.
 */
export function decorate(entry) {
  const subject = entry.subjectId ? getSubject(entry.subjectId) : null;
  return {
    ...entry,
    subject,
    subjectName: subject ? subject.name : 'Unlinked class',
    subjectCode: subject?.code || '',
    displayRoom: entry.room || subject?.room || '',
    displayTeacher: entry.teacherOverride || subject?.teacher || '',
    accent: colorValue(entry.color || subject?.color),
    isOrphan: Boolean(entry.subjectId) && !subject,
  };
}

export const decoratedForDay = (day) => entriesForDay(day).map(decorate);

export const todaysClasses = (date = new Date()) => decoratedForDay(todayKey(date));

/**
 * The next class today: the first one that has not finished yet.
 * @returns {{entry: object, status: 'now'|'upcoming', minutesUntil: number}|null}
 */
export function nextClass(date = new Date()) {
  const now = minutesNow(date);
  const candidates = todaysClasses(date)
    .map((entry) => ({
      entry,
      start: toMinutes(entry.startTime),
      end: toMinutes(entry.endTime),
    }))
    .filter((item) => item.end !== null && item.end > now)
    .sort((a, b) => a.start - b.start);

  if (!candidates.length) return null;
  const [next] = candidates;
  return {
    entry: next.entry,
    status: next.start <= now ? 'now' : 'upcoming',
    minutesUntil: Math.max(0, next.start - now),
  };
}

/** Every class linked to a subject, ordered for display in the detail view. */
export function classesForSubject(subjectId, days) {
  const order = new Map(days.map((day, index) => [day.key, index]));
  return timetable
    .where((entry) => entry.subjectId === subjectId)
    .map(decorate)
    .sort(
      (a, b) =>
        (order.get(a.day) ?? 99) - (order.get(b.day) ?? 99) ||
        toMinutes(a.startTime) - toMinutes(b.startTime)
    );
}

/** Delete a subject and every class that referenced it. */
export function deleteSubjectCascade(subjectId) {
  const removedEntries = removeEntriesForSubject(subjectId);
  const removedSubject = subjects.remove(subjectId);
  return { removedSubject, removedEntries };
}

/**
 * Subscribe to BOTH collections with one call.
 * Returns an unsubscribe function — views call it in onUnmount.
 */
export function subscribeSchedule(listener) {
  const offSubjects = subjects.subscribe(listener);
  const offTimetable = timetable.subscribe(listener);
  return () => {
    offSubjects();
    offTimetable();
  };
}

/** Small aggregate used by the subjects list and dashboard. */
export function scheduleSummary() {
  const entries = timetable.all();
  return {
    subjects: subjects.count(),
    classes: entries.length,
    daysUsed: new Set(entries.map((entry) => entry.day)).size,
  };
}
