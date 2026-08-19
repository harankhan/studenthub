/**
 * Tasks — Phase 3 (functional).
 *
 * Grouped, filterable list of homework and assignments with full CRUD.
 * Reads from data/tasks.js and re-paints whenever tasks OR subjects change
 * (a renamed subject must update the chips shown on its tasks).
 */

import { clear, el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { subjects } from '../data/subjects.js';
import {
  BUCKET_LABELS,
  BUCKET_ORDER,
  bucketOf,
  countsByFilter,
  DEFAULT_FILTER,
  FILTERS,
  hasTasks,
  listTasks,
  SORTS,
  tasks,
} from '../data/tasks.js';
import { openTaskDialog, openDeleteTaskDialog } from '../features/task-dialog.js';
import { openTaskDetail } from '../features/task-detail.js';
import { taskRow } from '../features/task-row.js';
import { emptyState, pageHead } from './_shared.js';

/** View state kept while the app is open (not persisted — spec §3.1). */
let state = { filter: DEFAULT_FILTER, sort: 'due', search: '' };

/**
 * Announce list changes politely through the shell's existing live region,
 * so filter/search results are not silent for screen-reader users.
 * Debounced because search fires on every keystroke.
 */
let announceTimer = null;
function announce(message, delay = 200) {
  const region = document.querySelector('#route-announcer');
  if (!region) return;
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => {
    region.textContent = message;
  }, delay);
}

function focusPrimaryAction() {
  document.querySelector('#main .page-head .btn--primary')?.focus({ preventScroll: true });
}

function addButton({ block = false, label = 'Add task' } = {}) {
  const btn = el(`button.btn.btn--primary${block ? '.btn--block' : ''}`, {
    type: 'button',
    on: { click: () => openTaskDialog({}) },
  });
  btn.append(icon('plus', { class: 'btn__icon' }), label);
  return btn;
}

