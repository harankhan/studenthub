/**
 * Notes — entity definition, validation, CRUD and queries (Phase 4, M1).
 * Storage key: `studenthub.v1.notes` (array of note records).
 *
 * Record shape (PHASE-4-SPEC.md §3):
 * { id, title, body, subjectId, pinned, createdAt, updatedAt }
 *
 * Notes reference subjects by id only. Per decision D5, deleting a subject
 * KEEPS its notes and unlinks them (`subjectId: ''`) — identical to tasks.
 *
 * This module is the data layer only. No DOM, no rendering: the list view and
 * editor arrive in later milestones.
 */

import { createCollection } from '../core/collection.js';

export const LIMITS = Object.freeze({
  title: 120,
  body: 20000,
  snippet: 110,
});

/** Shown wherever a note has no title of its own. */
export const UNTITLED = 'Untitled note';

const trimTitle = (value) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITS.title);

/** Body keeps its line breaks; only trailing whitespace is normalised away. */
const trimBody = (value) =>
  String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .slice(0, LIMITS.body);

/**
 * Shrink a record to the known shape; return null to drop it entirely.
 *
 * Note: an *existing* note that has been emptied is deliberately KEPT
 * (spec §4.4 — clearing the text must never silently delete a note). Empty
 * drafts are simply never created in the first place (see `createNote`).
 */
function sanitizeNote(record) {
  if (!record || typeof record !== 'object') return null;
  if (!record.id) return null;

  const now = new Date().toISOString();

  return {
    id: String(record.id),
    title: trimTitle(record.title),
    body: trimBody(record.body),
    subjectId: record.subjectId ? String(record.subjectId) : '',
    pinned: record.pinned === true,
    createdAt: record.createdAt || now,
    updatedAt: record.updatedAt || record.createdAt || now,
  };
}

export const notes = createCollection('notes', sanitizeNote);

/* ---------------------------------------------------------------------------
   Derived helpers
   --------------------------------------------------------------------------- */

export const isEmptyNote = (note) =>
  !String(note?.title || '').trim() && !String(note?.body || '').trim();

export const displayTitle = (note) => {
  const title = String(note?.title || '').trim();
  if (title) return title;
  const firstLine = String(note?.body || '')
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);
  return firstLine ? firstLine.slice(0, LIMITS.title) : UNTITLED;
};

/** First ~110 characters of the body, collapsed to a single line. */
export function snippet(note, length = LIMITS.snippet) {
  const text = String(note?.body || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}

export function wordCount(text) {
  const value = String(text || '').trim();
  if (!value) return 0;
  return value.split(/\s+/).length;
}

export const charCount = (text) => String(text || '').length;

/** Convenience for the editor footer once it exists. */
export const noteStats = (note) => ({
  words: wordCount(note?.body),
  characters: charCount(note?.body),
  limit: LIMITS.body,
  atLimit: charCount(note?.body) >= LIMITS.body,
});

/* ---------------------------------------------------------------------------
   Sorting & queries
   --------------------------------------------------------------------------- */

const byEdited = (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt));
const byCreated = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));

const byTitle = (a, b) => {
  const at = displayTitle(a);
  const bt = displayTitle(b);
  // Untitled notes sink to the bottom of an A–Z listing.
  const aUntitled = at === UNTITLED;
  const bUntitled = bt === UNTITLED;
  if (aUntitled !== bUntitled) return aUntitled ? 1 : -1;
  return at.localeCompare(bt, undefined, { sensitivity: 'base', numeric: true });
};

export const SORTS = [
  { id: 'edited', label: 'Recently edited', compare: byEdited },
  { id: 'created', label: 'Recently created', compare: byCreated },
  { id: 'title', label: 'Title A–Z', compare: byTitle },
];

export const DEFAULT_SORT = 'edited';

export const sortComparator = (id) =>
  SORTS.find((s) => s.id === id)?.compare || byEdited;

/** Pinned notes always lead, then the chosen sort applies within each block. */
function pinnedFirst(compare) {
  return (a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return compare(a, b);
  };
}

