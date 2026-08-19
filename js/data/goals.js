/**
 * Goals — entity definition, validation, progress arithmetic, state machine
 * and CRUD.
 * Phase 5, M5 (data layer only — no DOM, no rendering, no integration).
 * Storage key: `studenthub.v1.goals` (array of goal records).
 *
 * Record shape (PHASE 5 spec v2, Goals):
 * { id, title, description, subjectId, target, current, unit, deadline,
 *   status, source, completedAt, createdAt, updatedAt }
 *
 * Two rules shape everything below.
 *
 * 1. Progress never lies. A goal at 1 of 100 000 pages is not "0% done" and a
 *    goal at 99 999 of 100 000 is not "finished": the displayed percentage is
 *    clamped to 1–99 while there is real, incomplete progress, exactly like
 *    the attendance percentage in M3.
 * 2. Completion is a decision, not a side effect. Reaching the target does NOT
 *    auto-complete a goal — the module only reports `reachedTarget` so the UI
 *    can OFFER "Mark complete" (M6). Nothing here silently changes a status.
 *
 * `status` is the only stored state; "overdue" and "exceeded" are facts
 * derived from the clock and the numbers, so they can never drift.
 * Goals reference subjects by id only. Per decision D2 a deleted subject
 * KEEPS its goals and unlinks them — "Read 20 books" survives its subject.
 */

import { createCollection } from '../core/collection.js';
import { compareDate, formatDueLabel, isValidDate, todayISO } from '../core/datetime.js';

/** Float guard, identical in spirit to the attendance arithmetic (M3). */
export const EPSILON = 1e-9;

export const LIMITS = Object.freeze({
  title: 80,
  description: 300,
  unit: 16,
});

/** Spec bounds: target must be > 0 and <= 100000. */
export const TARGET_MAX = 100000;

export const STATUSES = Object.freeze([
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'archived', label: 'Archived' },
]);

export const STATUS_IDS = STATUSES.map((status) => status.id);
export const DEFAULT_STATUS = 'active';
export const statusLabel = (id) =>
  STATUSES.find((status) => status.id === id)?.label || 'Unknown';

/**
 * `source` is reserved: Phase 5 goals are updated by hand (decision D6), but
 * the field exists so a later phase can add derived progress without a data
 * migration. Anything unknown is normalised back to 'manual'.
 */
export const DEFAULT_SOURCE = 'manual';
export const SOURCES = Object.freeze(['manual']);

export const EXCEEDED_LABEL = 'Exceeded';

/** Every validation message in one place, so the UI never invents wording. */
export const MESSAGES = Object.freeze({
  titleRequired: 'Goal title is required.',
  targetNumber: 'Enter a valid number.',
  targetPositive: 'Target must be greater than zero.',
  targetMax: 'Target must be 100000 or less.',
  currentNumber: 'Enter a valid number.',
  deadlineInvalid: 'Enter a valid date.',
  missing: 'This goal no longer exists.',
  alreadyCompleted: 'This goal is already completed.',
  alreadyActive: 'This goal is already active.',
  alreadyArchived: 'This goal is already archived.',
  notArchived: 'This goal is not archived.',
  restoreFirst: 'Restore this goal before changing it.',
});

const str = (value, max) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const multiline = (value, max) => String(value ?? '').trim().slice(0, max);

/** Two decimals is enough for "12.5 hours" and keeps float noise out of storage. */
const round2 = (value) => Math.round(value * 100) / 100;

/**
 * Read a number defensively.
 *
 * Blank means "not provided" (Number('') would say 0, which is a different
 * statement). Booleans and objects are not numbers, whatever Number() thinks.
 *
 * @returns {{provided: boolean, value: number|null}}
 */
function readNumber(input) {
  if (input === null || input === undefined) return { provided: false, value: null };
  if (typeof input === 'number') {
    return Number.isFinite(input)
      ? { provided: true, value: round2(input) }
      : { provided: true, value: null };
  }
  if (typeof input !== 'string') return { provided: true, value: null };
  const raw = input.trim();
  if (!raw) return { provided: false, value: null };
  const parsed = Number(raw);
  return Number.isFinite(parsed)
    ? { provided: true, value: round2(parsed) }
    : { provided: true, value: null };
}

