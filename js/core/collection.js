/**
 * Generic persisted collection — the shared CRUD primitive for every
 * StudentHub entity (subjects and timetable entries today; tasks, notes and
 * exams later). It sits on top of core/store.js, which remains the only
 * module that touches localStorage.
 *
 * Guarantees:
 *  - Records are always an array; malformed storage never throws.
 *  - Every record passes through a `sanitize` function on read AND write, so
 *    one corrupt record is dropped instead of breaking the whole module.
 *  - Mutations persist immediately and notify subscribers synchronously.
 */

import { read, write } from './store.js';

/** RFC4122-ish id; crypto.randomUUID when available, otherwise a fallback. */
export function newId(prefix = '') {
  const base =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}_${base}` : base;
}

export const nowISO = () => new Date().toISOString();

/**
 * @template T
 * @param {string} key                storage key (namespaced by core/store.js)
 * @param {(record: any) => T|null} sanitize  returns a clean record, or null to drop it
 */
/**
 * @template T
 * @param {string} key                storage key (namespaced by core/store.js)
 * @param {(record: any) => T|null} sanitize  returns a clean record, or null to drop it
 * @param {{onWriteError?: (info: {key: string, count: number}) => void}} [options]
 *   Phase 4 addition: notified when a persist attempt fails (quota, blocked
 *   storage). Purely additive — existing collections omit it and behave exactly
 *   as before. In-memory state is always kept, so nothing is lost in-session.
 */
export function createCollection(key, sanitize, options = {}) {
  let items = load();
  const listeners = new Set();

  /* Phase 4 write-result plumbing (additive) --------------------------------
     persist() now records whether the write reached storage and notifies any
     registered error handlers, so a UI (the notes editor) can show a real
     "Not saved" state instead of silently losing text.                       */
  let lastWriteOk = true;
  const writeErrorHandlers = new Set();
  if (typeof options.onWriteError === 'function') writeErrorHandlers.add(options.onWriteError);

  function load() {
    const raw = read(key, []);
    if (!Array.isArray(raw)) {
      console.warn(`[collection:${key}] stored value was not an array — resetting`);
      return [];
    }
    const clean = [];
    let dropped = 0;
    for (const record of raw) {
      try {
        const value = sanitize(record);
        if (value && value.id) clean.push(value);
        else dropped += 1;
      } catch (error) {
        dropped += 1;
        console.warn(`[collection:${key}] dropped a malformed record`, error);
      }
    }
    if (dropped) console.warn(`[collection:${key}] dropped ${dropped} malformed record(s)`);
    return clean;
  }

  function persist() {
    lastWriteOk = write(key, items) !== false;

    if (!lastWriteOk) {
      console.warn(`[collection:${key}] could not persist ${items.length} record(s)`);
      for (const handler of [...writeErrorHandlers]) {
        try {
          handler({ key, count: items.length });
        } catch (error) {
          console.warn(`[collection:${key}] write-error handler failed`, error);
        }
      }
    }

    for (const listener of [...listeners]) {
      try {
        listener(items);
      } catch (error) {
        console.warn(`[collection:${key}] subscriber failed`, error);
      }
    }

    return lastWriteOk;
  }

  return {
    /** Defensive copy so callers cannot mutate internal state. */
    all: () => items.map((item) => ({ ...item })),
    byId: (id) => {
      const found = items.find((item) => item.id === id);
      return found ? { ...found } : null;
    },
    where: (predicate) => items.filter(predicate).map((item) => ({ ...item })),
    count: () => items.length,

    create(data) {
      const record = sanitize({
        ...data,
        id: data.id || newId(),
        createdAt: data.createdAt || nowISO(),
        updatedAt: nowISO(),
      });
      if (!record) throw new Error('Record rejected by validation.');
      items = [...items, record];
      persist();
      return { ...record };
    },

    update(id, patch) {
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) return null;
      const record = sanitize({ ...items[index], ...patch, id, updatedAt: nowISO() });
      if (!record) throw new Error('Record rejected by validation.');
      items = items.map((item, i) => (i === index ? record : item));
      persist();
      return { ...record };
    },

    remove(id) {
      const before = items.length;
      items = items.filter((item) => item.id !== id);
      if (items.length === before) return false;
      persist();
      return true;
    },

    /**
     * Bulk patch, e.g. unlinking every record of a deleted subject.
     *
     * Phase 5 M8: the unlink helpers used to call `update()` in a loop, which
     * persisted AND notified once per record. With a list view mounted that
     * meant one full re-render per record — measured at 31.5 s to unlink 100
     * goals out of 500 in Chromium. One write and one notification make the
     * same change in 0.2 s. Behaviour is otherwise identical: same records,
     * same sanitisation, same `updatedAt` bump, same returned count.
     *
     * @returns {number} how many records were changed
     */
    updateWhere(predicate, patch) {
      const stamp = nowISO();
      let changed = 0;
      items = items.map((item) => {
        if (!predicate(item)) return item;
        const record = sanitize({ ...item, ...patch, id: item.id, updatedAt: stamp });
        if (!record) throw new Error('Record rejected by validation.');
        changed += 1;
        return record;
      });
      if (changed) persist();
      return changed;
    },

    /** Bulk delete, e.g. cascading timetable entries when a subject goes. */
    removeWhere(predicate) {
      const before = items.length;
      items = items.filter((item) => !predicate(item));
      const removed = before - items.length;
      if (removed) persist();
      return removed;
    },

    clear() {
      if (!items.length) return;
      items = [];
      persist();
    },

    /** Re-read from storage (used after a global data wipe). */
    reload() {
      items = load();
      persist();
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /* --- Phase 4 additions: write-result visibility (additive only) ------- */

    /** Did the most recent persist reach storage? */
    get lastWriteOk() {
      return lastWriteOk;
    },

    /**
     * Register a handler called whenever a persist attempt fails.
     * @returns {Function} unsubscribe
     */
    onWriteError(handler) {
      if (typeof handler !== 'function') return () => {};
      writeErrorHandlers.add(handler);
      return () => writeErrorHandlers.delete(handler);
    },
  };
}
