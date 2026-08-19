/**
 * Goals — Phase 5, M6.
 *
 * A list of goals with real numbers on them: status filters, subject filter,
 * sorting, progress bars, one-tap progress, and the whole
 * active/completed/archived state machine. Reads the M5 data layer; adds no
 * new storage and no new arithmetic.
 *
 * Two rules from the specification are visible in every handler below:
 *   1. Every printed percentage comes from percentDisplay().
 *   2. Reaching the target OFFERS "Mark complete" — it never completes.
 */

import { clear, el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { getSubject, listSubjects, subjects } from '../data/subjects.js';
import {
  DEFAULT_FILTER,
  DEFAULT_SORT,
  FILTERS,
  SORTS,
  completeGoal,
  countGoals,
  getGoal,
  goals,
  groupGoals,
  hasGoals,
  hasReachedTarget,
  listGoals,
  matchesFilter,
  percentDisplay,
  setProgress,
  subjectIdsWithGoals,
} from '../data/goals.js';
import { goalCard } from '../features/goal-card.js';
import {
  REACHED_MESSAGE,
  openDeleteGoalDialog,
  openGoalDetail,
  openGoalDialog,
  openSetProgressDialog,
} from '../features/goal-dialog.js';
import { toast } from '../ui/toast.js';
import { emptyState, pageHead } from './_shared.js';

/** View state kept while the app is open (Phase 3/4/5 precedent). */
let state = { filter: DEFAULT_FILTER, subjectId: '', sort: DEFAULT_SORT };

/**
 * User-facing sort wording lives with the UI; the data layer owns the
 * ordering. "Recently added" is the `created` comparator.
 */
const SORT_LABELS = {
  deadline: 'Deadline',
  progress: 'Progress',
  title: 'Title',
  created: 'Recently added',
};

const GROUP_LABELS = { active: 'Active', completed: 'Completed', archived: 'Archived' };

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
    on: { click: () => openGoalDialog({}) },
  });
  btn.append(icon('plus', { class: 'btn__icon' }), 'Add goal');
  return btn;
}

function statusFilters(onChange) {
  const counts = {};
  for (const { id } of FILTERS) {
    counts[id] = goals.all().filter((goal) => matchesFilter(goal, id)).length;
  }

  return el(
    'div.goal-filters',
    { role: 'group', 'aria-label': 'Filter goals' },
    FILTERS.map((filter) =>
      el(
        'button.goal-filter',
        {
          type: 'button',
          'aria-pressed': String(state.filter === filter.id),
          'data-filter': filter.id,
          'data-focus': `filter:${filter.id}`,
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
          el('span.goal-filter__count', { text: String(counts[filter.id]), 'aria-hidden': 'true' }),
          el('span.sr-only', { text: ` ${counts[filter.id]} goals` }),
        ]
      )
    )
  );
}

function controls(onChange) {
  const withGoals = new Set(subjectIdsWithGoals());
  const available = listSubjects().filter((subject) => withGoals.has(subject.id));

  const subjectSelect = el(
    'select.select',
    {
      id: 'goal-subject',
      'aria-label': 'Filter by subject',
      'data-focus': 'control:subject',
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
      id: 'goal-sort',
      'aria-label': 'Sort goals',
      'data-focus': 'control:sort',
      on: {
        change: (event) => {
          state = { ...state, sort: event.target.value };
          onChange({ announce: true });
        },
      },
    },
    SORTS.map((sort) => el('option', { value: sort.id, text: SORT_LABELS[sort.id] || sort.label }))
  );
  sortSelect.value = state.sort;

  return el('div.goal-controls', {}, [
    available.length ? subjectSelect : null,
    el('span.goal-controls__label', { text: 'Sort', 'aria-hidden': 'true' }),
    sortSelect,
  ]);
}

function emptyFor() {
  if (!hasGoals()) {
    return emptyState({
      iconName: 'target',
      title: 'No goals yet',
      text: 'Set a goal with a number you can actually count — pages read, problems solved, hours revised.',
      children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [addButton()]),
    });
  }

  if (state.subjectId) {
    const subject = getSubject(state.subjectId);
    return emptyState({
      iconName: 'target',
      title: subject ? `No goals for ${subject.name}` : 'No goals here',
      text: 'Try another subject, or switch back to All subjects.',
    });
  }

  if (state.filter === 'active') {
    return emptyState({
      iconName: 'target',
      title: 'No active goals',
      text: 'Everything you are tracking is completed or archived. Add the next one when you are ready.',
      children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [addButton()]),
    });
  }

  if (state.filter === 'completed') {
    return emptyState({
      iconName: 'target',
      title: 'No completed goals yet',
      text: 'Goals move here when you mark them complete — reaching the target never does it for you.',
    });
  }

  if (state.filter === 'archived') {
    return emptyState({
      iconName: 'inbox',
      title: 'Nothing archived',
      text: 'Archive a goal to keep its record without seeing it every day. You can restore it later.',
    });
  }

  return emptyState({
    iconName: 'target',
    title: 'No goals here',
    text: 'No goals match the current view.',
  });
}

