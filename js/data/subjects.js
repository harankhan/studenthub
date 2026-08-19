/**
 * Subjects — entity definition, validation and CRUD.
 * Storage key: `studenthub.v1.subjects` (array of subject records).
 *
 * Record shape:
 * { id, name, code, teacher, room, description, color, resourceUrl,
 *   createdAt, updatedAt }
 */

import { createCollection } from '../core/collection.js';

/**
 * A restrained palette that reads well on both themes. Subjects pick one of
 * these instead of an arbitrary colour, so the interface never turns noisy.
 */
export const SUBJECT_COLORS = [
  { id: 'indigo', label: 'Indigo', value: '#6b87ff' },
  { id: 'teal', label: 'Teal', value: '#3fb9a1' },
  { id: 'amber', label: 'Amber', value: '#e0a558' },
  { id: 'rose', label: 'Rose', value: '#ec6f7f' },
  { id: 'violet', label: 'Violet', value: '#a07cf0' },
  { id: 'sky', label: 'Sky', value: '#4fa3e3' },
  { id: 'lime', label: 'Lime', value: '#7fbc5c' },
  { id: 'slate', label: 'Slate', value: '#8c95a6' },
];

export const DEFAULT_COLOR = SUBJECT_COLORS[0].id;

export const colorValue = (id) =>
  SUBJECT_COLORS.find((c) => c.id === id)?.value || SUBJECT_COLORS[0].value;

const LIMITS = {
  name: 60,
  code: 10,
  teacher: 60,
  room: 30,
  description: 400,
  resourceUrl: 500,
};

const str = (value, max) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** Multi-line safe trim (descriptions keep their line breaks). */
const text = (value, max) =>
  String(value ?? '')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, max);

/**
 * Accepts "example.com/page" as well as a full URL. Returns a normalised
 * https URL string, or '' when the input cannot be understood.
 */
export function normaliseUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (!url.hostname.includes('.')) return '';
    return url.toString().slice(0, LIMITS.resourceUrl);
  } catch {
    return '';
  }
}

export const isUrlLike = (value) => normaliseUrl(value) !== '';

/** Shrink a record to the known shape; return null to drop it entirely. */
function sanitizeSubject(record) {
  if (!record || typeof record !== 'object') return null;
  const name = str(record.name, LIMITS.name);
  if (!name) return null;
  const colorId = SUBJECT_COLORS.some((c) => c.id === record.color)
    ? record.color
    : DEFAULT_COLOR;

  return {
    id: String(record.id || ''),
    name,
    code: str(record.code, LIMITS.code).toUpperCase(),
    teacher: str(record.teacher, LIMITS.teacher),
    room: str(record.room, LIMITS.room),
    description: text(record.description, LIMITS.description),
    color: colorId,
    resourceUrl: normaliseUrl(record.resourceUrl),
    createdAt: record.createdAt || new Date().toISOString(),
    updatedAt: record.updatedAt || new Date().toISOString(),
  };
}

export const subjects = createCollection('subjects', sanitizeSubject);

/* ---------------------------------------------------------------------------
   Queries
   --------------------------------------------------------------------------- */

export const listSubjects = () =>
  subjects.all().sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

export const getSubject = (id) => subjects.byId(id);

export const hasSubjects = () => subjects.count() > 0;

export function findByName(name, excludeId = null) {
  const needle = str(name, LIMITS.name).toLowerCase();
  if (!needle) return null;
  return (
    subjects.all().find((s) => s.name.toLowerCase() === needle && s.id !== excludeId) || null
  );
}

/* ---------------------------------------------------------------------------
   Validation — returns field-level messages the form renders inline
   --------------------------------------------------------------------------- */

export function validateSubject(input, { excludeId = null } = {}) {
  const errors = {};
  const name = str(input.name, LIMITS.name);

  if (!name) errors.name = 'Subject name is required.';
  else if (name.length < 2) errors.name = 'Use at least 2 characters.';
  else if (findByName(name, excludeId)) errors.name = 'A subject with this name already exists.';

  if (input.resourceUrl && String(input.resourceUrl).trim() && !isUrlLike(input.resourceUrl)) {
    errors.resourceUrl = 'Enter a valid link, e.g. classroom.google.com/c/abc';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: {
      name,
      code: str(input.code, LIMITS.code).toUpperCase(),
      teacher: str(input.teacher, LIMITS.teacher),
      room: str(input.room, LIMITS.room),
      description: text(input.description, LIMITS.description),
      color: SUBJECT_COLORS.some((c) => c.id === input.color) ? input.color : DEFAULT_COLOR,
      resourceUrl: normaliseUrl(input.resourceUrl),
    },
  };
}

export function createSubject(input) {
  const { valid, errors, value } = validateSubject(input);
  if (!valid) return { ok: false, errors };
  return { ok: true, subject: subjects.create(value) };
}

export function updateSubject(id, input) {
  const existing = subjects.byId(id);
  if (!existing) return { ok: false, errors: { name: 'This subject no longer exists.' } };

  // Merge over the stored record so a partial patch never wipes other fields.
  const { valid, errors, value } = validateSubject({ ...existing, ...input }, {
    excludeId: id,
  });
  if (!valid) return { ok: false, errors };

  const subject = subjects.update(id, value);
  if (!subject) return { ok: false, errors: { name: 'This subject no longer exists.' } };
  return { ok: true, subject };
}