const matchesSearch = (note, needle) => {
  if (!needle) return true;
  return (
    note.title.toLowerCase().includes(needle) ||
    note.body.toLowerCase().includes(needle)
  );
};

/**
 * The list query used by the notes view.
 * @param {{subjectId?: string, search?: string, sort?: string}} [options]
 *   `subjectId: ''` (default) means "all subjects".
 */
export function listNotes({ subjectId = '', search = '', sort = DEFAULT_SORT } = {}) {
  const needle = String(search || '').trim().toLowerCase();

  return notes
    .all()
    .filter((note) => (subjectId ? note.subjectId === subjectId : true))
    .filter((note) => matchesSearch(note, needle))
    .sort(pinnedFirst(sortComparator(sort)));
}

/** Same query, split into the two headings the list renders. */
export function groupNotes(options = {}) {
  const all = listNotes(options);
  return {
    pinned: all.filter((note) => note.pinned),
    rest: all.filter((note) => !note.pinned),
    total: all.length,
  };
}

export const getNote = (id) => notes.byId(id);
export const hasNotes = () => notes.count() > 0;
export const countNotes = () => notes.count();

export const notesForSubject = (subjectId) =>
  notes.where((note) => note.subjectId === subjectId).sort(pinnedFirst(byEdited));

export const countForSubject = (subjectId) =>
  notes.where((note) => note.subjectId === subjectId).length;

/** Subject ids that actually have notes — drives the filter chips. */
export function subjectIdsWithNotes() {
  return [...new Set(notes.all().map((note) => note.subjectId).filter(Boolean))];
}

/* ---------------------------------------------------------------------------
   Mutations

   Every mutation reports `persisted`, taken from the collection's write
   result, so the editor can show a real "Not saved — storage full" state
   (spec §3.3 / §7). The in-memory record is always returned regardless.
   --------------------------------------------------------------------------- */

export function validateNote(input) {
  // Notes have no required fields: a title-only or body-only note is valid.
  // Length limits are applied by truncation rather than rejection.
  return {
    valid: true,
    errors: {},
    value: {
      title: trimTitle(input?.title),
      body: trimBody(input?.body),
      subjectId: String(input?.subjectId || ''),
      pinned: input?.pinned === true,
    },
  };
}

/**
 * Create a note. An entirely empty draft is NOT persisted (spec §3.2/§4.4);
 * the caller receives `{ ok: false, reason: 'empty' }` and can discard it.
 */
export function createNote(input = {}) {
  const { value } = validateNote(input);
  if (isEmptyNote(value)) return { ok: false, reason: 'empty', note: null, persisted: true };

  const note = notes.create(value);
  return { ok: true, note, persisted: notes.lastWriteOk };
}

/** Partial patch merged over the stored record (Phase 2/3 convention). */
export function updateNote(id, patch = {}) {
  const existing = notes.byId(id);
  if (!existing) return { ok: false, reason: 'missing', note: null, persisted: true };

  const merged = { ...existing, ...patch };
  const { value } = validateNote(merged);

  // Emptying an existing note is allowed — it is kept until explicitly deleted.
  const note = notes.update(id, value);
  if (!note) return { ok: false, reason: 'missing', note: null, persisted: true };

  return { ok: true, note, persisted: notes.lastWriteOk };
}

export function deleteNote(id) {
  const removed = notes.remove(id);
  return { ok: removed, persisted: notes.lastWriteOk };
}

/** Toggle, or force with an explicit boolean. */
export function setPinned(id, pinned) {
  const existing = notes.byId(id);
  if (!existing) return { ok: false, reason: 'missing', note: null, persisted: true };
  const next = pinned === undefined ? !existing.pinned : Boolean(pinned);
  return updateNote(id, { pinned: next });
}

/**
 * Decision D5: deleting a subject keeps its notes and unlinks them.
 * @returns {number} how many notes were unlinked
 */
export function unlinkNotesFromSubject(subjectId) {
  const affected = notes.where((note) => note.subjectId === subjectId);
  for (const note of affected) notes.update(note.id, { subjectId: '' });
  return affected.length;
}

/** Register a handler for failed writes (used by the editor in M4). */
export const onNotesWriteError = (handler) => notes.onWriteError(handler);
