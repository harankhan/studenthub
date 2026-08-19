/**
 * Subject create / edit dialog and delete confirmation.
 * Composed from ui/modal.js + ui/form.js so it matches every other dialog.
 */

import { el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { createForm } from '../ui/form.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { createSubject, DEFAULT_COLOR, updateSubject } from '../data/subjects.js';
import { countForSubject } from '../data/timetable.js';
import { countForSubject as countTasksForSubject, unlinkTasksFromSubject } from '../data/tasks.js';
import { countForSubject as countNotesForSubject, unlinkNotesFromSubject } from '../data/notes.js';
import { countForSubject as countExamsForSubject, unlinkExamsFromSubject } from '../data/exams.js';
import { countForSubject as countGoalsForSubject, unlinkGoalsFromSubject } from '../data/goals.js';
import {
  countForSubject as countAttendanceForSubject,
  dateRangeForSubject,
  deleteAttendanceForSubject,
} from '../data/attendance.js';
import { parseISODate } from '../core/datetime.js';
import { deleteSubjectCascade } from '../data/schedule.js';

/**
 * @param {object|null} subject  existing subject to edit, or null to create
 * @returns {Promise<object|null>} the saved subject, or null if cancelled
 */
export function openSubjectDialog(subject = null) {
  const editing = Boolean(subject);

  const form = createForm([
    {
      name: 'name',
      label: 'Subject name',
      required: true,
      value: subject?.name || '',
      placeholder: 'e.g. Mathematics',
      maxlength: 60,
      autofocus: true,
    },
    {
      name: 'code',
      label: 'Short code',
      value: subject?.code || '',
      placeholder: 'e.g. MAT',
      maxlength: 10,
      hint: 'Shown on compact timetable cards.',
    },
    {
      name: 'teacher',
      label: 'Teacher',
      value: subject?.teacher || '',
      placeholder: 'e.g. Mr. Sharma',
      maxlength: 60,
    },
    {
      name: 'room',
      label: 'Room',
      value: subject?.room || '',
      placeholder: 'e.g. Room 204',
      maxlength: 30,
      hint: 'Used as the default room for this subject’s classes.',
    },
    {
      name: 'color',
      type: 'color',
      label: 'Colour',
      value: subject?.color || DEFAULT_COLOR,
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
      value: subject?.description || '',
      placeholder: 'Optional — syllabus focus, exam board, anything useful.',
      maxlength: 400,
    },
    {
      name: 'resourceUrl',
      type: 'url',
      label: 'Resource link',
      value: subject?.resourceUrl || '',
      placeholder: 'classroom.google.com/c/…',
      maxlength: 500,
      hint: 'Optional link to notes, a class page or a textbook.',
    },
  ]);

  let saved = null;

  const submit = () => {
    const input = form.values();
    const result = editing ? updateSubject(subject.id, input) : createSubject(input);

    if (!result.ok) {
      form.setErrors(result.errors);
      return false; // keep the dialog open
    }

    saved = result.subject;
    toast(editing ? `Updated ${saved.name}.` : `Added ${saved.name}.`, { variant: 'ok' });
    return true;
  };

  const modal = createModal({
    title: editing ? 'Edit subject' : 'Add subject',
    description: editing
      ? 'Changes apply everywhere this subject is used.'
      : 'Only the name is required — everything else can be filled in later.',
    body: form.node,
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: editing ? 'Save changes' : 'Save subject',
        variant: 'primary',
        value: 'save',
        onClick: submit,
      },
    ],
  });

  // Enter inside the form submits, matching native form behaviour.
  form.node.addEventListener('submit', () => {
    if (submit() !== false) modal.close('save');
  });

  return modal.open().then(() => saved);
}

/**
 * "12 Aug" — an absolute short date. formatDueLabel() is deliberately relative
 * ("Today", "Tuesday"), which is wrong in a permanent-deletion warning: the
 * range must read the same tomorrow. The year is added only when the date is
 * not in the current year, matching the Phase 3 date-label convention.
 */
function shortDate(value) {
  const date = parseISODate(value);
  if (!date) return '';
  const day = date.getDate();
  const month = date.toLocaleString('en', { month: 'short' });
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return sameYear ? `${day} ${month}` : `${day} ${month} ${date.getFullYear()}`;
}

/** "(12 Aug – 3 Nov)", "(12 Aug)" for one date, "" when there is nothing. */
function rangeSuffix(range) {
  if (!range) return '';
  const from = shortDate(range.from);
  const to = shortDate(range.to);
  if (!from) return '';
  return from === to ? ` (${from})` : ` (${from} – ${to})`;
}

/**
 * Destructive delete with an explicit warning about linked classes.
 * @returns {Promise<boolean>} true when the subject was deleted
 */
