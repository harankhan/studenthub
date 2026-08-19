/**
 * Goal dialogs (Phase 5, M6):
 *   - create / edit          openGoalDialog()
 *   - detail                 openGoalDetail()
 *   - set progress value     openSetProgressDialog()
 *   - delete confirmation    openDeleteGoalDialog()
 *
 * Built from ui/form.js + ui/modal.js so focus trapping, Escape, backdrop
 * dismissal and focus restore behave exactly like every other dialog.
 *
 * Only DELETE asks for confirmation. Complete, reopen, archive and restore are
 * all reversible, so an extra "are you sure?" would be theatre.
 */

import { el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { createField, createForm, fieldRow } from '../ui/form.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { colorValue, getSubject, listSubjects } from '../data/subjects.js';
import {
  EXCEEDED_LABEL,
  LIMITS,
  TARGET_MAX,
  archiveGoal,
  completeGoal,
  createGoal,
  deadlineLabel,
  deleteGoal,
  formatAmount,
  getGoal,
  hasReachedTarget,
  isExceeded,
  isOverdue,
  progressText,
  reopenGoal,
  restoreGoal,
  setProgress,
  statusLabel,
  updateGoal,
} from '../data/goals.js';
import { goalProgress } from './goal-card.js';

/** One wording for "you hit the target, it is your call" — used everywhere. */
export const REACHED_MESSAGE = 'Target reached — mark it complete when you are ready.';

const subjectOptions = () => [
  { value: '', label: 'No subject' },
  ...listSubjects().map((subject) => ({
    value: subject.id,
    label: subject.code ? `${subject.name} (${subject.code})` : subject.name,
  })),
];

/** Report a write that did not reach storage, without losing the change. */
function reportWrite(result, okMessage) {
  if (result.persisted === false) {
    toast('Changed here, but it could not be saved to storage.', { variant: 'error' });
    return;
  }
  if (okMessage) toast(okMessage, { variant: 'ok' });
}

/**
 * Create / edit.
 * @param {{goal?: object|null, defaults?: object}} [options]
 * @returns {Promise<object|null>} the saved goal, or null
 */
export function openGoalDialog({ goal = null, defaults = {} } = {}) {
  const editing = Boolean(goal);

  const titleField = createField({
    name: 'title',
    label: 'Goal',
    required: true,
    value: goal?.title || defaults.title || '',
    placeholder: 'e.g. Read the textbook',
    maxlength: LIMITS.title,
    autofocus: true,
  });

  const subjectField = createField({
    name: 'subjectId',
    type: 'select',
    label: 'Subject',
    value: goal?.subjectId || defaults.subjectId || '',
    options: subjectOptions(),
    hint: 'Optional — links this goal to a subject.',
  });

  // Plain text + numeric keypad: <input type="number"> spinners are hostile on
  // a phone and reject perfectly good typed values mid-entry.
  const targetField = createField({
    name: 'target',
    label: 'Target',
    required: true,
    value: goal ? formatAmount(goal.target) : defaults.target || '',
    placeholder: 'e.g. 20',
    inputmode: 'decimal',
    hint: `Above 0, up to ${TARGET_MAX}.`,
  });

  const currentField = createField({
    name: 'current',
    label: 'Progress so far',
    value: goal ? formatAmount(goal.current) : defaults.current || '',
    placeholder: '0',
    inputmode: 'decimal',
  });

  const unitField = createField({
    name: 'unit',
    label: 'Unit',
    value: goal?.unit || defaults.unit || '',
    placeholder: 'e.g. pages',
    maxlength: LIMITS.unit,
  });

  const deadlineField = createField({
    name: 'deadline',
    type: 'date',
    label: 'Deadline',
    value: goal?.deadline || defaults.deadline || '',
    hint: 'Optional. A past date is allowed and shows as Overdue.',
  });

  const descriptionField = createField({
    name: 'description',
    type: 'textarea',
    label: 'Description',
    value: goal?.description || '',
    placeholder: 'Optional — what does "done" actually look like?',
    maxlength: LIMITS.description,
  });

  const form = createForm([
    titleField,
    subjectField,
    fieldRow([targetField, currentField]),
    fieldRow([unitField, deadlineField]),
    descriptionField,
  ]);

  let saved = null;
  let pendingDelete = false;

  function submit() {
    const input = form.values();
    const result = editing ? updateGoal(goal.id, input) : createGoal(input);

    if (!result.ok) {
      form.setErrors(result.errors);
      return false; // keep the dialog open
    }

    saved = result.goal;
    if (result.persisted === false) {
      toast('Saved here, but storage is full — the change was not written to disk.', {
        variant: 'error',
      });
    } else {
      toast(editing ? 'Goal updated.' : 'Goal added.', { variant: 'ok' });
    }

    // Editing can push progress past the target; say so, never act on it.
    if (saved.status === 'active' && hasReachedTarget(saved)) {
      toast(REACHED_MESSAGE, { duration: 4200 });
    }
    return true;
  }

  const modal = createModal({
    title: editing ? 'Edit goal' : 'Add goal',
    description: editing
      ? 'Update the target, the progress or the deadline.'
      : 'A title and a target are required — everything else is optional.',
    body: form.node,
    actions: [
      editing
        ? {
            label: 'Delete',
            variant: 'danger',
            value: 'delete',
            onClick: () => {
              pendingDelete = true;
            },
          }
        : null,
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: editing ? 'Save changes' : 'Save goal',
        variant: 'primary',
        value: 'save',
        onClick: submit,
      },
    ].filter(Boolean),
  });

  form.node.addEventListener('submit', () => {
    if (submit() !== false) modal.close('save');
  });

  return modal.open().then(async () => {
    if (pendingDelete) {
      await openDeleteGoalDialog(goal);
      return null;
    }
    return saved;
  });
}

