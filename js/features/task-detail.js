/**
 * Task detail dialog — read-only summary with Edit and Delete, mirroring the
 * subject detail dialog.
 */

import { el } from '../core/dom.js';
import { formatDue, todayISO } from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { createModal } from '../ui/modal.js';
import { colorValue, getSubject } from '../data/subjects.js';
import { getTask, isOverdue, priorityLabel, setDone } from '../data/tasks.js';
import { toast } from '../ui/toast.js';
import { openDeleteTaskDialog, openTaskDialog } from './task-dialog.js';

function definition(term, value) {
  if (!value) return null;
  return [el('dt', { text: term }), el('dd', { text: value })];
}

/**
 * @param {object} task
 * @returns {Promise<'edited'|'deleted'|'toggled'|null>}
 */
export function openTaskDetail(task) {
  const current = getTask(task.id) || task;
  const subject = current.subjectId ? getSubject(current.subjectId) : null;
  const overdue = isOverdue(current, todayISO());
  const due = formatDue(current.dueDate, current.dueTime);
  let follow = null;

  const toggleBtn = el('button.btn.btn--secondary.btn--block', { type: 'button' });
  toggleBtn.append(
    icon('check', { class: 'btn__icon' }),
    current.done ? 'Mark as not done' : 'Mark complete'
  );

  const body = el('div.u-stack', { style: { gap: 'var(--sp-5)' } }, [
    el('div.u-row', { style: { flexWrap: 'wrap' } }, [
      current.done
        ? el('span.chip.chip--ok', { text: 'Completed' })
        : el(`span.chip${overdue ? '.chip--warn' : ''}`, {
            text: overdue ? 'Overdue' : 'Open',
          }),
      subject
        ? el('span.chip', {}, [
            el('span.subject-dot', {
              style: { '--subject-color': colorValue(subject.color) },
              'aria-hidden': 'true',
            }),
            subject.name,
          ])
        : el('span.chip', { text: 'No subject' }),
      current.priority !== 'normal'
        ? el('span.chip', { text: `${priorityLabel(current.priority)} priority` })
        : null,
    ]),

    el('dl.detail-list', {}, [
      definition('Due', due || 'No due date'),
      definition('Notes', current.notes),
      definition('Added', new Date(current.createdAt).toLocaleDateString()),
      current.done && current.completedAt
        ? definition('Completed', new Date(current.completedAt).toLocaleString())
        : null,
    ]),

    toggleBtn,
  ]);

  const modal = createModal({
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

  toggleBtn.addEventListener('click', () => {
    const updated = setDone(current.id);
    if (!updated) {
      toast('That task no longer exists.', { variant: 'error' });
      return;
    }
    toast(updated.done ? 'Task completed.' : 'Task reopened.', {
      variant: updated.done ? 'ok' : 'default',
    });
    follow = 'toggled';
    modal.close('toggle');
  });

  return modal.open().then(async () => {
    if (follow === 'edit') {
      const updated = await openTaskDialog({ task: current });
      return updated ? 'edited' : null;
    }
    if (follow === 'delete') {
      const deleted = await openDeleteTaskDialog(current);
      return deleted ? 'deleted' : null;
    }
    return follow === 'toggled' ? 'toggled' : null;
  });
}
