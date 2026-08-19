/**
 * Exams — Phase 5, M2.
 *
 * Grouped Upcoming / Past list with status filters, subject filter, sorting,
 * full CRUD and cancel/restore. Reads the M1 data layer; adds no new storage.
 */

import { clear, el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { getSubject, listSubjects, subjects } from '../data/subjects.js';
import {
  DEFAULT_FILTER,
  DEFAULT_SORT,
  FILTERS,
  SORTS,
  countExams,
  exams,
  groupExams,
  hasExams,
  listExams,
  matchesFilter,
  setCancelled,
  subjectIdsWithExams,
} from '../data/exams.js';
import { examCard } from '../features/exam-card.js';
import { openDeleteExamDialog, openExamDialog } from '../features/exam-dialog.js';
import { openExamDetail } from '../features/exam-detail.js';
import { toast } from '../ui/toast.js';
import { emptyState, pageHead } from './_shared.js';

/** View state kept while the app is open (Phase 3/4 precedent). */
let state = { filter: DEFAULT_FILTER, subjectId: '', sort: DEFAULT_SORT };

let announceTimer = null;
function announce(message, delay = 200) {
  const region = document.querySelector('#route-announcer');
  if (!region) return;
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => {
    region.textContent = message;
  }, delay);
}

function addButton({ small = false } = {}) {
  const btn = el(`button.btn.btn--primary${small ? '.btn--sm' : ''}`, {
    type: 'button',
    on: { click: () => openExamDialog({}) },
  });
  btn.append(icon('plus', { class: 'btn__icon' }), 'Add exam');
  return btn;
}

function statusFilters(onChange) {
  const counts = {};
  for (const { id } of FILTERS) {
    counts[id] = exams.all().filter((exam) => matchesFilter(exam, id)).length;
  }

  return el(
    'div.exam-filters',
    { role: 'group', 'aria-label': 'Filter exams' },
    FILTERS.map((filter) =>
      el(
        'button.exam-filter',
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
          el('span.exam-filter__count', { text: String(counts[filter.id]), 'aria-hidden': 'true' }),
          el('span.sr-only', { text: ` ${counts[filter.id]} exams` }),
        ]
      )
    )
  );
}

