/**
 * Tasks — entity definition, validation, CRUD and query helpers (Phase 3).
 * Storage key: `studenthub.v1.tasks` (array of task records).
 *
 * Record shape:
 * { id, title, notes, subjectId, dueDate, dueTime, priority, done,
 *   completedAt, createdAt, updatedAt }
 *
 * Tasks reference subjects by id only. A missing subject never breaks a task:
 * per the approved Phase 3 decision D1, deleting a subject KEEPS its tasks and
 * unlinks them (`subjectId: ''`).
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

export const PRIORITIES = [
  { id: 'high', label: 'High', rank: 3 },
  { id: 'normal', label: 'Normal', rank: 2 },
  { id: 'low', label: 'Low', rank: 1 },
];

export const DEFAULT_PRIORITY = 'normal';

export const priorityLabel = (id) =>
  PRIORITIES.find((p) => p.id === id)?.label || 'Normal';

const priorityRank = (id) => PRIORITIES.find((p) => p.id === id)?.rank || 2;

const LIMITS = { title: 120, notes: 500 };

const str = (value, max) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const multiline = (value, max) => String(value ?? '').trim().slice(0, max);

/** Shrink a record to the known shape; return null to drop it entirely. */
function sanitizeTask(record) {
  if (!record || typeof record !== 'object') return null;

  const title = str(record.title, LIMITS.title);
  if (!title) return null; // a task without a title is not a task

  const dueDate = isValidDate(record.dueDate) ? record.dueDate : '';
  const rawTime = normaliseTime(record.dueTime);
  // A time without a date is meaningless — drop the time, keep the task.
  const dueTime = dueDate && isValidTime(rawTime) ? rawTime : '';
  const done = record.done === true;

  return {
    id: String(record.id || ''),
    title,
    notes: multiline(record.notes, LIMITS.notes),
    subjectId: record.subjectId ? String(record.subjectId) : '',
    dueDate,
    dueTime,
    priority: PRIORITIES.some((p) => p.id === record.priority)
      ? record.priority
      : DEFAULT_PRIORITY,
    done,
    completedAt: done && record.completedAt ? String(record.completedAt) : '',
    createdAt: record.createdAt || new Date().toISOString(),
    updatedAt: record.updatedAt || new Date().toISOString(),
  };
}

export const tasks = createCollection('tasks', sanitizeTask);

/* ---------------------------------------------------------------------------
   Derived state — computed, never stored twice
   --------------------------------------------------------------------------- */

/** Is this task past its due moment? Date-only tasks are overdue after midnight. */
export function isOverdue(task, today = todayISO(), now = minutesNow()) {
  if (task.done || !task.dueDate) return false;
  const cmp = compareDate(task.dueDate, today);
  if (cmp < 0) return true;
  if (cmp > 0) return false;
  return Boolean(task.dueTime) && toMinutes(task.dueTime) < now;
}

export const isDueToday = (task, today = todayISO()) =>
  !task.done && task.dueDate === today;

export const isUpcoming = (task, today = todayISO()) =>
  !task.done && Boolean(task.dueDate) && compareDate(task.dueDate, today) > 0;

/** Bucket used for the grouped list headings. */
export function bucketOf(task, today = todayISO(), now = minutesNow()) {
  if (task.done) return 'done';
  if (!task.dueDate) return 'nodate';
  if (isOverdue(task, today, now)) return 'overdue';
  if (task.dueDate === today) return 'today';
  if (compareDate(task.dueDate, today) > 0) {
    const days = daysBetween(today, task.dueDate);
    if (days === 1) return 'tomorrow';
    if (days !== null && days <= 7) return 'week';
    return 'later';
  }
  return 'today';
}

export const BUCKET_LABELS = {
  overdue: 'Overdue',
  today: 'Today',
  tomorrow: 'Tomorrow',
  week: 'This week',
  later: 'Later',
  nodate: 'No due date',
  done: 'Completed',
};

export const BUCKET_ORDER = ['overdue', 'today', 'tomorrow', 'week', 'later', 'nodate', 'done'];

/* ---------------------------------------------------------------------------
   Sorting
   --------------------------------------------------------------------------- */

const byCreatedDesc = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));

/** Default: dated tasks first (soonest first), then priority, then newest. */
function byDue(a, b) {
  if (Boolean(a.dueDate) !== Boolean(b.dueDate)) return a.dueDate ? -1 : 1;
  const date = compareDate(a.dueDate, b.dueDate);
  if (date !== 0) return date;
  const at = a.dueTime ? toMinutes(a.dueTime) : 24 * 60;
  const bt = b.dueTime ? toMinutes(b.dueTime) : 24 * 60;
  if (at !== bt) return at - bt;
  const prio = priorityRank(b.priority) - priorityRank(a.priority);
  return prio !== 0 ? prio : byCreatedDesc(a, b);
}

function byPriority(a, b) {
  const prio = priorityRank(b.priority) - priorityRank(a.priority);
  return prio !== 0 ? prio : byDue(a, b);
}

const byCompleted = (a, b) =>
  String(b.completedAt || b.updatedAt).localeCompare(String(a.completedAt || a.updatedAt));

export const SORTS = [
  { id: 'due', label: 'Due date', compare: byDue },
  { id: 'priority', label: 'Priority', compare: byPriority },
  { id: 'created', label: 'Recently added', compare: byCreatedDesc },
];

export const sortComparator = (id) =>
  SORTS.find((s) => s.id === id)?.compare || byDue;

