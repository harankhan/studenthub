/**
 * Note card — the list row used by the Notes list (Phase 4, M3) and, from M5,
 * by the Subject detail dialog. One component so a note looks identical
 * everywhere, exactly as `task-row.js` does for tasks.
 *
 * M3 boundary: the card intentionally has no "open" affordance yet — the
 * editor arrives in M4, and StudentHub does not ship controls that do nothing.
 * `onOpen` is already supported so M4 only has to pass a handler.
 */

import { el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { colorValue, getSubject } from '../data/subjects.js';
import { displayTitle, snippet, wordCount } from '../data/notes.js';

/**
 * Relative "edited" label. Lives here (rather than core/datetime.js) so the
 * Phase 4 file list stays exactly as specified; M4's editor imports it.
 * @param {string} iso
 */
export function formatEdited(iso, now = Date.now()) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';

  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 45) return 'just now';

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;

  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;

  const date = new Date(then);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  const month = date.toLocaleString('en', { month: 'short' });
  return sameYear
    ? `${date.getDate()} ${month}`
    : `${date.getDate()} ${month} ${date.getFullYear()}`;
}

/**
 * @param {object} note
 * @param {object} [options]
 * @param {Function} [options.onOpen]    passed from M4 onwards
 * @param {Function} [options.onPin]     called after the pin state changes
 * @param {Function} [options.onDelete]
 * @param {boolean}  [options.compact]   subject-detail variant (M5)
 */
export function noteCard(note, options = {}) {
  const { onOpen = null, onPin = null, onDelete = null, compact = false } = options;

  const subject = note.subjectId ? getSubject(note.subjectId) : null;
  const accent = subject ? colorValue(subject.color) : 'var(--border-strong)';
  const title = displayTitle(note);
  const preview = snippet(note);
  const words = wordCount(note.body);

  const titleNode = onOpen
    ? el('button.note-card__title', {
        type: 'button',
        text: title,
        'aria-label': `${title} — open note`,
        on: { click: () => onOpen(note) },
      })
    : el('h3.note-card__title', { text: title });

  const actions = [];

  if (onPin) {
    const pinBtn = el('button.icon-btn.note-card__pin', {
      type: 'button',
      'aria-pressed': String(note.pinned === true),
      'aria-label': note.pinned ? `Unpin ${title}` : `Pin ${title}`,
      title: note.pinned ? 'Unpin' : 'Pin',
      on: { click: () => onPin(note) },
    });
    pinBtn.appendChild(icon('pinned'));
    actions.push(pinBtn);
  }

  if (onDelete) {
    const deleteBtn = el('button.icon-btn', {
      type: 'button',
      'aria-label': `Delete ${title}`,
      title: 'Delete',
      on: { click: () => onDelete(note) },
    });
    deleteBtn.appendChild(icon('trash'));
    actions.push(deleteBtn);
  }

  const meta = [];
  if (subject) {
    meta.push(
      el('span.note-card__subject', {}, [
        el('span.subject-dot', {
          style: { '--subject-color': accent },
          'aria-hidden': 'true',
        }),
        el('span.u-truncate', { text: subject.code || subject.name }),
      ])
    );
  } else if (!compact) {
    meta.push(el('span.t-muted', { text: 'No subject' }));
  }

  meta.push(el('span', { text: `Edited ${formatEdited(note.updatedAt)}` }));
  if (words && !compact) {
    meta.push(el('span', { text: `${words} ${words === 1 ? 'word' : 'words'}` }));
  }

  return el(
    `article.note-card${note.pinned ? '.note-card--pinned' : ''}${compact ? '.note-card--compact' : ''}`,
    { style: { '--subject-color': accent }, 'data-note': note.id },
    [
      el('div.note-card__head', {}, [
        titleNode,
        actions.length ? el('div.note-card__actions', {}, actions) : null,
      ]),
      preview ? el('p.note-card__snippet', { text: preview }) : null,
      el('p.note-card__meta', {}, meta),
    ]
  );
}