/**
 * Shrink a record to the known shape; return null to drop it entirely.
 *
 * Repair rather than destroy (Phase 3/4/5 convention): a bad deadline, unit or
 * status is cleaned and the goal survives. A record is only dropped when it
 * has no usable title or no usable target, because a goal with no positive
 * target cannot express progress at all — there is nothing honest to render.
 * A target above the maximum is clamped rather than dropped: the goal is real,
 * only the number is out of range.
 */
function sanitizeGoal(record) {
  if (!record || typeof record !== 'object') return null;

  const title = str(record.title, LIMITS.title);
  if (!title) return null;

  const target = readNumber(record.target).value;
  if (target === null || target <= 0) return null;
  const safeTarget = Math.min(target, TARGET_MAX);

  // Negative progress is not a thing: clamp, never store a negative (spec).
  const current = Math.max(0, readNumber(record.current).value ?? 0);

  const status = STATUS_IDS.includes(record.status) ? record.status : DEFAULT_STATUS;
  const now = new Date().toISOString();
  const createdAt = record.createdAt || now;
  const updatedAt = record.updatedAt || createdAt;

  /* completedAt is the memory of "this goal was finished once". It must be
     empty while a goal is active, must exist while it is completed, and is
     preserved untouched through archiving so a restore knows where to go. */
  let completedAt = record.completedAt ? String(record.completedAt) : '';
  if (status === 'active') completedAt = '';
  if (status === 'completed' && !completedAt) completedAt = updatedAt;

  return {
    id: String(record.id || ''),
    subjectId: record.subjectId ? String(record.subjectId) : '',
    title,
    description: multiline(record.description, LIMITS.description),
    target: safeTarget,
    current,
    unit: str(record.unit, LIMITS.unit),
    deadline: isValidDate(record.deadline) ? record.deadline : '',
    status,
    source: SOURCES.includes(record.source) ? record.source : DEFAULT_SOURCE,
    completedAt,
    createdAt,
    updatedAt,
  };
}

export const goals = createCollection('goals', sanitizeGoal);

/* ---------------------------------------------------------------------------
   Progress arithmetic — computed, never stored.
   --------------------------------------------------------------------------- */

/** Raw ratio, uncapped: 1.5 means "half again over target". */
export function progressRatio(goal) {
  if (!goal || !(goal.target > 0)) return 0;
  return Math.max(0, goal.current) / goal.target;
}

/** Logical percent, capped at 100 — `min(100, round(current / target * 100))`. */
export function progressPercent(goal) {
  return Math.min(100, Math.round(progressRatio(goal) * 100));
}

/**
 * Display percent — the never-lie clamp (same semantics as attendance §1.4):
 *  - no progress at all -> 0
 *  - target reached or beaten -> 100
 *  - anything in between -> 1..99, so a rounding artefact can never claim
 *    "0%" while work exists, nor "100%" while work remains.
 */
export function percentDisplay(goal) {
  if (!goal || !(goal.target > 0)) return 0;
  const current = Math.max(0, goal.current);
  if (current <= 0) return 0;
  if (current >= goal.target - EPSILON) return 100;
  const rounded = Math.round((current / goal.target) * 100);
  return Math.min(99, Math.max(1, rounded));
}

/** Has the goal met its target? (Does NOT mean "completed" — see §D6.) */
export const hasReachedTarget = (goal) =>
  Boolean(goal) && goal.target > 0 && goal.current >= goal.target - EPSILON;

/** Strictly beyond the target — rendered as "Exceeded". */
export const isExceeded = (goal) =>
  Boolean(goal) && goal.target > 0 && goal.current > goal.target + EPSILON;

/** What is left to do; never negative. */
export const remaining = (goal) =>
  goal ? Math.max(0, round2(goal.target - Math.max(0, goal.current))) : 0;

/** How far past the target; 0 when not exceeded. */
export const overshoot = (goal) =>
  goal ? Math.max(0, round2(Math.max(0, goal.current) - goal.target)) : 0;

/** Trim trailing zeros: 12 -> "12", 12.5 -> "12.5". */
export const formatAmount = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0';
  return String(round2(number));
};

/** "12 / 20 pages" — the plain statement of where a goal stands. */
export function progressText(goal) {
  if (!goal) return '';
  const base = `${formatAmount(goal.current)} / ${formatAmount(goal.target)}`;
  return goal.unit ? `${base} ${goal.unit}` : base;
}

/* ---------------------------------------------------------------------------
   Deadlines — derived, never stored.
   --------------------------------------------------------------------------- */

/**
 * Overdue is an ACTIVE-only fact: a completed or archived goal with a past
 * deadline is history, not a problem to chase.
 */
