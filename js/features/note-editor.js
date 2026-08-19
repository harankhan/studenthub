/**
 * Note editor (Phase 4, M4) — title + body with autosave, Markdown preview,
 * subject assignment, pin and delete.
 *
 * Persistence contract (spec §7):
 *   1. keystroke        → in-memory draft updated immediately
 *   2. 600 ms idle      → write through data/notes.js
 *   3. blur / subject / pin / preview / back / unmount / pagehide → flush now
 *   4. every write reports success; failure never discards the text
 *   5. worst-case loss  → the last 600 ms of typing, and only on a hard kill
 *
 * A brand-new note is an in-memory DRAFT: nothing is persisted until it has a
 * title or a body (spec §3.2/§4.4). On first save the draft is promoted and the
 * URL is rewritten with history.replaceState — deliberately, because that does
 * NOT fire hashchange and therefore cannot re-render the view mid-keystroke.
 */

import { el, uid } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { renderMarkdown } from '../core/markdown.js';
import { colorValue, listSubjects } from '../data/subjects.js';
import {
  LIMITS,
  createNote,
  displayTitle,
  getNote,
  noteStats,
  setPinned,
  updateNote,
} from '../data/notes.js';
import { toast } from '../ui/toast.js';
import { formatEdited } from './note-card.js';
import { openDeleteNoteDialog } from './note-dialog.js';

const AUTOSAVE_MS = 600;
const ANNOUNCE_THROTTLE_MS = 5000;

/**
 * @param {object} config
 * @param {string|null} config.noteId      existing note id, or null for a draft
 * @param {Function} config.onClose        called to leave the editor
 * @param {Function} [config.onPromoted]   called with the new id when a draft is saved
 * @param {Function} [config.onChanged]    called after any successful write
 * @param {boolean}  [config.showBack]     show the mobile back button
 */
