/**
 * Exam create / edit dialog and delete confirmation (Phase 5, M2).
 * Built from ui/form.js + ui/modal.js so it matches every other dialog.
 */

import { el } from '../core/dom.js';
import { createField, createForm, fieldRow } from '../ui/form.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { listSubjects } from '../data/subjects.js';
import { LIMITS, createExam, deleteExam, updateExam } from '../data/exams.js';

/**
 * @param {{exam?: object|null, defaults?: object}} [options]
 * @returns {Promise<object|null>} the saved exam, or null
 */
export function openExamDialog({ exam = null, defaults = {} } = {}) {
  const editing = Boolean(exam);

  const titleField = createField({
    name: 'title',
    label: 'Exam',
    required: true,
    value: exam?.title || defaults.title || '',
    placeholder: 'e.g. Mid-term paper',
    maxlength: LIMITS.title,
    autofocus: true,
  });

  const subjectField = createField({
    name: 'subjectId',
    type: 'select',
    label: 'Subject',
    value: exam?.subjectId || defaults.subjectId || '',
    options: [
      { value: '', label: 'No subject' },
      ...listSubjects().map((subject) => ({
        value: subject.id,
        label: subject.code ? `${subject.name} (${subject.code})` : subject.name,
      })),
    ],
    hint: 'Optional — links this exam to a subject.',
  });

  const dateField = createField({
    name: 'date',
    type: 'date',
    label: 'Date',
    required: true,
    value: exam?.date || defaults.date || '',
  });

  const startField = createField({
    name: 'startTime',
    type: 'time',
    label: 'Start time',
    value: exam?.startTime || '',
  });

  const endField = createField({
    name: 'endTime',
    type: 'time',
    label: 'End time',
    value: exam?.endTime || '',
  });

  const locationField = createField({
    name: 'location',
    label: 'Location',
    value: exam?.location || '',
    placeholder: 'e.g. Hall A',
    maxlength: LIMITS.location,
  });

  const notesField = createField({
    name: 'notes',
    type: 'textarea',
    label: 'Notes',
    value: exam?.notes || '',
    placeholder: 'Optional — topics, equipment, seat number…',
    maxlength: LIMITS.notes,
  });

  const form = createForm([
    titleField,
    subjectField,
    dateField,
    fieldRow([startField, endField]),
    locationField,
    notesField,
  ]);

  let saved = null;
  let pendingDelete = false;

  function submit() {
    const input = form.values();
    const result = editing ? updateExam(exam.id, input) : createExam(input);

    if (!result.ok) {
      form.setErrors(result.errors);
      return false; // keep the dialog open
    }

    saved = result.exam;
    if (result.persisted === false) {
      toast('Saved here, but storage is full — the change was not written to disk.', {
        variant: 'error',
      });
    } else {
      toast(editing ? 'Exam updated.' : 'Exam added.', { variant: 'ok' });
    }
    return true;
  }

  const modal = createModal({
    title: editing ? 'Edit exam' : 'Add exam',
    description: editing
      ? 'Update when and where this exam happens.'
      : 'A title and date are required — everything else is optional.',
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
        label: editing ? 'Save changes' : 'Save exam',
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
      await openDeleteExamDialog(exam);
      return null;
    }
    return saved;
  });
}

/** @returns {Promise<boolean>} true when the exam was deleted */
export function openDeleteExamDialog(exam) {
  let deleted = false;

  const modal = createModal({
    title: 'Delete this exam?',
    description: exam.title,
    body: el('p.t-sm', {
      text: 'The exam is permanently removed from this device. Its subject is not affected.',
    }),
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Delete exam',
        variant: 'danger',
        value: 'delete',
        onClick: () => {
          const result = deleteExam(exam.id);
          deleted = result.ok;
          if (!deleted) toast('That exam no longer exists.', { variant: 'error' });
          else if (result.persisted === false) {
            toast('Deleted, but the change could not be saved to storage.', { variant: 'error' });
          } else toast('Exam deleted.', { variant: 'ok' });
        },
      },
    ],
  });

  return modal.open().then(() => deleted);
}
