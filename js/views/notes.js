/**
 * Notes — Phase 4, M3 (list) + M4 (editor, autosave, deep links).
 *
 * Routing model, deliberately built on what Phase 1's router already does:
 *   #/notes                → list
 *   #/notes?note=<id>      → that note in the editor (deep-linkable, refresh-safe)
 *   #/notes?note=new       → a new in-memory draft
 *
 * On phones the editor replaces the list (full screen, back button). From
 * 1024px up the two live side by side (spec §5.2 / §6).
 */

import { clear, el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { colorValue, getSubject, listSubjects, subjects } from '../data/subjects.js';
import {
  DEFAULT_SORT,
  SORTS,
  countNotes,
  displayTitle,
  getNote,
  groupNotes,
  hasNotes,
  notes,
  setPinned,
  subjectIdsWithNotes,
} from '../data/notes.js';
import { noteCard } from '../features/note-card.js';
import { openDeleteNoteDialog } from '../features/note-dialog.js';
import { createNoteEditor } from '../features/note-editor.js';
import { toast } from '../ui/toast.js';
import { emptyState, pageHead } from './_shared.js';

const DESKTOP = '(min-width: 1024px)';
const NEW = 'new';

/** View state kept while the app is open (Phase 3 precedent). */
let state = { subjectId: '', search: '', sort: DEFAULT_SORT };
/**
 * Set only at the moment the user opens a note from the list, and consumed by
 * the very next render. A module-level flag that outlived its navigation could
 * send Back to an unrelated route, so it is deliberately single-use.
 */
let openedFromList = false;

let announceTimer = null;
function announce(message, delay = 200) {
  const region = document.querySelector('#route-announcer');
  if (!region) return;
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => {
    region.textContent = message;
  }, delay);
}

/* ---------------------------------------------------------------------------
   Navigation helpers
   --------------------------------------------------------------------------- */

const openNote = (id) => {
  openedFromList = true;
  window.location.hash = `#/notes?note=${encodeURIComponent(id)}`;
};

/**
 * @param {boolean} fromList  true when THIS editor was opened from the list,
 *   in which case Back unwinds the history entry we added; a deep-linked or
 *   reloaded editor navigates to the list explicitly instead.
 */
function closeEditor(fromList) {
  if (fromList && window.history.length > 1) {
    window.history.back();
    return;
  }
  window.location.hash = '#/notes';
}

/**
 * Rewrite the URL when a draft becomes a real note.
 * replaceState does NOT fire hashchange, so the view is never re-rendered
 * mid-keystroke — that is the whole point of using it here.
 */
function replaceNoteInUrl(id) {
  try {
    const url = new URL(window.location.href);
    url.hash = `#/notes?note=${encodeURIComponent(id)}`;
    window.history.replaceState(window.history.state, '', url);
  } catch {
    /* history is unavailable (rare) — the editor still works in memory */
  }
}

/* ---------------------------------------------------------------------------
   List
   --------------------------------------------------------------------------- */

function newNoteButton({ small = false } = {}) {
  const btn = el(`button.btn.btn--primary${small ? '.btn--sm' : ''}`, {
    type: 'button',
    on: {
      click: () => {
        openedFromList = true;
        window.location.hash = `#/notes?note=${NEW}`;
      },
    },
  });
  btn.append(icon('plus', { class: 'btn__icon' }), 'New note');
  return btn;
}

function subjectFilters(onChange) {
  const withNotes = new Set(subjectIdsWithNotes());
  const available = listSubjects().filter((subject) => withNotes.has(subject.id));
  if (!available.length) return null;

  const chip = (id, label, { color = null, count } = {}) =>
    el(
      'button.note-filter',
      {
        type: 'button',
        'aria-pressed': String(state.subjectId === id),
        'data-subject': id || 'all',
        on: {
          click: () => {
            if (state.subjectId === id) return;
            state = { ...state, subjectId: id };
            onChange({ announce: true });
          },
        },
      },
      [
        color
          ? el('span.note-filter__dot', {
              style: { '--subject-color': color },
              'aria-hidden': 'true',
            })
          : null,
        label,
        el('span.note-filter__count', { text: String(count), 'aria-hidden': 'true' }),
        el('span.sr-only', { text: ` ${count} notes` }),
      ]
    );

  const chips = [chip('', 'All', { count: countNotes() })];
  for (const subject of available) {
    chips.push(
      chip(subject.id, subject.code || subject.name, {
        color: colorValue(subject.color),
        count: notes.where((note) => note.subjectId === subject.id).length,
      })
    );
  }

  return el('div.note-filters', { role: 'group', 'aria-label': 'Filter notes by subject' }, chips);
}

