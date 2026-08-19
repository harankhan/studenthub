/**
 * Exam detail dialog — the full record with Edit, Delete and Cancel/Restore,
 * mirroring subject-detail, task-detail and note-detail.
 */

import { el } from '../core/dom.js';
import { formatDueLabel } from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { createModal } from '../ui/modal.js';
import { colorValue, getSubject } from '../data/subjects.js';
import {
  STATUS_LABELS,
  countdownLabel,
  examStatus,
  getExam,
  setCancelled,
  timeLabel,
} from '../data/exams.js';
import { toast } from '../ui/toast.js';
import { openDeleteExamDialog, openExamDialog } from './exam-dialog.js';

function definition(term, value) {
  if (!value) return null;
  return [el('dt', { text: term }), el('dd', { text: value })];
}

/**
 * @param {object} exam
 * @returns {Promise<'edited'|'deleted'|'cancelled'|null>}
 */
export function openExamDetail(exam) {
  const current = getExam(exam.id) || exam;
  const subject = current.subjectId ? getSubject(current.subjectId) : null;
  const status = examStatus(current);
  const label = countdownLabel(current);
  let follow = null;

  const toggleBtn = el('button.btn.btn--secondary.btn--block', { type: 'button' });
  toggleBtn.append(
    icon(current.cancelled ? 'undo' : 'close', { class: 'btn__icon' }),
    current.cancelled ? 'Restore this exam' : 'Mark as cancelled'
  );

  const body = el('div.u-stack', { style: { gap: 'var(--sp-5)' } }, [
    el('div.u-row', { style: { flexWrap: 'wrap' } }, [
      el(`span.chip${status === 'upcoming' ? '.chip--accent' : ''}`, {
        text: STATUS_LABELS[status],
      }),
      status !== 'cancelled' && label ? el('span.chip', { text: label }) : null,
      subject
        ? el('span.chip', {}, [
            el('span.subject-dot', {
              style: { '--subject-color': colorValue(subject.color) },
              'aria-hidden': 'true',
            }),
            subject.name,
          ])
        : el('span.chip', { text: 'No subject' }),
    ]),

    el('dl.detail-list', {}, [
      definition('Date', formatDueLabel(current.date) ? `${formatDueLabel(current.date)} · ${current.date}` : current.date),
      definition('Time', timeLabel(current) || 'Not set'),
      definition('Location', current.location),
      definition('Notes', current.notes),
      definition('Added', new Date(current.createdAt).toLocaleDateString()),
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
    const result = setCancelled(current.id);
    if (!result.ok) {
      toast('That exam no longer exists.', { variant: 'error' });
      return;
    }
    if (result.persisted === false) {
      toast('Changed here, but it could not be saved to storage.', { variant: 'error' });
    } else {
      toast(result.exam.cancelled ? 'Exam cancelled.' : 'Exam restored.', { variant: 'ok' });
    }
    follow = 'cancelled';
    modal.close('cancel-toggle');
  });

  return modal.open().then(async () => {
    if (follow === 'edit') {
      const updated = await openExamDialog({ exam: current });
      return updated ? 'edited' : null;
    }
    if (follow === 'delete') {
      const deleted = await openDeleteExamDialog(current);
      return deleted ? 'deleted' : null;
    }
    return follow === 'cancelled' ? 'cancelled' : null;
  });
}