export function openDeleteSubjectDialog(subject) {
  const linked = countForSubject(subject.id);
  const linkedTasks = countTasksForSubject(subject.id);
  const linkedNotes = countNotesForSubject(subject.id);
  const linkedExams = countExamsForSubject(subject.id);
  const linkedGoals = countGoalsForSubject(subject.id);
  const linkedAttendance = countAttendanceForSubject(subject.id);
  const attendanceRange = dateRangeForSubject(subject.id);

  const body = el('div.u-stack', {}, [
    el('p.t-sm', {
      text: `“${subject.name}” will be permanently removed from this device.`,
    }),
    linked
      ? el('div.notice.notice--danger', {}, [
          icon('alert'),
          el('div', {}, [
            el('p', {
              text: `${linked} timetable ${linked === 1 ? 'class' : 'classes'} linked to this subject will also be deleted.`,
            }),
          ]),
        ])
      : el('p.hint', { text: 'No timetable classes are linked to this subject.' }),

    // Decision D5: attendance is the ONE record type destroyed with a subject —
    // a session with no subject silently distorts the overall percentage.
    linkedAttendance
      ? el('div.notice.notice--danger', {}, [
          icon('alert'),
          el('div', {}, [
            el('p', {
              text:
                `${linkedAttendance} attendance ${linkedAttendance === 1 ? 'record' : 'records'} ` +
                `for this subject will be permanently deleted${rangeSuffix(attendanceRange)}. ` +
                'This cannot be undone.',
            }),
          ]),
        ])
      : el('p.hint', { text: 'No attendance records are linked to this subject.' }),

    // Decisions D1/D5: tasks and notes are never deleted with a subject —
    // they are kept and unlinked.
    linkedTasks
      ? el('div.notice', {}, [
          icon('info'),
          el('div', {}, [
            el('p', {
              text: `${linkedTasks} ${linkedTasks === 1 ? 'task' : 'tasks'} will be kept and unlinked from this subject.`,
            }),
          ]),
        ])
      : el('p.hint', { text: 'No tasks are linked to this subject.' }),

    linkedNotes
      ? el('div.notice', {}, [
          icon('info'),
          el('div', {}, [
            el('p', {
              text: `${linkedNotes} ${linkedNotes === 1 ? 'note' : 'notes'} will be kept and unlinked from this subject.`,
            }),
          ]),
        ])
      : el('p.hint', { text: 'No notes are linked to this subject.' }),

    // Decision D1: exams are kept and unlinked — an exam is still a real event.
    linkedExams
      ? el('div.notice', {}, [
          icon('info'),
          el('div', {}, [
            el('p', {
              text: `${linkedExams} ${linkedExams === 1 ? 'exam' : 'exams'} will be kept and unlinked from this subject.`,
            }),
          ]),
        ])
      : el('p.hint', { text: 'No exams are linked to this subject.' }),

    // Decision D2: goals are kept and unlinked — "Read 20 books" is still a
    // real goal without its subject.
    linkedGoals
      ? el('div.notice', {}, [
          icon('info'),
          el('div', {}, [
            el('p', {
              text: `${linkedGoals} ${linkedGoals === 1 ? 'goal' : 'goals'} will be kept and unlinked from this subject.`,
            }),
          ]),
        ])
      : el('p.hint', { text: 'No goals are linked to this subject.' }),
  ]);

  let deleted = false;

  const modal = createModal({
    title: 'Delete this subject?',
    body,
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Delete subject',
        variant: 'danger',
        value: 'delete',
        onClick: () => {
          const unlinked = unlinkTasksFromSubject(subject.id);
          const unlinkedNotes = unlinkNotesFromSubject(subject.id);
          const unlinkedExams = unlinkExamsFromSubject(subject.id);
          const unlinkedGoals = unlinkGoalsFromSubject(subject.id);
          const deletedAttendance = deleteAttendanceForSubject(subject.id);
          const result = deleteSubjectCascade(subject.id);
          deleted = result.removedSubject;
          if (deleted) {
            const parts = [];
            if (result.removedEntries) {
              parts.push(`${result.removedEntries} class${result.removedEntries === 1 ? '' : 'es'} deleted`);
            }
            if (deletedAttendance) {
              parts.push(
                `${deletedAttendance} attendance record${deletedAttendance === 1 ? '' : 's'} deleted`
              );
            }
            if (unlinked) {
              parts.push(`${unlinked} task${unlinked === 1 ? '' : 's'} unlinked`);
            }
            if (unlinkedNotes) {
              parts.push(`${unlinkedNotes} note${unlinkedNotes === 1 ? '' : 's'} unlinked`);
            }
            if (unlinkedExams) {
              parts.push(`${unlinkedExams} exam${unlinkedExams === 1 ? '' : 's'} unlinked`);
            }
            if (unlinkedGoals) {
              parts.push(`${unlinkedGoals} goal${unlinkedGoals === 1 ? '' : 's'} unlinked`);
            }
            toast(
              parts.length
                ? `Deleted ${subject.name} — ${parts.join(', ')}.`
                : `Deleted ${subject.name}.`,
              { variant: 'ok' }
            );
          } else {
            toast('That subject no longer exists.', { variant: 'error' });
          }
        },
      },
    ],
  });

  return modal.open().then(() => deleted);
}