function controls(onChange) {
  const searchInput = el('input.input', {
    id: 'note-search',
    type: 'search',
    value: state.search,
    placeholder: 'Search…',
    'aria-label': 'Search notes',
    autocomplete: 'off',
    on: {
      input: (event) => {
        state = { ...state, search: event.target.value };
        onChange({ keepSearchFocus: true, announce: true, announceDelay: 700 });
      },
    },
  });

  const sortSelect = el(
    'select.select',
    {
      id: 'note-sort',
      'aria-label': 'Sort notes',
      on: {
        change: (event) => {
          state = { ...state, sort: event.target.value };
          onChange({ announce: true });
        },
      },
    },
    SORTS.map((sort) => el('option', { value: sort.id, text: sort.label }))
  );
  sortSelect.value = state.sort;

  return el('div.note-controls', {}, [
    el('div.note-search', {}, [icon('search'), searchInput]),
    el('span.note-controls__label', { text: 'Sort', 'aria-hidden': 'true' }),
    sortSelect,
  ]);
}

function focusAfterDelete(host) {
  const target =
    host.querySelector('.note-card__title') ||
    host.querySelector('#note-search') ||
    host.querySelector('.note-filter');
  target?.focus?.({ preventScroll: true });
}

function cardFor(note, host, repaint, selectedId) {
  const card = noteCard(note, {
    onOpen: (target) => openNote(target.id),
    onPin: (target) => {
      const result = setPinned(target.id);
      if (!result.ok) {
        toast('That note no longer exists.', { variant: 'error' });
        return;
      }
      if (result.persisted === false) {
        toast('Pin changed, but it could not be saved to storage.', { variant: 'error' });
      }
      announce(`${displayTitle(result.note)} ${result.note.pinned ? 'pinned' : 'unpinned'}.`, 0);
      repaint();
    },
    onDelete: async (target) => {
      const removed = await openDeleteNoteDialog(target);
      if (removed) focusAfterDelete(host);
    },
  });

  if (note.id === selectedId) {
    card.classList.add('note-card--selected');
    card.setAttribute('aria-current', 'true');
  }
  return card;
}

function group(label, items, host, repaint, selectedId) {
  return el('section.note-group', {}, [
    el('div.note-group__head', {}, [
      el('h2.t-eyebrow', { text: label }),
      el('span.note-group__count', { text: String(items.length) }),
    ]),
    el(
      'div.note-list',
      {},
      items.map((note) => cardFor(note, host, repaint, selectedId))
    ),
  ]);
}

function emptyFor() {
  if (!hasNotes()) {
    return emptyState({
      iconName: 'note',
      title: 'No notes yet',
      text: 'Write your first note — it is searchable, can be linked to a subject and is stored on this device.',
      children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [newNoteButton()]),
    });
  }

  if (state.search.trim()) {
    return emptyState({
      iconName: 'search',
      title: 'No notes match your search',
      text: `Nothing matches “${state.search.trim()}” in this view. Try a different word, or switch back to All subjects.`,
    });
  }

  const subject = state.subjectId ? getSubject(state.subjectId) : null;
  return emptyState({
    iconName: 'note',
    title: subject ? `No notes for ${subject.name}` : 'No notes here',
    text: subject
      ? 'Notes linked to this subject will appear here.'
      : 'No notes match the current view.',
  });
}

/* ---------------------------------------------------------------------------
   View
   --------------------------------------------------------------------------- */