/**
 * Type an exact value — the third way to record progress, next to +1 and +step.
 * @returns {Promise<object|null>} the updated goal, or null
 */
export function openSetProgressDialog(goal) {
  const current = getGoal(goal.id) || goal;

  const valueField = createField({
    name: 'current',
    label: 'Progress so far',
    value: formatAmount(current.current),
    inputmode: 'decimal',
    autofocus: true,
    hint: current.unit
      ? `Target is ${formatAmount(current.target)} ${current.unit}. Going over is fine.`
      : `Target is ${formatAmount(current.target)}. Going over is fine.`,
  });

  const form = createForm([valueField]);
  let updated = null;

  function submit() {
    const result = setProgress(current.id, form.values().current);
    if (!result.ok) {
      form.setErrors(result.errors);
      return false;
    }
    updated = result.goal;
    reportWrite(result, 'Progress updated.');
    if (result.justReached) toast(REACHED_MESSAGE, { duration: 4200 });
    return true;
  }

  const modal = createModal({
    title: 'Set progress',
    description: current.title,
    body: form.node,
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      { label: 'Save', variant: 'primary', value: 'save', onClick: submit },
    ],
  });

  form.node.addEventListener('submit', () => {
    if (submit() !== false) modal.close('save');
  });

  return modal.open().then(() => updated);
}

function definition(term, value) {
  if (!value) return null;
  return [el('dt', { text: term }), el('dd', { text: value })];
}

function stateButton({ label, iconName, variant = 'secondary', onClick }) {
  const btn = el(`button.btn.btn--${variant}.btn--block`, { type: 'button' });
  btn.append(icon(iconName, { class: 'btn__icon' }), label);
  btn.addEventListener('click', onClick);
  return btn;
}

/**
 * Everything known about one goal, with the whole state machine on show.
 * @returns {Promise<'edited'|'deleted'|'changed'|'progress'|null>}
 */
