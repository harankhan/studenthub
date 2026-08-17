/**
 * Note dialogs (Phase 4, M3) — currently the delete confirmation, built on
 * ui/modal.js so it matches the subject, class and task confirmations exactly.
 */

import { el } from '../core/dom.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { deleteNote, displayTitle, snippet } from '../data/notes.js';

/**
 * @param {object} note
 * @returns {Promise<boolean>} true when the note was deleted
 */
export function openDeleteNoteDialog(note) {
  const title = displayTitle(note);
  const preview = snippet(note, 90);
  let deleted = false;

  const modal = createModal({
    title: 'Delete this note?',
    description: title,
    body: el('div.u-stack', { style: { gap: 'var(--sp-3)' } }, [
      el('p.t-sm', {
        text: 'The note is permanently removed from this device. Its subject is not affected.',
      }),
      preview ? el('p.hint', { text: `“${preview}”` }) : null,
    ]),
    actions: [
      { label: 'Cancel', variant: 'ghost', value: 'cancel' },
      {
        label: 'Delete note',
        variant: 'danger',
        value: 'delete',
        onClick: () => {
          const result = deleteNote(note.id);
          deleted = result.ok;
          if (!deleted) {
            toast('That note no longer exists.', { variant: 'error' });
          } else if (result.persisted === false) {
            toast('Deleted, but the change could not be saved to storage.', {
              variant: 'error',
            });
          } else {
            toast('Note deleted.', { variant: 'ok' });
          }
        },
      },
    ],
  });

  return modal.open().then(() => deleted);
}