function toolbar(onChange) {
  const counts = countsByFilter();

  const filters = el(
    'div.task-filters',
    { role: 'group', 'aria-label': 'Filter tasks' },
    FILTERS.map((filter) =>
      el(
        'button.task-filter',
        {
          type: 'button',
          'aria-pressed': String(state.filter === filter.id),
          'data-filter': filter.id,
          on: {
            click: () => {
              if (state.filter === filter.id) return;
              state = { ...state, filter: filter.id };
              onChange({ announce: true });
            },
          },
        },
        [
          filter.label,
          el('span.task-filter__count', {
            text: String(counts[filter.id] ?? 0),
            'aria-hidden': 'true',
          }),
          el('span.sr-only', { text: ` ${counts[filter.id] ?? 0} tasks` }),
        ]
      )
    )
  );

  const searchInput = el('input.input', {
    id: 'task-search',
    type: 'search',
    value: state.search,
    placeholder: 'Search…',
    'aria-label': 'Search tasks',
    autocomplete: 'off',
    on: {
      input: (event) => {
        state = { ...state, search: event.target.value };
        onChange({ keepSearchFocus: true, announce: true, announceDelay: 700 });
      },
    },
  });

  const search = el('div.task-search', {}, [icon('search'), searchInput]);

  const sortSelect = el(
    'select.select',
    {
      id: 'task-sort',
      'aria-label': 'Sort tasks',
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

  return el('div.task-toolbar', {}, [
    filters,
    el('div.task-controls', {}, [
      search,
      el('span.task-controls__label', { text: 'Sort', 'aria-hidden': 'true' }),
      sortSelect,
    ]),
  ]);
}

function rowFor(task, repaint) {
  return taskRow(task, {
    onOpen: (t) => openTaskDetail(t),
    onEdit: (t) => openTaskDialog({ task: t }),
    onDelete: async (t) => {
      const removed = await openDeleteTaskDialog(t);
      if (removed) focusPrimaryAction();
    },
    onToggle: repaint,
  });
}

function groupedList(items, repaint) {
  if (state.filter === 'done' || state.sort !== 'due') {
    return el(
      'div.task-list',
      {},
      items.map((task) => rowFor(task, repaint))
    );
  }

  const groups = new Map();
  for (const task of items) {
    const bucket = bucketOf(task);
    if (!groups.has(bucket)) groups.set(bucket, []);
    groups.get(bucket).push(task);
  }

  return el(
    'div',
    {},
    BUCKET_ORDER.filter((bucket) => groups.has(bucket)).map((bucket) => {
      const list = groups.get(bucket);
      return el('section.task-group', {}, [
        el('div.task-group__head', {}, [
          el('h2.t-eyebrow', { text: BUCKET_LABELS[bucket] }),
          el('span.task-group__count', { text: String(list.length) }),
        ]),
        el(
          'div.task-list',
          {},
          list.map((task) => rowFor(task, repaint))
        ),
      ]);
    })
  );
}

function emptyFor(repaint) {
  if (!hasTasks()) {
    return emptyState({
      iconName: 'check',
      title: 'No tasks yet',
      text: 'Add your homework and assignments here. Only the task itself is required — a due date and subject are optional.',
      children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [addButton()]),
    });
  }

  if (state.search.trim()) {
    return emptyState({
      iconName: 'search',
      title: 'No tasks match your search',
      text: `Nothing matches “${state.search.trim()}” in this filter. Try a different word, or switch to All.`,
    });
  }

  const copy = {
    today: ['inbox', 'Nothing due today', 'No tasks are due today. Check Upcoming for what is next.'],
    overdue: ['check', 'Nothing overdue', 'You are on top of everything that had a due date.'],
    upcoming: ['calendar', 'Nothing upcoming', 'No tasks have a future due date yet.'],
    done: ['check', 'Nothing completed yet', 'Completed tasks are collected here.'],
    all: ['check', 'All clear', 'Every task is completed. Completed tasks live in the Completed filter.'],
  }[state.filter] || ['check', 'Nothing here', 'No tasks in this filter.'];

  return emptyState({ iconName: copy[0], title: copy[1], text: copy[2] });
}

export default {
  title: 'Tasks',

  render() {
    const host = el('div.tasks-host', { id: 'tasks-host' });

    function paint(options = {}) {
      const active = document.activeElement;
      const restoreSearch =
        options.keepSearchFocus || active?.id === 'task-search'
          ? { start: active.selectionStart, end: active.selectionEnd }
          : null;

      clear(host);
      host.appendChild(toolbar(paint));

      const items = listTasks(state);
      host.appendChild(items.length ? groupedList(items, paint) : emptyFor(paint));

      if (items.length) {
        host.appendChild(
          el('p.hint', { style: { marginTop: 'var(--sp-5)' } }, [
            `${items.length} task${items.length === 1 ? '' : 's'} shown · stored on this device.`,
          ])
        );
      }

      if (options.announce) {
        const filterLabel = FILTERS.find((f) => f.id === state.filter)?.label || 'All';
        const noun = items.length === 1 ? 'task' : 'tasks';
        announce(
          items.length
            ? `${filterLabel}: ${items.length} ${noun} shown.`
            : `${filterLabel}: no tasks match.`,
          options.announceDelay ?? 200
        );
      }

      if (restoreSearch) {
        const input = host.querySelector('#task-search');
        input?.focus({ preventScroll: true });
        try {
          input?.setSelectionRange(restoreSearch.start, restoreSearch.end);
        } catch {
          /* search inputs can refuse selection ranges — harmless */
        }
      }
    }

    paint();
    host.__paint = paint;

    return el('section', {}, [
      pageHead({
        title: 'Tasks',
        description: 'Homework and assignments, stored on this device.',
        actions: [addButton()],
      }),
      host,
    ]);
  },

  onMount(node) {
    const host = node.querySelector('#tasks-host');
    const repaint = () => host.__paint?.();
    // Subjects matter too: renaming one changes the chip shown on its tasks.
    this._offTasks = tasks.subscribe(repaint);
    this._offSubjects = subjects.subscribe(repaint);
  },

  onUnmount() {
    this._offTasks?.();
    this._offSubjects?.();
    this._offTasks = null;
    this._offSubjects = null;
  },
};