function controls(onChange) {
  const withExams = new Set(subjectIdsWithExams());
  const available = listSubjects().filter((subject) => withExams.has(subject.id));

  const subjectSelect = el(
    'select.select',
    {
      id: 'exam-subject',
      'aria-label': 'Filter by subject',
      on: {
        change: (event) => {
          state = { ...state, subjectId: event.target.value };
          onChange({ announce: true });
        },
      },
    },
    [
      el('option', { value: '', text: 'All subjects' }),
      ...available.map((subject) =>
        el('option', { value: subject.id, text: subject.code || subject.name })
      ),
    ]
  );
  subjectSelect.value = available.some((s) => s.id === state.subjectId) ? state.subjectId : '';
  if (subjectSelect.value !== state.subjectId) state = { ...state, subjectId: subjectSelect.value };

  const sortSelect = el(
    'select.select',
    {
      id: 'exam-sort',
      'aria-label': 'Sort exams',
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

  return el('div.exam-controls', {}, [
    available.length ? subjectSelect : null,
    el('span.exam-controls__label', { text: 'Sort', 'aria-hidden': 'true' }),
    sortSelect,
  ]);
}

function focusAfterRemoval(host) {
  const target =
    host.querySelector('.exam-card__title') ||
    document.querySelector('#main .page-head .btn--primary') ||
    host.querySelector('.exam-filter');
  target?.focus?.({ preventScroll: true });
}

function cardFor(exam, host, repaint) {
  return examCard(exam, {
    onOpen: (target) => openExamDetail(target),
    onEdit: (target) => openExamDialog({ exam: target }),
    onToggleCancel: (target) => {
      const result = setCancelled(target.id);
      if (!result.ok) {
        toast('That exam no longer exists.', { variant: 'error' });
        return;
      }
      if (result.persisted === false) {
        toast('Changed here, but it could not be saved to storage.', { variant: 'error' });
      }
      announce(`${result.exam.title} ${result.exam.cancelled ? 'cancelled' : 'restored'}.`, 0);
      repaint();
    },
    onDelete: async (target) => {
      const removed = await openDeleteExamDialog(target);
      if (removed) focusAfterRemoval(host);
    },
  });
}

function group(label, items, host, repaint) {
  return el('section.exam-group', {}, [
    el('div.exam-group__head', {}, [
      el('h2.t-eyebrow', { text: label }),
      el('span.exam-group__count', { text: String(items.length) }),
    ]),
    el(
      'div.exam-list',
      {},
      items.map((exam) => cardFor(exam, host, repaint))
    ),
  ]);
}

function emptyFor() {
  if (!hasExams()) {
    return emptyState({
      iconName: 'exam',
      title: 'No exams yet',
      text: 'Add an exam to see a live countdown here and on your dashboard.',
      children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [addButton()]),
    });
  }

  if (state.subjectId) {
    const subject = getSubject(state.subjectId);
    return emptyState({
      iconName: 'exam',
      title: subject ? `No exams for ${subject.name}` : 'No exams here',
      text: 'Try another subject, or switch back to All subjects.',
    });
  }

  if (state.filter === 'upcoming') {
    return emptyState({
      iconName: 'exam',
      title: 'No upcoming exams',
      text: 'Every exam you have recorded is in the past. Add the next one when you know the date.',
      children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [addButton()]),
    });
  }

  if (state.filter === 'past') {
    return emptyState({
      iconName: 'exam',
      title: 'No past exams',
      text: 'Exams move here automatically once their date has gone.',
    });
  }

  return emptyState({
    iconName: 'exam',
    title: 'No exams here',
    text: 'No exams match the current view.',
  });
}

export default {
  title: 'Exams',

  render() {
    const host = el('div.exams-host', { id: 'exams-host' });

    function paint(options = {}) {
      clear(host);

      if (hasExams()) {
        host.appendChild(el('div.exam-toolbar', {}, [statusFilters(paint), controls(paint)]));
      }

      const visible = listExams(state);
      const { upcoming, past } = groupExams({ subjectId: state.subjectId, sort: state.sort });
      const showUpcoming = state.filter !== 'past';
      const showPast = state.filter !== 'upcoming';

      if (!visible.length) {
        host.appendChild(emptyFor());
      } else {
        if (showUpcoming && upcoming.length) {
          host.appendChild(group('Upcoming', upcoming, host, paint));
        }
        if (showPast && past.length) {
          host.appendChild(group('Past', past, host, paint));
        }
        host.appendChild(
          el('p.hint', { style: { marginTop: 'var(--sp-5)' } }, [
            `${visible.length} exam${visible.length === 1 ? '' : 's'} shown · stored on this device.`,
          ])
        );
      }

      if (options.announce) {
        const scope = FILTERS.find((f) => f.id === state.filter)?.label || 'All';
        announce(
          visible.length
            ? `${scope}: ${visible.length} exam${visible.length === 1 ? '' : 's'} shown.`
            : `${scope}: no exams match.`,
          options.announceDelay ?? 200
        );
      }
    }

    paint();
    host.__paint = paint;

    return el('section', {}, [
      pageHead({
        title: 'Exams',
        description: 'Your exam dates and countdowns, stored on this device.',
        actions: countExams() ? [addButton()] : null,
      }),
      host,
    ]);
  },

  onMount(node) {
    const host = node.querySelector('#exams-host');
    const repaint = () => host.__paint?.();
    this._offExams = exams.subscribe(repaint);
    // Renaming a subject changes the chip shown on its exams.
    this._offSubjects = subjects.subscribe(repaint);
  },

  onUnmount() {
    this._offExams?.();
    this._offSubjects?.();
    this._offExams = null;
    this._offSubjects = null;
  },
};