export const isOverdue = (goal, today = todayISO()) =>
  Boolean(goal) &&
  goal.status === 'active' &&
  Boolean(goal.deadline) &&
  compareDate(goal.deadline, today) < 0;

export const isDueToday = (goal, today = todayISO()) =>
  Boolean(goal) && Boolean(goal.deadline) && goal.deadline === today;

/** 'none' | 'overdue' | 'today' | 'future' */
export function deadlineState(goal, today = todayISO()) {
  if (!goal || !goal.deadline) return 'none';
  const diff = compareDate(goal.deadline, today);
  if (diff < 0) return goal.status === 'active' ? 'overdue' : 'future';
  return diff === 0 ? 'today' : 'future';
}

/** Yesterday / Today / Tomorrow / weekday / "12 Sep" — shared with tasks. */
export const deadlineLabel = (goal, today = todayISO()) =>
  goal && goal.deadline ? formatDueLabel(goal.deadline, today) : '';

/* ---------------------------------------------------------------------------
   State machine (spec: active <-> completed, active/completed -> archived,
   archived -> restore).

        complete                 archive
   active ────────► completed ──────────► archived
     ▲   ◄────────      │                    │
     │    reopen        └── archive ─────────┤
     └────────────── restore ────────────────┘
        (back to completed when completedAt exists, else active)
   --------------------------------------------------------------------------- */

/** Where a restore would put this goal — the stored completedAt decides. */
export const restoreStatus = (goal) =>
  goal && goal.completedAt ? 'completed' : 'active';

/** Is `action` legal for this goal right now? */
export function canTransition(goal, action) {
  if (!goal) return false;
  switch (action) {
    case 'complete':
      return goal.status === 'active';
    case 'reopen':
      return goal.status === 'completed';
    case 'archive':
      return goal.status === 'active' || goal.status === 'completed';
    case 'restore':
      return goal.status === 'archived';
    default:
      return false;
  }
}

/** The actions a UI should offer for a goal, in menu order. */
export function availableActions(goal) {
  if (!goal) return [];
  if (goal.status === 'archived') return ['restore', 'delete'];
  if (goal.status === 'completed') return ['reopen', 'archive', 'delete'];
  return ['complete', 'archive', 'delete'];
}

/* ---------------------------------------------------------------------------
   Ordering & queries
   --------------------------------------------------------------------------- */

/** Active work first: an archived goal must never outrank a live one. */
const STATUS_ORDER = { active: 0, completed: 1, archived: 2 };
const byStatus = (a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3);
const byCreated = (a, b) => String(a.createdAt).localeCompare(String(b.createdAt));

/** Soonest deadline first; goals without a deadline sort last (compareDate). */
export function compareDeadline(a, b) {
  const status = byStatus(a, b);
  if (status !== 0) return status;
  const deadline = compareDate(a.deadline, b.deadline);
  if (deadline !== 0) return deadline;
  return byCreated(a, b);
}

/** Closest to done first. */
export function compareProgress(a, b) {
  const status = byStatus(a, b);
  if (status !== 0) return status;
  const diff = progressRatio(b) - progressRatio(a);
  if (Math.abs(diff) > EPSILON) return diff;
  return byCreated(a, b);
}

export function compareTitle(a, b) {
  const status = byStatus(a, b);
  if (status !== 0) return status;
  return a.title.localeCompare(b.title) || byCreated(a, b);
}

/** Newest first. */
export function compareCreated(a, b) {
  const status = byStatus(a, b);
  if (status !== 0) return status;
  return String(b.createdAt).localeCompare(String(a.createdAt));
}

export const SORTS = [
  { id: 'deadline', label: 'Deadline', compare: compareDeadline },
  { id: 'progress', label: 'Progress', compare: compareProgress },
  { id: 'title', label: 'Title', compare: compareTitle },
  { id: 'created', label: 'Newest', compare: compareCreated },
];

export const DEFAULT_SORT = 'deadline';

export const sortComparator = (id) =>
  SORTS.find((sort) => sort.id === id)?.compare || compareDeadline;

export const FILTERS = [
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'archived', label: 'Archived' },
  { id: 'all', label: 'All' },
];

/** Archived goals stay out of the way until asked for. */
export const DEFAULT_FILTER = 'active';

