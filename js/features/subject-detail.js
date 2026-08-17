/**
 * Subject detail dialog — everything known about one subject, plus its
 * scheduled classes, with Edit and Delete actions.
 */

import { el } from '../core/dom.js';
import { dayLabel, formatRange, orderedDays } from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { createModal } from '../ui/modal.js';
import { colorValue, getSubject } from '../data/subjects.js';
import { classesForSubject } from '../data/schedule.js';
import { openTasksForSubject } from '../data/tasks.js';
import { notesForSubject } from '../data/notes.js';
import { taskRow } from './task-row.js';
import { noteCard } from './note-card.js';
import { openTaskDetail } from './task-detail.js';
import { openDeleteSubjectDialog, openSubjectDialog } from './subject-dialog.js';

function definition(term, value) {
  if (!value) return null;
  return [el('dt', { text: term }), el('dd', { text: value })];
}

function scheduleBlock(subjectId) {
  const classes = classesForSubject(subjectId, orderedDays());

  if (!classes.length) {
    return el('p.hint', {
      text: 'No classes scheduled yet. Add one from the Timetable page.',
    });
  }

  return el('div.list', {}, [
    ...classes.map((entry) =>
      el('div.list__row', {}, [
        el('span.t-sm.u-grow', { text: dayLabel(entry.day) }),
        el('span.t-sm.t-mono.t-muted', {
          text: formatRange(entry.startTime, entry.endTime),
        }),
        entry.displayRoom ? el('span.chip', { text: entry.displayRoom }) : null,
      ])
    ),
  ]);
}

function openTasksBlock(subjectId) {
  const open = openTasksForSubject(subjectId);

  if (!open.length) {
    return el('p.hint', { text: 'No open tasks for this subject.' });
  }

  const shown = open.slice(0, 5);
  return el('div.tasks-panel', {}, [
    ...shown.map((task) =>
      taskRow(task, { compact: true, actions: false, onOpen: (t) => openTaskDetail(t) })
    ),
    open.length > shown.length
      ? el('p.hint', { text: `${open.length - shown.length} more open task(s).` })
      : null,
  ]);
}

/**
 * Notes linked to this subject (max 5 shown). Tapping one closes the dialog and
 * opens it in the notes editor — the same records the Notes page uses, joined
 * by subjectId only (no duplicated data, no second store).
 */
function notesBlock(subjectId, onOpenNote) {
  const linked = notesForSubject(subjectId);

  if (!linked.length) {
    return el('p.hint', { text: 'No notes for this subject yet.' });
  }

  const shown = linked.slice(0, 5);
  return el('div.subject-notes', {}, [
    ...shown.map((note) =>
      noteCard(note, { compact: true, onOpen: (target) => onOpenNote(target.id) })
    ),
    linked.length > shown.length
      ? el('p.hint', {
          text: `${linked.length - shown.length} more note${linked.length - shown.length === 1 ? '' : 's'} for this subject.`,
        })
      : null,
  ]);
}

/**
 * @param {object} subject
 * @returns {Promise<'edited'|'deleted'|'note'|null>}
 */
export function openSubjectDetail(subject) {
  const current = getSubject(subject.id) || subject;
  const classes = classesForSubject(current.id, orderedDays());
  let follow = null;
  let openNoteId = null;
  let modal = null;

  const body = el('div.u-stack', { style: { gap: 'var(--sp-5)' } }, [
    el('div.u-row', {}, [
      el('span.subject-dot', {
        style: { '--subject-color': colorValue(current.color) },
        'aria-hidden': 'true',
      }),
      el('span.t-sm.t-muted', {
        text: `${classes.length} class${classes.length === 1 ? '' : 'es'} per week`,
      }),
      current.code ? el('span.subject-code', { text: current.code }) : null,
    ]),

    el('dl.detail-list', {}, [
      definition('Teacher', current.teacher),
      definition('Room', current.room),
      definition('Description', current.description),
      current.resourceUrl
        ? [
            el('dt', { text: 'Resource' }),
            el('dd', {}, [
              el(
                'a.u-row',
                {
                  href: current.resourceUrl,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  style: { gap: 'var(--sp-2)' },
                },
                [icon('link', { size: 15 }), el('span.u-truncate', { text: current.resourceUrl })]
              ),
            ]),
          ]
        : null,
    ]),

    el('div', {}, [
      el('p.t-eyebrow', { text: 'Scheduled classes', style: { marginBottom: 'var(--sp-2)' } }),
      scheduleBlock(current.id),
    ]),

    el('div', {}, [
      el('p.t-eyebrow', { text: 'Open tasks', style: { marginBottom: 'var(--sp-2)' } }),
      openTasksBlock(current.id),
    ]),

    el('div', {}, [
      el('p.t-eyebrow', { text: 'Notes', style: { marginBottom: 'var(--sp-2)' } }),
      notesBlock(current.id, (noteId) => {
        openNoteId = noteId;
        follow = 'note';
        modal?.close('note');
      }),
    ]),
  ]);

  modal = createModal({
    title: current.name,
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
    if (follow === 'note' && openNoteId) {
      window.location.hash = `#/notes?note=${encodeURIComponent(openNoteId)}`;
      return 'note';
    }
    if (follow === 'edit') {
      const updated = await openSubjectDialog(current);
      return updated ? 'edited' : null;
    }
    if (follow === 'delete') {
      const deleted = await openDeleteSubjectDialog(current);
      return deleted ? 'deleted' : null;
    }
    return null;
  });
}