export default {
  title: 'Goals',

  render() {
    const host = el('div.goals-host', { id: 'goals-host' });

    /** Keep the keyboard where it was across the repaint a mutation triggers. */
    function withFocus(action) {
      const key = document.activeElement?.getAttribute?.('data-focus') || null;
      action();
      if (!key) return;
      host.querySelector(`[data-focus="${key}"]`)?.focus?.({ preventScroll: true });
    }

    function focusAfterRemoval() {
      const target =
        host.querySelector('.goal-card__title') ||
        document.querySelector('#main .page-head .btn--primary') ||
        host.querySelector('.goal-filter');
      target?.focus?.({ preventScroll: true });
    }

    /** One tap, no form: +1 / +step. */
    function quickAdd(goal, amount) {
      const fresh = getGoal(goal.id);
      if (!fresh) {
        toast('That goal no longer exists.', { variant: 'error' });
        return;
      }
      const result = setProgress(fresh.id, fresh.current + amount);
      if (!result.ok) {
        toast(result.errors.current || 'That progress could not be recorded.', { variant: 'error' });
        return;
      }
      if (result.persisted === false) {
        toast('Changed here, but it could not be saved to storage.', { variant: 'error' });
      }
      if (result.justReached) toast(REACHED_MESSAGE, { duration: 4200 });
      announce(`${result.goal.title}: ${percentDisplay(result.goal)}%.`, 0);
    }

    function markComplete(goal) {
      const result = completeGoal(goal.id);
      if (!result.ok) {
        toast(result.errors.status || 'That goal no longer exists.', { variant: 'error' });
        return;
      }
      if (result.persisted === false) {
        toast('Completed here, but it could not be saved to storage.', { variant: 'error' });
      } else {
        toast('Goal completed.', { variant: 'ok' });
      }
      announce(`${result.goal.title} completed.`, 0);
    }

    function cardFor(goal) {
      return goalCard(goal, {
        onOpen: (target) => openGoalDetail(target),
        onEdit: (target) => openGoalDialog({ goal: target }),
        onDelete: async (target) => {
          const removed = await openDeleteGoalDialog(target);
          if (removed) focusAfterRemoval();
        },
        onQuickAdd: (target, amount) => withFocus(() => quickAdd(target, amount)),
        onSetValue: (target) => openSetProgressDialog(target),
        onComplete: (target) => withFocus(() => markComplete(target)),
      });
    }

    function group(label, items) {
      return el('section.goal-group', {}, [
        el('div.goal-group__head', {}, [
          el('h2.t-eyebrow', { text: label }),
          el('span.goal-group__count', { text: String(items.length) }),
        ]),
        el(
          'div.goal-list',
          {},
          items.map((goal) => cardFor(goal))
        ),
      ]);
    }

    function paint(options = {}) {
      clear(host);

      if (hasGoals()) {
        host.appendChild(el('div.goal-toolbar', {}, [statusFilters(paint), controls(paint)]));
      }

      const visible = listGoals(state);

      if (!visible.length) {
        host.appendChild(emptyFor());
      } else if (state.filter === 'all') {
        // "All" keeps the three states apart: live work must never be buried
        // under finished work.
        const grouped = groupGoals({ subjectId: state.subjectId, sort: state.sort });
        for (const key of ['active', 'completed', 'archived']) {
          if (grouped[key].length) host.appendChild(group(GROUP_LABELS[key], grouped[key]));
        }
      } else {
        host.appendChild(
          el(
            'div.goal-list',
            {},
            visible.map((goal) => cardFor(goal))
          )
        );
      }

      if (visible.length) {
        const reached = visible.filter(
          (goal) => goal.status === 'active' && hasReachedTarget(goal)
        ).length;
        host.appendChild(
          el('p.hint', { style: { marginTop: 'var(--sp-5)' } }, [
            `${visible.length} goal${visible.length === 1 ? '' : 's'} shown` +
              (reached ? ` · ${reached} waiting to be marked complete` : '') +
              ' · stored on this device.',
          ])
        );
      }

      if (options.announce) {
        const scope = FILTERS.find((f) => f.id === state.filter)?.label || 'All';
        announce(
          visible.length
            ? `${scope}: ${visible.length} goal${visible.length === 1 ? '' : 's'} shown.`
            : `${scope}: no goals match.`,
          options.announceDelay ?? 200
        );
      }
    }

    paint();
    host.__paint = paint;

    return el('section', {}, [
      pageHead({
        title: 'Goals',
        description: 'Targets with a number on them, tracked on this device.',
        actions: countGoals() ? [addButton()] : null,
      }),
      host,
    ]);
  },

  onMount(node) {
    const host = node.querySelector('#goals-host');
    const repaint = () => host.__paint?.();
    this._offGoals = goals.subscribe(repaint);
    // Renaming a subject changes the chip shown on its goals.
    this._offSubjects = subjects.subscribe(repaint);
  },

  onUnmount() {
    this._offGoals?.();
    this._offSubjects?.();
    this._offGoals = null;
    this._offSubjects = null;
  },
};
