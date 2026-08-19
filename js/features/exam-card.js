/**
 * Exam card — the list item used by the Exams page (M2) and, in compact form,
 * by the Subject detail dialog. One component so an exam looks identical
 * everywhere, following the task-row / note-card precedent.
 */

import { el } from '../core/dom.js';
import { formatDueLabel } from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { colorValue, getSubject } from '../data/subjects.js';
import { countdownLabel, examStatus, timeLabel } from '../data/exams.js';

/** Countdown chip tone: urgent today, quiet once past, muted when cancelled. */
function countdownChip(exam, status, label) {
  if (!label) return null;
  if (status === 'cancelled') return el('span.chip', { text: 'Cancelled' });
  if (status === 'past') return el('span.chip.exam-countdown--past', { text: label });
  const soon = label === 'Now' || label === 'Started' || label === 'Today' || label === 'Tomorrow';
  return el(`span.chip${soon ? '.chip--warn' : '.chip--accent'}`, { text: label });
}

/**
 * @param {object} exam
 * @param {object} [options]
 * @param {Function} [options.onOpen]
 * @param {Function} [options.onEdit]
 * @param {Function} [options.onDelete]
 * @param {Function} [options.onToggleCancel]
 * @param {boolean}  [options.compact]  subject-detail variant
 * @param {string}   [options.today]
 * @param {number}   [options.now]
 */
export function examCard(exam, options = {}) {
  const {
    onOpen = null,
    onEdit = null,
    onDelete = null,
    onToggleCancel = null,
    compact = false,
    today,
    now,
  } = options;

  const subject = exam.subjectId ? getSubject(exam.subjectId) : null;
  const accent = subject ? colorValue(subject.color) : 'var(--border-strong)';
  const status = examStatus(exam, today, now);
  const label = countdownLabel(exam, today, now);
  const times = timeLabel(exam);

  const titleNode = onOpen
    ? el('button.exam-card__title', {
        type: 'button',
        text: exam.title,
        'aria-label': `${exam.title} — open exam details`,
        on: { click: () => onOpen(exam) },
      })
    : el('h3.exam-card__title', { text: exam.title });

  const actions = [];

  if (onToggleCancel) {
    const cancelBtn = el('button.icon-btn', {
      type: 'button',
      'aria-pressed': String(exam.cancelled === true),
      'aria-label': exam.cancelled ? `Restore ${exam.title}` : `Cancel ${exam.title}`,
      title: exam.cancelled ? 'Restore' : 'Cancel',
      on: { click: () => onToggleCancel(exam) },
    });
    cancelBtn.appendChild(icon(exam.cancelled ? 'undo' : 'close'));
    actions.push(cancelBtn);
  }

  if (onEdit) {
    const editBtn = el('button.icon-btn', {
      type: 'button',
      'aria-label': `Edit ${exam.title}`,
      title: 'Edit',
      on: { click: () => onEdit(exam) },
    });
    editBtn.appendChild(icon('edit'));
    actions.push(editBtn);
  }

  if (onDelete) {
    const deleteBtn = el('button.icon-btn', {
      type: 'button',
      'aria-label': `Delete ${exam.title}`,
      title: 'Delete',
      on: { click: () => onDelete(exam) },
    });
    deleteBtn.appendChild(icon('trash'));
    actions.push(deleteBtn);
  }

  const meta = [];
  if (subject) {
    meta.push(
      el('span.exam-card__subject', {}, [
        el('span.subject-dot', { style: { '--subject-color': accent }, 'aria-hidden': 'true' }),
        el('span.u-truncate', { text: subject.code || subject.name }),
      ])
    );
  } else if (!compact) {
    meta.push(el('span.t-muted', { text: 'No subject' }));
  }

  meta.push(el('span', { text: formatDueLabel(exam.date) }));
  if (times) meta.push(el('span.t-mono', { text: times }));
  if (exam.location) meta.push(el('span.u-truncate', { text: exam.location }));

  return el(
    `article.exam-card${exam.cancelled ? '.exam-card--cancelled' : ''}${status === 'past' ? '.exam-card--past' : ''}${compact ? '.exam-card--compact' : ''}`,
    { style: { '--subject-color': accent }, 'data-exam': exam.id },
    [
      // Title and actions share the first line (task/note-card convention);
      // the countdown chip leads the meta line so nothing wraps on a phone.
      el('div.exam-card__head', {}, [
        titleNode,
        actions.length ? el('div.exam-card__actions', {}, actions) : null,
      ]),
      el('p.exam-card__meta', {}, [countdownChip(exam, status, label), ...meta]),
      exam.notes && !compact ? el('p.exam-card__notes', { text: exam.notes }) : null,
    ]
  );
}
