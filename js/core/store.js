/**
 * Local persistence layer.
 *
 * The whole app is backend-free: everything lives in localStorage under a
 * single namespaced, versioned key prefix (`studenthub.v1.*`). This module
 * is the ONLY place that touches localStorage, so later phases (tasks,
 * subjects, notes…) can be added without scattering storage logic, and an
 * export/import feature can be built on top of it.
 */

import { APP } from '../config/app.config.js';

const PREFIX = `${APP.storageNamespace}.v${APP.storageVersion}.`;

/** localStorage can throw (private mode, disabled cookies, quota). */
let available = null;

export function isStorageAvailable() {
  if (available !== null) return available;
  try {
    const probe = `${PREFIX}__probe__`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    available = true;
  } catch {
    available = false;
  }
  return available;
}

/** In-memory fallback so the app still runs when storage is blocked. */
const memory = new Map();

export function read(key, fallback = null) {
  const fullKey = PREFIX + key;
  try {
    const raw = isStorageAvailable()
      ? window.localStorage.getItem(fullKey)
      : memory.get(fullKey) ?? null;
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`[store] could not read "${key}"`, error);
    return fallback;
  }
}

export function write(key, value) {
  const fullKey = PREFIX + key;
  const raw = JSON.stringify(value);
  try {
    if (isStorageAvailable()) window.localStorage.setItem(fullKey, raw);
    else memory.set(fullKey, raw);
    return true;
  } catch (error) {
    console.warn(`[store] could not write "${key}"`, error);
    return false;
  }
}

export function remove(key) {
  const fullKey = PREFIX + key;
  try {
    window.localStorage.removeItem(fullKey);
  } catch {
    /* ignore */
  }
  memory.delete(fullKey);
}

/** List every StudentHub key currently stored (namespaced, without prefix). */
export function keys() {
  if (!isStorageAvailable()) return [...memory.keys()].map((k) => k.slice(PREFIX.length));
  return Object.keys(window.localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => k.slice(PREFIX.length));
}

/** Remove all StudentHub data. Never touches other apps' keys. */
export function clearAll() {
  keys().forEach(remove);
}

/**
 * Create an observable slice of persisted state.
 * @template T
 * @param {string} key
 * @param {T} defaults
 */
export function createStore(key, defaults) {
  let state = { ...defaults, ...(read(key) || {}) };
  const listeners = new Set();

  const notify = (changed) => {
    for (const listener of listeners) listener(state, changed);
  };

  return {
    get: () => ({ ...state }),
    /** @param {keyof T} field */
    value: (field) => state[field],
    set(patch) {
      const next = { ...state, ...patch };
      const changed = Object.keys(patch).filter((k) => next[k] !== state[k]);
      if (!changed.length) return state;
      state = next;
      write(key, state);
      notify(changed);
      return state;
    },
    reset() {
      state = { ...defaults };
      write(key, state);
      notify(Object.keys(defaults));
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
