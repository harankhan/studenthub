/**
 * Timetable class dialogs: create / edit, conflict warning, delete.
 */

import { el } from '../core/dom.js';
import { DAYS, formatRange, orderedDays } from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { createField, createForm, fieldRow } from '../ui/form.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { listSubjects, SUBJECT_COLORS } from '../data/subjects.js';
import { createEntry, deleteEntry, updateEntry, validateEntry } from '../data/timetable.js';
import { decorate } from '../data/schedule.js';

/** Shown when the user tries to add a class before creating any subject. */
function openNoSubjectsDialog() {
  const modal = createModal({
    title: 'Add a subject first',
    description:
      'Timetable classes link to a subject, so create at least one subject before building your week.',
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

/** Conflict warning. Resolves true when the user chooses "Save anyway". */
function openConflictDialog(conflicts, { day, startTime, endTime }) {
  const dayLabel = DAYS.find((d) => d.key === day)?.label || 'that day';
  const first = decorate(conflicts[0]);

  const modal = createModal({
    title: 'Time conflict',
    body: el('div.u-stack', {}, [
      el('div.notice.notice--warn', {}, [
        icon('alert'),
        el('div', {}, [
          el('p', {
            text: `${first.subjectName} already occupies ${formatRange(first.startTime, first.endTime)} on ${dayLabel}.`,
          }),
          conflicts.length > 1
            ? el(
                'div.notice__list',
                {},
                conflicts
                  .slice(1)
                  .map(decorate)
                  .map((entry) =>
                    el('span', {
                      text: `Also: ${entry.subjectName} ${formatRange(entry.startTime, entry.endTime)}`,
                    })
                  )
              )
            : null,
        ]),
      ]),
      el('p.t-sm', {
        text: `Your new class is ${formatRange(startTime, endTime)}. You can go back and adjust the time, or save it anyway if the overlap is intentional.`,
      }),
    ]),
    actions: [
      { label: 'Go back', variant: 'ghost', value: 'back', autofocus: true },
      { label: 'Save anyway', variant: 'primary', value: 'save' },
    ],
  });

  return modal.open().then((value) => value === 'save');
}

/**
 * Create or edit a timetable entry.
 * @param {{entry?: object|null, defaultDay?: string}} [options]
 * @returns {Promise<object|null>} the saved entry, or null
 */
export function openClassDialog({ entry = null, defaultDay = null } = {}) {
  const subjectOptions = listSubjects();
  if (!subjectOptions.length) return openNoSubjectsDialog();

  const editing = Boolean(entry);

  const subjectField = createField({
    name: 'subjectId',
    type: 'select',
    label: 'Subject',
    required: true,
    value: entry?.subjectId || subjectOptions[0].id,
    options: subjectOptions.map((subject) => ({
      value: subject.id,
      label: subject.code ? `${subject.name} (${subject.code})` : subject.name,
    })),
  });

  const dayField = createField({
    name: 'day',
    type: 'select',
    label: 'Day',
    required: true,
    value: entry?.day || defaultDay || orderedDays()[0].key,
    options: orderedDays().map((day) => ({ value: day.key, label: day.label })),
  });

  const startField = createField({
    name: 'startTime',
    type: 'time',
    label: 'Start',
    required: true,
    value: entry?.startTime || '09:00',
  });

  const endField = createField({
    name: 'endTime',
    type: 'time',
    label: 'End',
    required: true,
    value: entry?.endTime || '10:00',
  });

  // Keep the end time sensible while typing: nudge it after the start time.
  startField.control.addEventListener('change', () => {
    const start = startField.value;
    if (!start || !endField.value) return;
    if (endField.value <= start) {
      const [h, m] = start.split(':').map(Number);
      const end = new Date(2000, 0, 1, h, m + 60);
      endField.value = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
    }
  });

  const form = createForm([
    subjectField,
    dayField,
    fieldRow([startField, endField]),
    {
      name: 'room',
      label: 'Room',
      value: entry?.room || '',
      placeholder: 'Leave blank to use the subject’s room',
      maxlength: 30,
    },
    {
      name: 'teacherOverride',
      label: 'Teacher',
      value: entry?.teacherOverride || '',
      placeholder: 'Leave blank to use the subject’s teacher',
      maxlength: 60,
    },
    {
      name: 'color',
      type: 'select',
      label: 'Colour',
      value: entry?.color || '',
      options: [
        { value: '', label: 'Use subject colour' },
        ...SUBJECT_COLORS.map((color) => ({ value: color.id, label: color.label })),
      ],
    },
    {
      name: 'notes',
      type: 'textarea',
      label: 'Notes',
      value: entry?.notes || '',
      placeholder: 'Optional — bring calculator, lab coat…',
      maxlength: 300,
    },
  ]);

  let saved = null;
  let pendingDelete = false;

  async function submit() {
    const input = form.values();
    const check = validateEntry(input, { excludeId: entry?.id });

    if (!check.valid) {
      form.setErrors(check.errors);
      return false;
    }
    form.clearErrors();

    if (check.conflicts.length) {
      const proceed = await openConflictDialog(check.conflicts, check.value);
      if (!proceed) {
        startField.focus();
        return false;
      }
    }

    const result = editing ? updateEntry(entry.id, input) : createEntry(input);
    if (!result.ok) {
      form.setErrors(result.errors);
      return false;
    }

    saved = result.entry;
    const label = decorate(saved).subjectName;
    toast(editing ? `Updated ${label}.` : `Added ${label} to your timetable.`, {
      variant: 'ok',
    });
    return true;
  }

  const modal = createModal({
    title: editing ? 'Edit class' : 'Add class',
    description: editing
      ? 'Update when and where this class happens.'
      : 'Pick a subject and when it meets. Room and teacher fall back to the subject.',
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
        label: editing ? 'Save changes' : 'Save class',
        variant: 'primary',
        value: 'save',
        onClick: submit,
      },
    ].filter(Boolean),
  });

  form.node.addEventListener('submit', async () => {
    const ok = await submit();
    if (ok !== false) modal.close('save');
  });

  return modal.open().then(async () => {
    if (pendingDelete) {
      await openDeleteClassDialog(entry);
      return null;
    }
    return saved;
  });
}

/** @returns {Promise<boolean>} true when the class was deleted */
export function openDeleteClassDialog(entry) {
  const view = decorate(entry);
  let deleted = false;

  const modal = createModal({
    title: 'Delete this class?',
    description: `${view.subjectName} · ${formatRange(entry.startTime, entry.endTime)}`,
    body: el('p.t-sm', {
      text: 'The class is removed from your timetable. The subject itself is not affected.',
    }),
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Delete class',
        variant: 'danger',
        value: 'delete',
        onClick: () => {
          deleted = deleteEntry(entry.id);
          toast(deleted ? 'Class deleted.' : 'That class no longer exists.', {
            variant: deleted ? 'ok' : 'error',
          });
        },
      },
    ],
  });

  return modal.open().then(() => deleted);
}
