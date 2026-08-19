/**
 * Task create / edit dialog and delete confirmation (Phase 3).
 * Built from ui/form.js + ui/modal.js so it matches the subject and class
 * dialogs exactly.
 */

import { el } from '../core/dom.js';
import { todayISO } from '../core/datetime.js';
import { createField, createForm, fieldRow } from '../ui/form.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { listSubjects } from '../data/subjects.js';
import { createTask, deleteTask, PRIORITIES, updateTask } from '../data/tasks.js';

/**
 * @param {{task?: object|null, defaults?: object}} [options]
 * @returns {Promise<object|null>} the saved task, or null
 */
export function openTaskDialog({ task = null, defaults = {} } = {}) {
  const editing = Boolean(task);
  const subjectOptions = listSubjects();

  const titleField = createField({
    name: 'title',
    label: 'Task',
    required: true,
    value: task?.title || defaults.title || '',
    placeholder: 'e.g. Maths Exercise 5.2',
    maxlength: 120,
    autofocus: true,
  });

  const subjectField = createField({
    name: 'subjectId',
    type: 'select',
    label: 'Subject',
    value: task?.subjectId || defaults.subjectId || '',
    options: [
      { value: '', label: 'No subject' },
      ...subjectOptions.map((subject) => ({
        value: subject.id,
        label: subject.code ? `${subject.name} (${subject.code})` : subject.name,
      })),
    ],
    hint: subjectOptions.length
      ? 'Optional — links this task to a subject.'
      : 'Create subjects to group tasks by course.',
  });

  const dateField = createField({
    name: 'dueDate',
    type: 'date',
    label: 'Due date',
    value: task?.dueDate || defaults.dueDate || '',
  });

  const timeField = createField({
    name: 'dueTime',
    type: 'time',
    label: 'Due time',
    value: task?.dueTime || '',
  });

  const priorityField = createField({
    name: 'priority',
    type: 'select',
    label: 'Priority',
    value: task?.priority || 'normal',
    options: PRIORITIES.map((p) => ({ value: p.id, label: p.label })),
  });

  const notesField = createField({
    name: 'notes',
    type: 'textarea',
    label: 'Notes',
    value: task?.notes || '',
    placeholder: 'Optional — page numbers, requirements, links…',
    maxlength: 500,
  });

  // Convenience: choosing a time with no date yet defaults the date to today.
  timeField.control.addEventListener('change', () => {
    if (timeField.value && !dateField.value) dateField.value = todayISO();
  });

  const form = createForm([
    titleField,
    subjectField,
    fieldRow([dateField, timeField]),
    priorityField,
    notesField,
  ]);

  let saved = null;
  let pendingDelete = false;

  function submit() {
    const input = form.values();
    const result = editing ? updateTask(task.id, input) : createTask(input);

    if (!result.ok) {
      form.setErrors(result.errors);
      return false; // keep the dialog open
    }

    saved = result.task;
    toast(editing ? 'Task updated.' : 'Task added.', { variant: 'ok' });
    return true;
  }

  const modal = createModal({
    title: editing ? 'Edit task' : 'Add task',
    description: editing
      ? 'Update what is due and when.'
      : 'Only the task itself is required — a due date and subject are optional.',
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
        label: editing ? 'Save changes' : 'Save task',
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
      await openDeleteTaskDialog(task);
      return null;
    }
    return saved;
  });
}

/** @returns {Promise<boolean>} true when the task was deleted */
export function openDeleteTaskDialog(task) {
  let deleted = false;

  const modal = createModal({
    title: 'Delete this task?',
    description: task.title,
    body: el('p.t-sm', {
      text: 'The task is permanently removed from this device. Its subject is not affected.',
    }),
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Delete task',
        variant: 'danger',
        value: 'delete',
        onClick: () => {
          deleted = deleteTask(task.id);
          toast(deleted ? 'Task deleted.' : 'That task no longer exists.', {
            variant: deleted ? 'ok' : 'error',
          });
        },
      },
    ],
  });

  return modal.open().then(() => deleted);
}
