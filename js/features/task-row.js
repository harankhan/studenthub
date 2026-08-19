/**
 * Task row — the single row component shared by the Tasks page, the Dashboard
 * and the Subject detail dialog, so a task looks and behaves identically
 * everywhere.
 */

import { el } from '../core/dom.js';
import { formatDue, todayISO } from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { colorValue, getSubject } from '../data/subjects.js';
import { isOverdue, priorityLabel, setDone } from '../data/tasks.js';
import { toast } from '../ui/toast.js';

/**
 * @param {object} task
 * @param {object} [options]
 * @param {boolean} [options.actions]   show edit/delete buttons
 * @param {boolean} [options.compact]   dashboard / subject-detail variant
 * @param {Function} [options.onOpen]   called with the task when the title is activated
 * @param {Function} [options.onEdit]
 * @param {Function} [options.onDelete]
 * @param {Function} [options.onToggle] called after a completion toggle
 */
export function taskRow(task, options = {}) {
  const {
    actions = true,
    compact = false,
    onOpen = null,
    onEdit = null,
    onDelete = null,
    onToggle = null,
  } = options;

  const subject = task.subjectId ? getSubject(task.subjectId) : null;
  const overdue = isOverdue(task, todayISO());
  const accent = subject ? colorValue(subject.color) : 'var(--border-strong)';

  const checkbox = el('input.check__input.task-row__check', {
    type: 'checkbox',
    checked: task.done,
    'aria-label': task.done
      ? `Mark “${task.title}” as not done`
      : `Mark “${task.title}” complete`,
    on: {
      change: () => {
        const updated = setDone(task.id, !task.done);
        if (!updated) {
          toast('That task no longer exists.', { variant: 'error' });
          return;
        }
        toast(updated.done ? 'Task completed.' : 'Task reopened.', {
          variant: updated.done ? 'ok' : 'default',
        });
        onToggle?.(updated);
      },
    },
  });

  const title = onOpen
    ? el('button.task-row__title', {
        type: 'button',
        text: task.title,
        'aria-label': `${task.title} — open details`,
        on: { click: () => onOpen(task) },
      })
    : el('span.task-row__title', { text: task.title });

  const meta = [];
  if (subject) {
    meta.push(
      el('span.task-row__subject', {}, [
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

  const dueLabel = formatDue(task.dueDate, task.dueTime);
  if (dueLabel) {
    meta.push(
      el(`span${overdue ? '.task-row__due--overdue' : ''}`, {
        text: overdue ? `${dueLabel} · overdue` : dueLabel,
      })
    );
  }

  if (task.priority === 'high' && !task.done) {
    meta.push(
      el('span.task-row__priority', {}, [
        icon('flag', { size: 12 }),
        priorityLabel(task.priority),
      ])
    );
  }

  const buttons = [];
  if (actions && onEdit) {
    const editBtn = el('button.icon-btn', {
      type: 'button',
      title: 'Edit',
      'aria-label': `Edit ${task.title}`,
      on: { click: () => onEdit(task) },
    });
    editBtn.appendChild(icon('edit'));
    buttons.push(editBtn);
  }
  if (actions && onDelete) {
    const deleteBtn = el('button.icon-btn', {
      type: 'button',
      title: 'Delete',
      'aria-label': `Delete ${task.title}`,
      on: { click: () => onDelete(task) },
    });
    deleteBtn.appendChild(icon('trash'));
    buttons.push(deleteBtn);
  }

  return el(
    `article.task-row${task.done ? '.task-row--done' : ''}${overdue ? '.task-row--overdue' : ''}${compact ? '.task-row--compact' : ''}`,
    { style: { '--subject-color': accent }, 'data-task': task.id },
    [
      el('label.task-row__checkwrap', {}, [checkbox]),
      el('div.task-row__body', {}, [
        title,
        meta.length ? el('p.task-row__meta', {}, meta) : null,
        task.notes && !compact
          ? el('p.task-row__notes', { text: task.notes })
          : null,
      ]),
      buttons.length ? el('div.task-row__actions', {}, buttons) : null,
    ]
  );
}