export function matchesFilter(goal, filter, today = todayISO()) {
  if (!goal) return false;
  switch (filter) {
    case 'active':
      return goal.status === 'active';
    case 'completed':
      return goal.status === 'completed';
    case 'archived':
      return goal.status === 'archived';
    case 'overdue':
      return isOverdue(goal, today);
    case 'all':
    default:
      return true;
  }
}

/**
 * @param {{filter?: string, subjectId?: string, sort?: string, today?: string}} [options]
 */
export function listGoals(options = {}) {
  const {
    filter = DEFAULT_FILTER,
    subjectId = '',
    sort = DEFAULT_SORT,
    today = todayISO(),
  } = options;

  return goals
    .all()
    .filter((goal) => (subjectId ? goal.subjectId === subjectId : true))
    .filter((goal) => matchesFilter(goal, filter, today))
    .sort(sortComparator(sort));
}

/** The three sections the list renders. */
export function groupGoals(options = {}) {
  const all = listGoals({ ...options, filter: 'all' });
  return {
    active: all.filter((goal) => goal.status === 'active'),
    completed: all.filter((goal) => goal.status === 'completed'),
    archived: all.filter((goal) => goal.status === 'archived'),
    total: all.length,
  };
}

export const getGoal = (id) => goals.byId(id);
export const hasGoals = () => goals.count() > 0;
export const countGoals = () => goals.count();

export const goalsForSubject = (subjectId) =>
  goals.where((goal) => goal.subjectId === subjectId).sort(compareDeadline);

export const countForSubject = (subjectId) =>
  goals.where((goal) => goal.subjectId === subjectId).length;

export const subjectIdsWithGoals = () => [
  ...new Set(goals.all().map((goal) => goal.subjectId).filter(Boolean)),
];

export const countByStatus = (status) =>
  goals.where((goal) => goal.status === status).length;

export const countActive = () => countByStatus('active');

export const countOverdue = (today = todayISO()) =>
  goals.where((goal) => isOverdue(goal, today)).length;

/** Active goals that have hit their target and are waiting on a decision. */
export const awaitingCompletion = () =>
  goals
    .where((goal) => goal.status === 'active' && hasReachedTarget(goal))
    .sort(compareDeadline);

/* ---------------------------------------------------------------------------
   Validation
   --------------------------------------------------------------------------- */

export function validateGoal(input) {
  const errors = {};
  const title = str(input?.title, LIMITS.title);
  const target = readNumber(input?.target);
  const current = readNumber(input?.current);
  const deadline = String(input?.deadline || '').trim();

  if (!title) errors.title = MESSAGES.titleRequired;

  if (!target.provided || target.value === null) {
    // Blank and "abc" are both "no number here"; > 0 is the spec's floor.
    errors.target = target.provided ? MESSAGES.targetNumber : MESSAGES.targetPositive;
  } else if (target.value <= 0) errors.target = MESSAGES.targetPositive;
  else if (target.value > TARGET_MAX) errors.target = MESSAGES.targetMax;

  if (current.provided && current.value === null) errors.current = MESSAGES.currentNumber;

  if (deadline && !isValidDate(deadline)) errors.deadline = MESSAGES.deadlineInvalid;

  const status = STATUS_IDS.includes(input?.status) ? input.status : DEFAULT_STATUS;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: {
      subjectId: String(input?.subjectId || ''),
      title,
      description: multiline(input?.description, LIMITS.description),
      target: target.value === null ? 0 : target.value,
      // Negative input is clamped, not rejected (spec).
      current: Math.max(0, current.value ?? 0),
      unit: str(input?.unit, LIMITS.unit),
      deadline: isValidDate(deadline) ? deadline : '',
      status,
      source: DEFAULT_SOURCE,
    },
  };
}

/* ---------------------------------------------------------------------------
   Mutations — every result reports `persisted` (Phase 4 write-result plumbing)
   --------------------------------------------------------------------------- */

const fail = (errors) => ({ ok: false, errors, goal: null, persisted: true });

export function createGoal(input = {}) {
  const { valid, errors, value } = validateGoal(input);
  if (!valid) return fail(errors);

  const status = value.status;
  const goal = goals.create({
    ...value,
    status,
    // A goal created straight into "completed" still needs its timestamp.
    completedAt: status === 'completed' ? new Date().toISOString() : '',
  });
  return { ok: true, errors: {}, goal, persisted: goals.lastWriteOk };
}

/**
 * Partial patch merged over the stored record (Phase 2–5 convention).
 * Editing details never changes status or completedAt — that is what the
 * state-machine functions below are for.
 */
