/**
 * Subjects — Phase 2 (functional).
 *
 * Lists every saved subject, with create / detail / edit / delete flows.
 * Data comes from data/subjects.js; class counts come from data/timetable.js
 * through data/schedule.js. The view re-paints whenever either collection
 * changes, so edits made from the Timetable page show up here immediately.
 */

import { clear, el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { colorValue, listSubjects } from '../data/subjects.js';
import { countForSubject } from '../data/timetable.js';
import { subscribeSchedule } from '../data/schedule.js';
import { openDeleteSubjectDialog, openSubjectDialog } from '../features/subject-dialog.js';
import { openSubjectDetail } from '../features/subject-detail.js';
import { emptyState, pageHead } from './_shared.js';

/** Move focus to the page's primary action (used after a card disappears). */
function focusPrimaryAction() {
  document.querySelector('#main .page-head .btn--primary')?.focus({ preventScroll: true });
}

function metaItem(iconName, value) {
  if (!value) return null;
  return el('span.subject-card__meta-item', {}, [
    icon(iconName),
    el('span.u-truncate', { text: value }),
  ]);
}

function subjectCard(subject) {
  const classes = countForSubject(subject.id);

  const title = el('button.subject-card__title', {
    type: 'button',
    text: subject.name,
    'aria-label': `${subject.name} — open details`,
    on: { click: () => openSubjectDetail(subject) },
  });

  const editBtn = el('button.icon-btn', {
    type: 'button',
    'aria-label': `Edit ${subject.name}`,
    title: 'Edit',
    on: { click: () => openSubjectDialog(subject) },
  });
  editBtn.appendChild(icon('edit'));

  const deleteBtn = el('button.icon-btn', {
    type: 'button',
    'aria-label': `Delete ${subject.name}`,
    title: 'Delete',
    on: {
      click: async () => {
        const removed = await openDeleteSubjectDialog(subject);
        // The card that had focus is gone — park focus on a stable control.
        if (removed) focusPrimaryAction();
      },
    },
  });
  deleteBtn.appendChild(icon('trash'));

  return el(
    'article.subject-card',
    { style: { '--subject-color': colorValue(subject.color) } },
    [
      el('div.subject-card__head', {}, [
        title,
        el('div.subject-card__actions', {}, [editBtn, deleteBtn]),
      ]),

      el('div.subject-card__meta', {}, [
        metaItem('user', subject.teacher),
        metaItem('pin', subject.room),
        metaItem('calendar', `${classes} class${classes === 1 ? '' : 'es'} / week`),
      ]),

      subject.description
        ? el('p.t-sm.t-muted', {
            text: subject.description,
            style: {
              display: '-webkit-box',
              WebkitLineClamp: '2',
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            },
          })
        : null,

      subject.code || subject.resourceUrl
        ? el('div.subject-card__foot', {}, [
            subject.code ? el('span.subject-code', { text: subject.code }) : null,
            subject.resourceUrl
              ? el(
                  'a.chip',
                  {
                    href: subject.resourceUrl,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    style: { position: 'relative', zIndex: '1' },
                    'aria-label': `Open resource for ${subject.name} in a new tab`,
                  },
                  [icon('link', { size: 13 }), 'Resource']
                )
              : null,
          ])
        : null,
    ]
  );
}

function addButton({ block = false } = {}) {
  const btn = el(`button.btn.btn--primary${block ? '.btn--block' : ''}`, {
    type: 'button',
    on: { click: () => openSubjectDialog(null) },
  });
  btn.append(icon('plus', { class: 'btn__icon' }), 'Add subject');
  return btn;
}

export default {
  title: 'Subjects',

  render() {
    const host = el('div', { id: 'subjects-host' });

    function paint() {
      const subjects = listSubjects();
      clear(host);

      if (!subjects.length) {
        host.appendChild(
          emptyState({
            iconName: 'book',
            title: 'No subjects yet',
            text: 'Add your first subject to build your timetable. Only a name is required.',
            children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [addButton()]),
          })
        );
        return;
      }

      host.appendChild(
        el(
          'div.subject-grid',
          {},
          subjects.map((subject) => subjectCard(subject))
        )
      );
      host.appendChild(
        el('p.hint', { style: { marginTop: 'var(--sp-4)' } }, [
          `${subjects.length} subject${subjects.length === 1 ? '' : 's'} saved on this device.`,
        ])
      );
    }

    paint();
    host.__paint = paint;

    return el('section', {}, [
      pageHead({
        title: 'Subjects',
        description: 'Your courses, their teachers, rooms and colours.',
        actions: [addButton()],
      }),
      host,
    ]);
  },

  onMount(node) {
    const host = node.querySelector('#subjects-host');
    this._off = subscribeSchedule(() => host.__paint?.());
  },

  onUnmount() {
    this._off?.();
    this._off = null;
  },
};