export function openGoalDetail(goal) {
  const current = getGoal(goal.id) || goal;
  const subject = current.subjectId ? getSubject(current.subjectId) : null;
  const reached = hasReachedTarget(current);
  let follow = null;
  let modal = null;

  const chips = [
    el(
      `span.chip${current.status === 'completed' ? '.chip--ok' : ''}${current.status === 'active' ? '.chip--accent' : ''}`,
      { text: statusLabel(current.status) }
    ),
    isOverdue(current) ? el('span.chip.goal-chip--overdue', { text: 'Overdue' }) : null,
    isExceeded(current) ? el('span.chip.chip--accent', { text: EXCEEDED_LABEL }) : null,
    subject
      ? el('span.chip', {}, [
          el('span.subject-dot', {
            style: { '--subject-color': colorValue(subject.color) },
            'aria-hidden': 'true',
          }),
          subject.name,
        ])
      : el('span.chip', { text: 'No subject' }),
  ].filter(Boolean);

  const controls = [];

  if (current.status === 'active') {
    controls.push(
      stateButton({
        label: 'Set progress',
        iconName: 'edit',
        onClick: () => {
          follow = 'progress';
          modal.close('progress');
        },
      })
    );
    controls.push(
      stateButton({
        label: 'Mark complete',
        iconName: 'check',
        variant: reached ? 'primary' : 'secondary',
        onClick: () => {
          const result = completeGoal(current.id);
          if (!result.ok) {
            toast(result.errors.status || 'That goal no longer exists.', { variant: 'error' });
            return;
          }
          reportWrite(result, 'Goal completed.');
          follow = 'changed';
          modal.close('complete');
        },
      })
    );
  }

  if (current.status === 'completed') {
    controls.push(
      stateButton({
        label: 'Reopen goal',
        iconName: 'undo',
        onClick: () => {
          const result = reopenGoal(current.id);
          if (!result.ok) {
            toast(result.errors.status || 'That goal no longer exists.', { variant: 'error' });
            return;
          }
          reportWrite(result, 'Goal reopened.');
          follow = 'changed';
          modal.close('reopen');
        },
      })
    );
  }

  if (current.status === 'active' || current.status === 'completed') {
    controls.push(
      stateButton({
        label: 'Archive goal',
        iconName: 'inbox',
        onClick: () => {
          const result = archiveGoal(current.id);
          if (!result.ok) {
            toast(result.errors.status || 'That goal no longer exists.', { variant: 'error' });
            return;
          }
          reportWrite(result, 'Goal archived.');
          follow = 'changed';
          modal.close('archive');
        },
      })
    );
  }

  if (current.status === 'archived') {
    controls.push(
      stateButton({
        label: 'Restore goal',
        iconName: 'undo',
        variant: 'primary',
        onClick: () => {
          const result = restoreGoal(current.id);
          if (!result.ok) {
            toast(result.errors.status || 'That goal no longer exists.', { variant: 'error' });
            return;
          }
          reportWrite(
            result,
            result.goal.status === 'completed'
              ? 'Goal restored to completed.'
              : 'Goal restored to active.'
          );
          follow = 'changed';
          modal.close('restore');
        },
      })
    );
  }

  const body = el('div.u-stack', { style: { gap: 'var(--sp-5)' } }, [
    el('div.u-row', { style: { flexWrap: 'wrap' } }, chips),

    goalProgress(current),

    current.status === 'active' && reached
      ? el('div.notice', {}, [
          icon('info'),
          el('div', {}, [el('p', { text: REACHED_MESSAGE })]),
        ])
      : null,

    el('dl.detail-list', {}, [
      definition('Progress', progressText(current)),
      definition('Unit', current.unit),
      definition(
        'Deadline',
        current.deadline ? `${deadlineLabel(current)} · ${current.deadline}` : ''
      ),
      definition('Description', current.description),
      definition('Added', new Date(current.createdAt).toLocaleDateString()),
      definition(
        'Completed',
        current.completedAt ? new Date(current.completedAt).toLocaleDateString() : ''
      ),
    ]),

    controls.length ? el('div.u-stack', { style: { gap: 'var(--sp-2)' } }, controls) : null,
  ]);

  modal = createModal({
    title: current.title,
    body,
    actions: [
      {
        label: 'Delete',
        variant: 'danger',
        value: 'delete',
        onClick: () => {
          follow = 'delete';
        },
      },
      { label: 'Close', variant: 'ghost', value: 'close' },
      {
        label: 'Edit',
        variant: 'primary',
        value: 'edit',
        autofocus: true,
        onClick: () => {
          follow = 'edit';
        },
      },
    ],
  });

  return modal.open().then(async () => {
    if (follow === 'edit') {
      const updated = await openGoalDialog({ goal: current });
      return updated ? 'edited' : null;
    }
    if (follow === 'delete') {
      const deleted = await openDeleteGoalDialog(current);
      return deleted ? 'deleted' : null;
    }
    if (follow === 'progress') {
      const updated = await openSetProgressDialog(current);
      return updated ? 'progress' : null;
    }
    return follow === 'changed' ? 'changed' : null;
  });
}

/**
 * The one destructive action, and the only one that asks first.
 * @returns {Promise<boolean>} true when the goal was deleted
 */
export function openDeleteGoalDialog(goal) {
  let deleted = false;

  const modal = createModal({
    title: 'Delete this goal?',
    description: goal.title,
    body: el('div.u-stack', {}, [
      el('p.t-sm', {
        text: 'The goal and its recorded progress are permanently removed from this device. Its subject is not affected.',
      }),
      el('p.hint', {
        text: 'To keep the record without seeing it every day, archive it instead.',
      }),
    ]),
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Delete goal',
        variant: 'danger',
        value: 'delete',
        onClick: () => {
          const result = deleteGoal(goal.id);
          deleted = result.ok;
          if (!deleted) toast('That goal no longer exists.', { variant: 'error' });
          else if (result.persisted === false) {
            toast('Deleted, but the change could not be saved to storage.', { variant: 'error' });
          } else toast('Goal deleted.', { variant: 'ok' });
        },
      },
    ],
  });

  return modal.open().then(() => deleted);
}