export function updateGoal(id, patch = {}) {
  const existing = goals.byId(id);
  if (!existing) return fail({ title: MESSAGES.missing });

  const { valid, errors, value } = validateGoal({ ...existing, ...patch });
  if (!valid) return fail(errors);

  const goal = goals.update(id, {
    ...value,
    status: existing.status,
    completedAt: existing.completedAt,
  });
  if (!goal) return fail({ title: MESSAGES.missing });
  return { ok: true, errors: {}, goal, persisted: goals.lastWriteOk };
}

/**
 * Record progress. Negative input is clamped to 0; values above the target are
 * kept as given ("Exceeded" is worth seeing).
 *
 * Reaching the target does NOT complete the goal — the result reports
 * `justReached` so the UI can offer the choice instead of making it.
 */
export function setProgress(id, value) {
  const existing = goals.byId(id);
  if (!existing) return { ...fail({ current: MESSAGES.missing }), reachedTarget: false, justReached: false };

  const parsed = readNumber(value);
  if (parsed.value === null) {
    return { ...fail({ current: MESSAGES.currentNumber }), reachedTarget: false, justReached: false };
  }

  const wasReached = hasReachedTarget(existing);
  const goal = goals.update(id, { current: Math.max(0, parsed.value) });
  const reachedTarget = hasReachedTarget(goal);

  return {
    ok: true,
    errors: {},
    goal,
    persisted: goals.lastWriteOk,
    reachedTarget,
    justReached: reachedTarget && !wasReached,
  };
}

/** Shared guard so every transition reports the same way. */
function transition(id, action, patch) {
  const existing = goals.byId(id);
  if (!existing) return fail({ status: MESSAGES.missing });
  if (!canTransition(existing, action)) {
    return fail({ status: transitionError(existing, action) });
  }
  const goal = goals.update(id, typeof patch === 'function' ? patch(existing) : patch);
  if (!goal) return fail({ status: MESSAGES.missing });
  return { ok: true, errors: {}, goal, persisted: goals.lastWriteOk };
}

/**
 * Say what is actually wrong. "Already archived" and "restore it first" are
 * different problems and must not be collapsed into one message.
 */
function transitionError(goal, action) {
  switch (action) {
    case 'complete':
      return goal.status === 'completed' ? MESSAGES.alreadyCompleted : MESSAGES.restoreFirst;
    case 'reopen':
      return goal.status === 'active' ? MESSAGES.alreadyActive : MESSAGES.restoreFirst;
    case 'archive':
      return MESSAGES.alreadyArchived;
    case 'restore':
      return MESSAGES.notArchived;
    default:
      return MESSAGES.missing;
  }
}

/** active -> completed. Stamps completedAt. */
export const completeGoal = (id) =>
  transition(id, 'complete', { status: 'completed', completedAt: new Date().toISOString() });

/** completed -> active. Clears completedAt: it was not finished after all. */
export const reopenGoal = (id) =>
  transition(id, 'reopen', { status: 'active', completedAt: '' });

/**
 * active|completed -> archived. completedAt is carried over untouched — '' for
 * an active goal, the original stamp for a completed one — because that is
 * what a later restore reads to decide where the goal belongs.
 */
export const archiveGoal = (id) =>
  transition(id, 'archive', (goal) => ({ status: 'archived', completedAt: goal.completedAt }));

/** archived -> completed when it was completed before, otherwise active. */
export const restoreGoal = (id) =>
  transition(id, 'restore', (goal) => ({
    status: restoreStatus(goal),
    completedAt: goal.completedAt,
  }));

/** Deletion is permanent; the confirmation lives in the UI (M6). */
export function deleteGoal(id) {
  const removed = goals.remove(id);
  return { ok: removed, persisted: goals.lastWriteOk };
}

/**
 * Decision D2: deleting a subject keeps its goals and unlinks them.
 * @returns {number} how many goals were unlinked
 */
export function unlinkGoalsFromSubject(subjectId) {
  // One write, one notification (collection.updateWhere) — see the note there.
  return goals.updateWhere((goal) => goal.subjectId === subjectId, { subjectId: '' });
}

/** Re-read from storage (used after an import or a global wipe). */
export const reloadGoals = () => goals.reload();

/** Register a handler for failed writes (used by the UI from M6). */
export const onGoalsWriteError = (handler) => goals.onWriteError(handler);