export function createNoteEditor(config) {
  const { noteId = null, onClose, onPromoted = null, onChanged = null, showBack = true } = config;

  const existing = noteId ? getNote(noteId) : null;

  /* ---------- not-found state (deep link to a deleted note) -------------- */
  if (noteId && !existing) {
    const back = el('button.btn.btn--secondary', { type: 'button', on: { click: () => onClose() } });
    back.append(icon('chevronLeft', { class: 'btn__icon' }), 'Back to notes');
    const node = el('section.note-editor.note-editor--missing', {}, [
      el('div.empty', {}, [
        el('div.empty__icon', { 'aria-hidden': 'true' }, [icon('note')]),
        el('p.empty__title', { text: 'Note not found' }),
        el('p.empty__text', {
          text: 'This note no longer exists on this device. It may have been deleted.',
        }),
        el('div', { style: { marginTop: 'var(--sp-2)' } }, [back]),
      ]),
    ]);
    return {
      node,
      missing: true,
      focus: () => back.focus({ preventScroll: true }),
      flush: () => {},
      destroy: () => {},
      currentId: () => null,
    };
  }

  /* ---------- state ------------------------------------------------------- */
  let id = existing?.id || null;
  let pinned = existing?.pinned === true;
  let saveState = 'idle'; // idle | saving | saved | error
  let saveTimer = null;
  let announcedAt = 0;
  let limitWarned = false;
  let destroyed = false;

  const titleId = uid('note-title');
  const bodyId = uid('note-body');
  const subjectId = uid('note-subject');

  /* ---------- fields ------------------------------------------------------ */
  const titleInput = el('input.note-editor__title', {
    id: titleId,
    type: 'text',
    value: existing?.title || '',
    placeholder: 'Note title',
    maxlength: String(LIMITS.title),
    autocomplete: 'off',
    'aria-label': 'Note title',
  });

  const bodyInput = el('textarea.note-editor__body', {
    id: bodyId,
    placeholder: 'Start writing…  Markdown is supported: # heading, **bold**, - list',
    maxlength: String(LIMITS.body),
    'aria-label': 'Note body',
    spellcheck: 'true',
    text: existing?.body || '',
  });

  const preview = el('div.note-preview', {
    hidden: true,
    tabindex: '0',
    role: 'region',
    'aria-label': 'Formatted preview',
  });

  const subjectSelect = el(
    'select.select.note-editor__subject',
    { id: subjectId, 'aria-label': 'Subject' },
    [
      el('option', { value: '', text: 'No subject' }),
      ...listSubjects().map((subject) =>
        el('option', {
          value: subject.id,
          text: subject.code ? `${subject.name} (${subject.code})` : subject.name,
        })
      ),
    ]
  );
  subjectSelect.value = existing?.subjectId || '';

  const saveStatus = el('span.note-editor__status', { text: '' });
  const counts = el('span.note-editor__counts', { text: '' });

  /* ---------- buttons ----------------------------------------------------- */
  const backBtn = el('button.icon-btn.note-editor__back', {
    type: 'button',
    'aria-label': 'Back to notes',
    title: 'Back',
  });
  backBtn.appendChild(icon('chevronLeft'));

  const pinBtn = el('button.icon-btn', {
    type: 'button',
    'aria-pressed': String(pinned),
    'aria-label': pinned ? 'Unpin note' : 'Pin note',
    title: pinned ? 'Unpin' : 'Pin',
  });
  pinBtn.appendChild(icon('pinned'));

  const previewBtn = el('button.btn.btn--ghost.btn--sm', {
    type: 'button',
    'aria-pressed': 'false',
  });
  previewBtn.append(icon('eye', { class: 'btn__icon' }), 'Preview');

  const deleteBtn = el('button.icon-btn', {
    type: 'button',
    'aria-label': 'Delete note',
    title: 'Delete',
  });
  deleteBtn.appendChild(icon('trash'));

  /* ---------- helpers ----------------------------------------------------- */
  const snapshot = () => ({
    title: titleInput.value,
    body: bodyInput.value,
    subjectId: subjectSelect.value,
    pinned,
  });

  const isEmpty = () => !titleInput.value.trim() && !bodyInput.value.trim();

  function announce(message) {
    const region = document.querySelector('#route-announcer');
    if (!region) return;
    const now = Date.now();
    if (now - announcedAt < ANNOUNCE_THROTTLE_MS) return;
    announcedAt = now;
    region.textContent = message;
  }

  function paintStatus() {
    saveStatus.classList.toggle('is-error', saveState === 'error');
    const stats = noteStats({ body: bodyInput.value });
    counts.textContent = `${stats.words} ${stats.words === 1 ? 'word' : 'words'} · ${stats.characters}/${LIMITS.body}`;

    if (saveState === 'saving') {
      saveStatus.textContent = 'Saving…';
      return;
    }
    if (saveState === 'error') {
      saveStatus.textContent = 'Not saved — storage full';
      return;
    }
    if (saveState === 'saved') {
      saveStatus.textContent = 'Saved';
      return;
    }
    const current = id ? getNote(id) : null;
    saveStatus.textContent = current ? `Edited ${formatEdited(current.updatedAt)}` : 'Not saved yet';
  }

  /**
   * Persist the current state.
   * @param {{reason?: string}} [options]
   * @returns {boolean|null} true saved, false failed, null nothing to do
   */
  function save() {
    window.clearTimeout(saveTimer);
    saveTimer = null;

    const values = snapshot();

    // An untouched draft is never written (spec §3.2/§4.4).
    if (!id && isEmpty()) {
      saveState = 'idle';
      paintStatus();
      return null;
    }

    const result = id ? updateNote(id, values) : createNote(values);

    if (!result.ok) {
      saveState = 'error';
      paintStatus();
      return false;
    }

    if (!id && result.note) {
      id = result.note.id;
      onPromoted?.(id);
    }

    if (result.persisted === false) {
      if (saveState !== 'error') {
        toast('Storage is full — your text is kept here but not saved.', { variant: 'error' });
      }
      saveState = 'error';
      announce('Warning: this note could not be saved to storage.');
      paintStatus();
      return false;
    }

    saveState = 'saved';
    announce('Note saved.');
    paintStatus();
    onChanged?.(id);

    // Settle back to the relative "Edited …" label.
    window.setTimeout(() => {
      if (destroyed || saveState !== 'saved') return;
      saveState = 'idle';
      paintStatus();
    }, 1500);

    return true;
  }

  function scheduleSave() {
    saveState = 'saving';
    paintStatus();
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(save, AUTOSAVE_MS);
  }

  function flush() {
    if (saveTimer || saveState === 'saving') return save();
    return null;
  }

  /* ---------- events ------------------------------------------------------ */
  const onInput = () => {
    // Keep the field, the counter and storage in agreement: the data layer
    // clamps at LIMITS.body, so the textarea must not hold more than that.
    if (bodyInput.value.length > LIMITS.body) {
      const caret = bodyInput.selectionStart;
      bodyInput.value = bodyInput.value.slice(0, LIMITS.body);
      try {
        bodyInput.setSelectionRange(Math.min(caret, LIMITS.body), Math.min(caret, LIMITS.body));
      } catch {
        /* selection APIs can refuse — harmless */
      }
    }
    if (bodyInput.value.length >= LIMITS.body && !limitWarned) {
      limitWarned = true;
      toast(`Note limit reached (${LIMITS.body.toLocaleString()} characters).`, { variant: 'error' });
    }
    scheduleSave();
  };

  titleInput.addEventListener('input', onInput);
  bodyInput.addEventListener('input', onInput);
  titleInput.addEventListener('blur', flush);
  bodyInput.addEventListener('blur', flush);

  subjectSelect.addEventListener('change', () => {
    scheduleSave();
    save();
  });

  pinBtn.addEventListener('click', () => {
    pinned = !pinned;
    pinBtn.setAttribute('aria-pressed', String(pinned));
    pinBtn.setAttribute('aria-label', pinned ? 'Unpin note' : 'Pin note');
    pinBtn.title = pinned ? 'Unpin' : 'Pin';
    if (id) {
      const result = setPinned(id, pinned);
      if (result.ok && result.persisted === false) saveState = 'error';
      paintStatus();
      onChanged?.(id);
    } else {
      save(); // promotes the draft if it has content
    }
  });

  previewBtn.addEventListener('click', () => {
    const showing = preview.hidden;
    flush();
    if (showing) preview.innerHTML = renderMarkdown(bodyInput.value);
    preview.hidden = !showing;
    bodyInput.hidden = showing;
    previewBtn.setAttribute('aria-pressed', String(showing));
    previewBtn.lastChild.textContent = showing ? 'Edit' : 'Preview';
    (showing ? preview : bodyInput).focus({ preventScroll: true });
  });

  deleteBtn.addEventListener('click', async () => {
    const current = id ? getNote(id) : null;
    if (!current) {
      onClose();
      return;
    }
    window.clearTimeout(saveTimer);
    const removed = await openDeleteNoteDialog(current);
    if (removed) {
      id = null;
      onClose();
    }
  });

  backBtn.addEventListener('click', () => {
    flush();
    onClose();
  });

  // Escape leaves the editor (mobile full-screen behaviour, spec §4.2).
  const onKeydown = (event) => {
    if (event.key !== 'Escape') return;
    if (document.querySelector('dialog.modal[open]')) return; // a dialog owns Escape
    event.preventDefault();
    flush();
    onClose();
  };

  // Tab kill / app switch: last chance to persist.
  const onPageHide = () => flush();

  document.addEventListener('keydown', onKeydown);
  window.addEventListener('pagehide', onPageHide);

  /* ---------- markup ------------------------------------------------------ */
  const node = el('section.note-editor', { 'aria-label': 'Note editor' }, [
    el('header.note-editor__bar', {}, [
      showBack ? backBtn : null,
      el('div.note-editor__bar-actions', {}, [previewBtn, pinBtn, deleteBtn]),
    ]),

    el('div.note-editor__doc', {}, [
      el('label.sr-only', { for: titleId, text: 'Note title' }),
      titleInput,
      el('label.sr-only', { for: bodyId, text: 'Note body' }),
      bodyInput,
      preview,
    ]),

    el('footer.note-editor__foot', {}, [
      el('label.sr-only', { for: subjectId, text: 'Subject' }),
      subjectSelect,
      el('span.note-editor__meta', {}, [counts, saveStatus]),
    ]),
  ]);

  paintStatus();

  return {
    node,
    missing: false,
    currentId: () => id,
    focus() {
      (existing ? bodyInput : titleInput).focus({ preventScroll: true });
    },
    flush,
    destroy() {
      destroyed = true;
      flush();
      window.clearTimeout(saveTimer);
      document.removeEventListener('keydown', onKeydown);
      window.removeEventListener('pagehide', onPageHide);
    },
  };
}

/** Used by the view for the editor pane heading on desktop. */
export const editorTitleFor = (note) => (note ? displayTitle(note) : 'New note');

/** Accent colour for the editor spine. */
export const editorAccent = (note) => {
  const subject = note?.subjectId ? listSubjects().find((s) => s.id === note.subjectId) : null;
  return subject ? colorValue(subject.color) : 'var(--border-strong)';
};