export default {
  title: 'Notes',

  render(ctx) {
    const requested = ctx?.query?.get?.('note') || null;
    const desktop = window.matchMedia(DESKTOP);
    const editingId = requested === NEW ? null : requested;
    const isEditing = Boolean(requested);

    // Consume the flag for this render only.
    const fromList = openedFromList;
    openedFromList = false;

    const listHost = el('div.notes-host', { id: 'notes-host' });
    const editorHost = el('div.notes-editor-host', { id: 'notes-editor-host' });
    let editor = null;

    /* ---- list painting ---- */
    function paintList(options = {}) {
      const active = document.activeElement;
      const restoreSearch =
        options.keepSearchFocus || active?.id === 'note-search'
          ? { start: active.selectionStart, end: active.selectionEnd }
          : null;

      clear(listHost);

      if (hasNotes()) {
        listHost.appendChild(el('div.note-toolbar', {}, [subjectFilters(paintList), controls(paintList)]));
      }

      const { pinned, rest, total } = groupNotes(state);

      if (!total) {
        listHost.appendChild(emptyFor());
      } else {
        if (pinned.length) listHost.appendChild(group('Pinned', pinned, listHost, paintList, editingId));
        if (rest.length) {
          listHost.appendChild(
            group(pinned.length ? 'All notes' : 'Notes', rest, listHost, paintList, editingId)
          );
        }
        listHost.appendChild(
          el('p.hint', { style: { marginTop: 'var(--sp-5)' } }, [
            `${total} note${total === 1 ? '' : 's'} shown · stored on this device.`,
          ])
        );
      }

      if (options.announce) {
        const scope = state.subjectId ? getSubject(state.subjectId)?.name || 'Subject' : 'All notes';
        announce(
          total ? `${scope}: ${total} note${total === 1 ? '' : 's'} shown.` : `${scope}: no notes match.`,
          options.announceDelay ?? 200
        );
      }

      if (restoreSearch) {
        const input = listHost.querySelector('#note-search');
        input?.focus({ preventScroll: true });
        try {
          input?.setSelectionRange(restoreSearch.start, restoreSearch.end);
        } catch {
          /* search inputs can refuse selection ranges — harmless */
        }
      }
    }

    /* ---- editor mounting ---- */
    function mountEditor() {
      editor?.destroy();
      clear(editorHost);

      if (!isEditing) {
        if (desktop.matches) {
          editorHost.appendChild(
            emptyState({
              iconName: 'note',
              title: 'No note open',
              text: 'Select a note from the list to read or edit it, or start a new one.',
              children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [newNoteButton()]),
            })
          );
        }
        editor = null;
        return;
      }

      editor = createNoteEditor({
        noteId: editingId,
        showBack: !desktop.matches,
        onClose: () => closeEditor(fromList),
        onPromoted: (id) => {
          replaceNoteInUrl(id);
          paintList();
        },
        onChanged: () => paintList(),
      });

      editorHost.appendChild(editor.node);
      // Focus happens in onMount: at render time the node is still detached,
      // and focusing a detached element silently does nothing.
    }

    paintList();
    mountEditor();

    const shell = el(
      `div.notes-shell${isEditing ? '.notes-shell--editing' : ''}`,
      {},
      [listHost, editorHost]
    );

    const head = pageHead({
      title: 'Notes',
      description: 'Your study notes, stored on this device.',
      actions: hasNotes() ? [newNoteButton()] : null,
    });

    const section = el('section', {}, [head, shell]);
    section.__state = { paintList, mountEditor, desktop, getEditor: () => editor, isEditing };
    return section;
  },

  onMount(node) {
    const api = node.__state;
    this._api = api;

    // The router focuses the page <h1> after attaching; for the editor the
    // caret belongs in the note, so claim focus back here.
    api.getEditor()?.focus();

    const repaint = () => api.paintList();
    this._offNotes = notes.subscribe(repaint);
    this._offSubjects = subjects.subscribe(repaint);

    // Switching between phone and desktop layouts changes where the editor lives.
    this._mqHandler = () => {
      api.paintList();
      api.mountEditor();
      api.getEditor()?.focus();
      node.querySelector('.notes-shell')?.classList.toggle('notes-shell--editing', api.isEditing);
    };
    this._mq = api.desktop;
    this._mq.addEventListener('change', this._mqHandler);
  },

  onUnmount(node) {
    // Leaving the view (including list ⇄ editor navigation) always flushes.
    node?.__state?.getEditor()?.destroy();
    this._offNotes?.();
    this._offSubjects?.();
    this._mq?.removeEventListener('change', this._mqHandler);
    this._offNotes = null;
    this._offSubjects = null;
    this._mq = null;
    this._api = null;
  },
};
