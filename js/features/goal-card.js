/**
 * Goal card — the list item used by the Goals page (M6) and, in compact form,
 * by the Subject detail dialog. One component so a goal looks identical
 * everywhere, following the task-row / note-card / exam-card precedent.
 *
 * The card is presentational: it renders state and calls back. Every mutation
 * lives in the view or the dialog, so a card can never quietly change data.
 *
 * Percentage rule (spec §C2, amended): every PRINTED percentage — the label
 * and `aria-valuenow` — comes from `percentDisplay()`. Only the bar geometry
 * uses the raw ratio, because a pixel width is not a claim about progress.
 */

import { el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { colorValue, getSubject } from '../data/subjects.js';
import {
  EXCEEDED_LABEL,
  deadlineLabel,
  formatAmount,
  hasReachedTarget,
  isExceeded,
  isOverdue,
  overshoot,
  percentDisplay,
  progressRatio,
  progressText,
  statusLabel,
} from '../data/goals.js';

/**
 * A second quick-add button that is worth having.
 *
 * "+1" is right for 20 chapters and useless for 5 000 pages, so the step
 * scales with the target. Returns 0 when a step button would just be noise
 * (small targets, where +1 already moves the bar visibly).
 */
export function quickStep(goal) {
  const target = Number(goal?.target) || 0;
  if (target >= 1000) return 100;
  if (target >= 200) return 25;
  if (target >= 50) return 10;
  if (target >= 20) return 5;
  return 0;
}

function statusChips(goal, today) {
  const chips = [];

  if (goal.status === 'completed') chips.push(el('span.chip.chip--ok', { text: 'Completed' }));
  if (goal.status === 'archived') chips.push(el('span.chip.goal-chip--archived', { text: 'Archived' }));

  if (isOverdue(goal, today)) {
    chips.push(el('span.chip.goal-chip--overdue', { text: 'Overdue' }));
  }

  if (isExceeded(goal)) {
    const extra = overshoot(goal);
    chips.push(
      el('span.chip.chip--accent', {
        text: extra ? `${EXCEEDED_LABEL} +${formatAmount(extra)}` : EXCEEDED_LABEL,
      })
    );
  }

  return chips;
}

/** Bar + figures. Exported so the detail dialog shows the identical widget. */
export function goalProgress(goal) {
  const percent = percentDisplay(goal);          // printed value (never lies)
  const width = Math.min(100, progressRatio(goal) * 100); // geometry only

  const bar = el('div.goal-bar', {
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': String(percent),
    'aria-valuetext': `${percent}% — ${progressText(goal)}`,
    'aria-label': `Progress for ${goal.title}`,
  });
  bar.appendChild(
    el(`span.goal-bar__fill${isExceeded(goal) ? '.goal-bar__fill--over' : ''}`, {
      style: {
        width: `${width}%`,
        // 1 of 100 000 is 0.001% — which paints as nothing. The label already
        // says 1%; the bar must not contradict it with an empty track.
        ...(width > 0 && width < 2 ? { minWidth: '3px' } : {}),
      },
      'aria-hidden': 'true',
    })
  );

  return el('div.goal-card__progress', {}, [
    bar,
    el('p.goal-card__figures', {}, [
      el('span.goal-card__percent', { text: `${percent}%` }),
      el('span.goal-card__amount', { text: progressText(goal) }),
    ]),
  ]);
}

/**
 * @param {object} goal
 * @param {object} [options]
 * @param {Function} [options.onOpen]        open the detail dialog
 * @param {Function} [options.onEdit]
 * @param {Function} [options.onDelete]
 * @param {Function} [options.onQuickAdd]    (goal, amount) — no form, no dialog
 * @param {Function} [options.onSetValue]
 * @param {Function} [options.onComplete]    the "Mark complete" OFFER
 * @param {boolean}  [options.compact]       subject-detail variant
 * @param {string}   [options.today]
 */
export function goalCard(goal, options = {}) {
  const {
    onOpen = null,
    onEdit = null,
    onDelete = null,
    onQuickAdd = null,
    onSetValue = null,
    onComplete = null,
    compact = false,
    today,
  } = options;

  const subject = goal.subjectId ? getSubject(goal.subjectId) : null;
  const accent = subject ? colorValue(subject.color) : 'var(--border-strong)';
  const overdue = isOverdue(goal, today);
  const reached = hasReachedTarget(goal);
  const active = goal.status === 'active';

  const titleNode = onOpen
    ? el('button.goal-card__title', {
        type: 'button',
        text: goal.title,
        'aria-label': `${goal.title} — open goal details`,
        'data-focus': `${goal.id}:title`,
        on: { click: () => onOpen(goal) },
      })
    : el('h3.goal-card__title', { text: goal.title });

  const actions = [];

  if (onEdit) {
    const editBtn = el('button.icon-btn', {
      type: 'button',
      'aria-label': `Edit ${goal.title}`,
      title: 'Edit',
      'data-focus': `${goal.id}:edit`,
      on: { click: () => onEdit(goal) },
    });
    editBtn.appendChild(icon('edit'));
    actions.push(editBtn);
  }

  if (onDelete) {
    const deleteBtn = el('button.icon-btn', {
      type: 'button',
      'aria-label': `Delete ${goal.title}`,
      title: 'Delete',
      'data-focus': `${goal.id}:delete`,
      on: { click: () => onDelete(goal) },
    });
    deleteBtn.appendChild(icon('trash'));
    actions.push(deleteBtn);
  }

  const meta = [...statusChips(goal, today)];

  if (subject) {
    meta.push(
      el('span.goal-card__subject', {}, [
        el('span.subject-dot', { style: { '--subject-color': accent }, 'aria-hidden': 'true' }),
        el('span.u-truncate', { text: subject.code || subject.name }),
      ])
    );
  } else if (!compact) {
    meta.push(el('span.t-muted', { text: 'No subject' }));
  }

  if (goal.deadline) {
    meta.push(
      el('span.goal-card__deadline', {}, [
        icon('clock', { size: 14 }),
        el('span', { text: deadlineLabel(goal, today) }),
      ])
    );
  }

  /* The offer, not the act (spec §D6): reaching the target never completes a
     goal. The card asks; the student decides. */
  const offer =
    active && reached && onComplete
      ? el('div.goal-offer', {}, [
          el('p.goal-offer__text', {
            text: isExceeded(goal) ? 'Target passed.' : 'Target reached.',
          }),
          (() => {
            const btn = el('button.btn.btn--primary.btn--sm', {
              type: 'button',
              'aria-label': `Mark ${goal.title} complete`,
              'data-focus': `${goal.id}:complete`,
              on: { click: () => onComplete(goal) },
            });
            btn.append(icon('check', { class: 'btn__icon' }), 'Mark complete');
            return btn;
          })(),
        ])
      : null;

  /* Quick progress — one tap, no form, active goals only. */
  let quick = null;
  if (active && !compact && (onQuickAdd || onSetValue)) {
    const buttons = [];
    const step = quickStep(goal);

    if (onQuickAdd) {
      buttons.push(
        el('button.btn.btn--secondary.btn--sm.goal-quick__btn', {
          type: 'button',
          text: '+1',
          'aria-label': `Add 1 to ${goal.title}`,
          'data-focus': `${goal.id}:+1`,
          'data-step': '1',
          on: { click: () => onQuickAdd(goal, 1) },
        })
      );
      if (step > 1) {
        buttons.push(
          el('button.btn.btn--secondary.btn--sm.goal-quick__btn', {
            type: 'button',
            text: `+${step}`,
            'aria-label': `Add ${step} to ${goal.title}`,
            'data-focus': `${goal.id}:+${step}`,
            'data-step': String(step),
            on: { click: () => onQuickAdd(goal, step) },
          })
        );
      }
    }

    if (onSetValue) {
      buttons.push(
        el('button.btn.btn--ghost.btn--sm.goal-quick__set', {
          type: 'button',
          text: 'Set value',
          'aria-label': `Set progress for ${goal.title}`,
          'data-focus': `${goal.id}:set`,
          on: { click: () => onSetValue(goal) },
        })
      );
    }

    quick = el('div.goal-quick', { role: 'group', 'aria-label': `Update ${goal.title}` }, buttons);
  }

  const classes = [
    'article.goal-card',
    goal.status === 'completed' ? '.goal-card--completed' : '',
    goal.status === 'archived' ? '.goal-card--archived' : '',
    overdue ? '.goal-card--overdue' : '',
    compact ? '.goal-card--compact' : '',
  ].join('');

  return el(
    classes,
    {
      style: { '--subject-color': accent },
      'data-goal': goal.id,
      'data-status': goal.status,
    },
    [
      el('div.goal-card__head', {}, [
        titleNode,
        actions.length ? el('div.goal-card__actions', {}, actions) : null,
      ]),
      meta.length ? el('p.goal-card__meta', {}, meta) : null,
      goalProgress(goal),
      goal.description && !compact
        ? el('p.goal-card__desc', { text: goal.description })
        : null,
      offer,
      quick,
    ]
  );
}

/** Screen-reader/status wording shared by the view and the detail dialog. */
export const goalStateSummary = (goal, today) =>
  [
    statusLabel(goal.status),
    `${percentDisplay(goal)}%`,
    isExceeded(goal) ? EXCEEDED_LABEL : null,
    isOverdue(goal, today) ? 'Overdue' : null,
  ]
    .filter(Boolean)
    .join(' · ');
