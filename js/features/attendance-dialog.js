/**
 * Attendance dialogs (Phase 5, M4):
 *   • full status picker with an optional note (the row's "More" control)
 *   • "Log a class" for a session that is not on the timetable
 *   • delete confirmation for a history record
 *
 * Built from ui/form.js + ui/modal.js so they match every other dialog.
 */

import { el } from '../core/dom.js';
import { createField, createForm } from '../ui/form.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { listSubjects, getSubject } from '../data/subjects.js';
import {
  LIMITS,
  STATUSES,
  clearSession,
  deleteRecord,
  logAdHocSession,
  recordForSession,
  statusLabel,
  updateRecord,
  upsertSession,
} from '../data/attendance.js';

const statusOptions = () => STATUSES.map((s) => ({ value: s.id, label: s.label }));

/**
 * Full status picker for one session (all four statuses + note).
 * @returns {Promise<'saved'|'cleared'|null>}
 */
export function openSessionDialog({ session, record = null, date }) {
  const subject = getSubject(session.subjectId);
  const name = subject ? subject.name : 'Unlinked subject';

  const form = createForm([
    {
      name: 'status',
      type: 'select',
      label: 'Attendance',
      value: record?.status || 'present',
      options: statusOptions(),
      hint: 'Excused and cancelled classes are excluded from your percentage.',
      autofocus: true,
    },
    {
      name: 'note',
      label: 'Note',
      value: record?.note || '',
      placeholder: 'Optional — e.g. doctor’s appointment',
      maxlength: LIMITS.note,
    },
  ]);

  let outcome = null;

  const modal = createModal({
    title: name,
    description: `${date}${session.startTime ? ` · ${session.startTime}` : ''}`,
    body: form.node,
    actions: [
      record
        ? {
            label: 'Un-mark',
            variant: 'ghost',
            value: 'clear',
            onClick: () => {
              const result = clearSession(record.sessionKey);
              if (result.persisted === false) {
                toast('Un-marked here, but it could not be saved to storage.', { variant: 'error' });
              } else {
                toast('Class un-marked.', { variant: 'ok' });
              }
              outcome = 'cleared';
            },
          }
        : null,
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Save',
        variant: 'primary',
        value: 'save',
        onClick: () => {
          const values = form.values();
          const result = record
            ? updateRecord(record.id, values)
            : upsertSession({
                subjectId: session.subjectId,
                date,
                entryId: session.entryId || '',
                status: values.status,
                note: values.note,
              });

          if (!result.ok) {
            form.setErrors(result.errors);
            return false;
          }
          if (result.persisted === false) {
            toast('Saved here, but storage is full — the change was not written to disk.', {
              variant: 'error',
            });
          } else {
            toast(`Marked ${statusLabel(values.status).toLowerCase()}.`, { variant: 'ok' });
          }
          outcome = 'saved';
          return true;
        },
      },
    ].filter(Boolean),
  });

  return modal.open().then(() => outcome);
}

/**
 * Log a class that is not on the timetable.
 * @returns {Promise<object|null>} the created record
 */
export function openLogClassDialog({ date }) {
  const subjects = listSubjects();

  if (!subjects.length) {
    const modal = createModal({
      title: 'Add a subject first',
      description:
        'Attendance is recorded per subject, so create at least one subject before logging a class.',
      actions: [
        { label: 'Close', variant: 'ghost', value: 'close' },
        { label: 'Go to Subjects', variant: 'primary', value: 'subjects', autofocus: true },
      ],
    });
    return modal.open().then((value) => {
      if (value === 'subjects') window.location.hash = '#/subjects';
      return null;
    });
  }

  const dateField = createField({
    name: 'date',
    type: 'date',
    label: 'Date',
    required: true,
    value: date,
  });

  const form = createForm([
    {
      name: 'subjectId',
      type: 'select',
      label: 'Subject',
      required: true,
      value: subjects[0].id,
      options: subjects.map((subject) => ({
        value: subject.id,
        label: subject.code ? `${subject.name} (${subject.code})` : subject.name,
      })),
      autofocus: true,
    },
    dateField,
    {
      name: 'status',
      type: 'select',
      label: 'Attendance',
      value: 'present',
      options: statusOptions(),
    },
    {
      name: 'note',
      label: 'Note',
      value: '',
      placeholder: 'Optional — e.g. extra revision session',
      maxlength: LIMITS.note,
    },
  ]);

  let saved = null;

  const modal = createModal({
    title: 'Log a class',
    description: 'For a session that is not on your timetable.',
    body: form.node,
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Log class',
        variant: 'primary',
        value: 'save',
        onClick: () => {
          const result = logAdHocSession(form.values());
          if (!result.ok) {
            form.setErrors(result.errors);
            return false;
          }
          saved = result.record;
          if (result.persisted === false) {
            toast('Logged here, but storage is full — it was not written to disk.', {
              variant: 'error',
            });
          } else {
            toast('Class logged.', { variant: 'ok' });
          }
          return true;
        },
      },
    ],
  });

  form.node.addEventListener('submit', () => {
    /* the primary action handles submission */
  });

  return modal.open().then(() => saved);
}

/** Edit one history record (status + note). */
export function openEditRecordDialog(record) {
  const subject = getSubject(record.subjectId);
  return openSessionDialog({
    session: { subjectId: record.subjectId, entryId: record.entryId, sessionKey: record.sessionKey },
    record,
    date: record.date,
  }).then((outcome) => {
    if (!subject) return outcome;
    return outcome;
  });
}

/** @returns {Promise<boolean>} true when the record was deleted */
export function openDeleteRecordDialog(record) {
  const subject = getSubject(record.subjectId);
  let deleted = false;

  const modal = createModal({
    title: 'Delete this attendance record?',
    description: `${subject ? subject.name : 'Unlinked subject'} · ${record.date} · ${statusLabel(record.status)}`,
    body: el('p.t-sm', {
      text: 'The record is permanently removed and your percentages are recalculated. The subject itself is not affected.',
    }),
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Delete record',
        variant: 'danger',
        value: 'delete',
        onClick: () => {
          const result = deleteRecord(record.id);
          deleted = result.ok;
          if (!deleted) toast('That record no longer exists.', { variant: 'error' });
          else if (result.persisted === false) {
            toast('Deleted, but the change could not be saved to storage.', { variant: 'error' });
          } else toast('Record deleted.', { variant: 'ok' });
        },
      },
    ],
  });

  return modal.open().then(() => deleted);
}