/* ---------------------------------------------------------------------------
   Queries
   --------------------------------------------------------------------------- */

export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Today' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'done', label: 'Completed' },
];

export const DEFAULT_FILTER = 'all';

/** Completed tasks live in the Completed filter only (decision D3). */
export function matchesFilter(task, filter, today = todayISO(), now = minutesNow()) {
  switch (filter) {
    case 'done':
      return task.done;
    case 'today':
      return !task.done && (isDueToday(task, today) || isOverdue(task, today, now));
    case 'overdue':
      return isOverdue(task, today, now);
    case 'upcoming':
      return isUpcoming(task, today);
    case 'all':
    default:
      return !task.done;
  }
}

export function listTasks({ filter = DEFAULT_FILTER, search = '', sort = 'due' } = {}) {
  const today = todayISO();
  const now = minutesNow();
  const needle = String(search || '').trim().toLowerCase();

  const filtered = tasks.all().filter((task) => {
    if (!matchesFilter(task, filter, today, now)) return false;
    if (!needle) return true;
    return (
      task.title.toLowerCase().includes(needle) ||
      task.notes.toLowerCase().includes(needle)
    );
  });

  const compare = filter === 'done' ? byCompleted : sortComparator(sort);
  return filtered.sort(compare);
}

/** Live counts for the filter chips. */
export function countsByFilter() {
  const today = todayISO();
  const now = minutesNow();
  const all = tasks.all();
  const counts = {};
  for (const { id } of FILTERS) {
    counts[id] = all.filter((task) => matchesFilter(task, id, today, now)).length;
  }
  return counts;
}

export const getTask = (id) => tasks.byId(id);
export const hasTasks = () => tasks.count() > 0;

export const openTasksForSubject = (subjectId) =>
  tasks.where((task) => !task.done && task.subjectId === subjectId).sort(byDue);

export const countOpenForSubject = (subjectId) =>
  tasks.where((task) => !task.done && task.subjectId === subjectId).length;

export const countForSubject = (subjectId) =>
  tasks.where((task) => task.subjectId === subjectId).length;

/**
 * Dashboard feed: overdue first, then today, then the next upcoming.
 * @param {number} limit
 */
export function upNext(limit = 5) {
  const today = todayISO();
  const now = minutesNow();
  const open = tasks.all().filter((task) => !task.done);
  const weight = (task) => {
    if (isOverdue(task, today, now)) return 0;
    if (isDueToday(task, today)) return 1;
    if (task.dueDate) return 2;
    return 3;
  };
  return open
    .sort((a, b) => weight(a) - weight(b) || byDue(a, b))
    .slice(0, limit);
}

export const dueTodayCount = () => {
  const today = todayISO();
  const now = minutesNow();
  return tasks.all().filter(
    (task) => isDueToday(task, today) || isOverdue(task, today, now)
  ).length;
};

/* ---------------------------------------------------------------------------
   Validation & mutations
   --------------------------------------------------------------------------- */

export function validateTask(input) {
  const errors = {};
  const title = str(input.title, LIMITS.title);
  const dueDate = String(input.dueDate || '').trim();
  const dueTime = normaliseTime(input.dueTime);

  if (!title) errors.title = 'Task title is required.';

  if (dueDate && !isValidDate(dueDate)) errors.dueDate = 'Enter a valid date.';
  if (dueTime && !dueDate) errors.dueTime = 'Add a due date to use a due time.';
  if (dueTime && dueDate && !isValidTime(dueTime)) {
    errors.dueTime = 'Use a valid 24-hour time, e.g. 18:00.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: {
      title,
      notes: multiline(input.notes, LIMITS.notes),
      subjectId: String(input.subjectId || ''),
      dueDate: isValidDate(dueDate) ? dueDate : '',
      dueTime: isValidDate(dueDate) && isValidTime(dueTime) ? dueTime : '',
      priority: PRIORITIES.some((p) => p.id === input.priority)
        ? input.priority
        : DEFAULT_PRIORITY,
    },
  };
}

export function createTask(input) {
  const { valid, errors, value } = validateTask(input);
  if (!valid) return { ok: false, errors };
  return { ok: true, task: tasks.create({ ...value, done: false, completedAt: '' }) };
}

export function updateTask(id, input) {
  const existing = tasks.byId(id);
  if (!existing) return { ok: false, errors: { title: 'This task no longer exists.' } };

  // Merge over the stored record so a partial patch never wipes other fields.
  const { valid, errors, value } = validateTask({ ...existing, ...input });
  if (!valid) return { ok: false, errors };

  const task = tasks.update(id, value);
  if (!task) return { ok: false, errors: { title: 'This task no longer exists.' } };
  return { ok: true, task };
}

/** Toggle or force completion. Returns the updated task, or null. */
export function setDone(id, done) {
  const existing = tasks.byId(id);
  if (!existing) return null;
  const next = done === undefined ? !existing.done : Boolean(done);
  return tasks.update(id, {
    done: next,
    completedAt: next ? new Date().toISOString() : '',
  });
}

export const deleteTask = (id) => tasks.remove(id);

/**
 * Decision D1: deleting a subject keeps its tasks and unlinks them.
 * @returns {number} how many tasks were unlinked
 */
export function unlinkTasksFromSubject(subjectId) {
  const affected = tasks.where((task) => task.subjectId === subjectId);
  for (const task of affected) tasks.update(task.id, { subjectId: '' });
  return affected.length;
}
