/**
 * Settings — the one fully functional feature in Stage 1.
 * Everything here reads from and writes to local storage immediately.
 */

import { el, uid } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { clearAll, isStorageAvailable, keys, read } from '../core/store.js';
import { confirmModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { APP } from '../config/app.config.js';
import { ROUTES } from '../config/routes.js';
import { subjects } from '../data/subjects.js';
import { timetable } from '../data/timetable.js';
import { tasks } from '../data/tasks.js';
import { notes } from '../data/notes.js';
import { exams } from '../data/exams.js';
import { attendance } from '../data/attendance.js';
import { goals } from '../data/goals.js';
import { pageHead, section } from './_shared.js';

const THEMES = [
  { value: 'system', label: 'System', icon: 'device' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'light', label: 'Light', icon: 'sun' },
];

function nameField() {
  const id = uid('display-name');
  const hintId = `${id}-hint`;

  const input = el('input.input', {
    id,
    type: 'text',
    name: 'displayName',
    value: settings.value('displayName'),
    placeholder: 'Your name',
    autocomplete: 'given-name',
    maxlength: '40',
    'aria-describedby': hintId,
    on: {
      input: (event) => settings.set({ displayName: event.target.value }),
    },
  });

  return el('div.field', {}, [
    el('label.label', { for: id, text: 'Display name' }),
    input,
    el('p.hint', {
      id: hintId,
      text: 'Used for the dashboard greeting. Stored on this device only; leave it blank to hide it.',
    }),
  ]);
}

function themeField() {
  const group = el('div.segmented', { role: 'group', 'aria-label': 'Theme' });
  const buttons = THEMES.map((option) =>
    el('button.segmented__btn', {
      type: 'button',
      text: option.label,
      'aria-pressed': String(settings.value('theme') === option.value),
      on: {
        click: () => {
          settings.set({ theme: option.value });
          buttons.forEach((btn, i) =>
            btn.setAttribute('aria-pressed', String(THEMES[i].value === option.value))
          );
        },
      },
    })
  );
  group.append(...buttons);

  return el('div.field', {}, [
    el('span.label', { text: 'Theme' }),
    group,
    el('p.hint', { text: 'StudentHub is dark-first. “System” follows your device setting.' }),
  ]);
}

function motionField() {
  const id = uid('motion');
  const input = el('input.switch__control', {
    id,
    type: 'checkbox',
    role: 'switch',
    checked: settings.value('motion') === 'reduced',
    on: {
      change: (event) =>
        settings.set({ motion: event.target.checked ? 'reduced' : 'auto' }),
    },
  });

  return el('div.field', {}, [
    el('label.switch', { for: id }, [
      el('span', {}, [
        el('span.label', { text: 'Reduce motion' }),
        el('span.hint', {
          style: { display: 'block' },
          text: 'Turns off page, modal and feedback animations.',
        }),
      ]),
      input,
    ]),
  ]);
}

/**
 * Approximate bytes StudentHub occupies, measured only through the public
 * store API (core/store.js remains the single module that touches
 * localStorage). Reported as an estimate because engines store strings
 * differently — it exists to warn before the ~5 MB browser limit bites.
 */
function approximateStorageUsed() {
  let bytes = 0;
  for (const key of keys()) {
    try {
      bytes += key.length + JSON.stringify(read(key, null) ?? '').length;
    } catch {
      /* an unreadable key contributes nothing to the estimate */
    }
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function weekStartField() {
  const id = uid('week-start');
  const select = el(
    'select.select',
    {
      id,
      on: { change: (event) => settings.set({ weekStartsOn: Number(event.target.value) }) },
    },
    [
      el('option', { value: '1', text: 'Monday' }),
      el('option', { value: '0', text: 'Sunday' }),
    ]
  );
  select.value = String(settings.value('weekStartsOn'));

  return el('div.field', {}, [
    el('label.label', { for: id, text: 'Week starts on' }),
    select,
    el('p.hint', { text: 'Sets the day order in the timetable and day selector.' }),
  ]);
}

/**
 * Attendance target (Phase 5, M7).
 *
 * A whole percentage from 0 to 100, where 0 means "no target — track only".
 * Rejected input never reaches storage: the stored value stays exactly as it
 * was and the field says why, rather than silently snapping to a number the
 * student did not choose.
 */
function attendanceTargetField() {
  const id = uid('attendance-target');
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const errorNode = el('p.error-text', { id: errorId, hidden: true });
  const hintNode = el('p.hint', { id: hintId, text: hintFor(settings.value('attendanceTarget')) });

  const input = el('input.input', {
    id,
    type: 'number',
    name: 'attendanceTarget',
    min: '0',
    max: '100',
    step: '1',
    inputmode: 'numeric',
    value: String(settings.value('attendanceTarget')),
    'aria-describedby': hintId,
    on: {
      input: (event) => commit(event.target.value),
      blur: () => {
        // Restore the stored value if the field was left in a rejected state.
        if (!errorNode.hidden) {
          input.value = String(settings.value('attendanceTarget'));
          setError('');
          hintNode.textContent = hintFor(settings.value('attendanceTarget'));
        }
      },
    },
  });

  function setError(message) {
    if (message) {
      errorNode.textContent = message;
      errorNode.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', `${hintId} ${errorId}`);
    } else {
      errorNode.textContent = '';
      errorNode.hidden = true;
      input.removeAttribute('aria-invalid');
      input.setAttribute('aria-describedby', hintId);
    }
  }

  function hintFor(target) {
    return Number(target) === 0
      ? 'No target: attendance is tracked without a goal. Use 0–100.'
      : `Used by the dashboard, the Attendance page and every subject. Use 0–100; 0 means no target.`;
  }

  function commit(raw) {
    const value = String(raw ?? '').trim();
    // Whole numbers only: "82.5% attendance" is not a target anyone sets.
    const valid = /^\d{1,3}$/.test(value) && Number(value) >= 0 && Number(value) <= 100;
    if (!valid) {
      setError('Enter a target between 0 and 100.');
      return;
    }
    setError('');
    settings.set({ attendanceTarget: Number(value) });
    hintNode.textContent = hintFor(Number(value));
  }

  return el('div.field', {}, [
    el('label.label', { for: id, text: 'Attendance target (%)' }),
    input,
    hintNode,
    errorNode,
  ]);
}

function dataCard() {
  const storedKeys = keys();
  const statusChip = isStorageAvailable()
    ? el('span.chip.chip--ok', { text: 'Local storage available' })
    : el('span.chip.chip--warn', { text: 'Local storage blocked — using memory only' });

  const clearBtn = el('button.btn.btn--danger', { type: 'button' }, [
    icon('trash', { class: 'btn__icon' }),
    'Clear all local data',
  ]);

  clearBtn.addEventListener('click', async () => {
    const ok = await confirmModal({
      title: 'Clear all StudentHub data?',
      description:
        'This permanently removes every StudentHub key from this browser, including your ' +
        'preferences. Data from other sites is untouched. This cannot be undone.',
      confirmLabel: 'Clear data',
      danger: true,
    });
    if (!ok) return;
    clearAll();
    settings.reset();
    toast('Local data cleared.', { variant: 'ok' });
    setTimeout(() => window.location.reload(), 600);
  });

  return el('div.card', {}, [
    el('div.card__head', {}, [
      el('h3.card__title', { text: 'Data' }),
      statusChip,
    ]),
    el('p.t-sm', {
      text:
        `StudentHub stores everything on this device under the “${APP.storageNamespace}.v${APP.storageVersion}.” ` +
        `key prefix. There is no account, no server and no tracking. Keys in use: ${storedKeys.length || 0}.`,
    }),
    el('div.list', { style: { marginTop: 'var(--sp-3)' } }, [
      el('div.list__row', { style: { paddingInline: '0' } }, [
        el('span.t-sm.u-grow', { text: 'Subjects saved' }),
        el('span.t-sm.t-mono.t-muted', { text: String(subjects.count()) }),
      ]),
      el('div.list__row', { style: { paddingInline: '0' } }, [
        el('span.t-sm.u-grow', { text: 'Timetable classes saved' }),
        el('span.t-sm.t-mono.t-muted', { text: String(timetable.count()) }),
      ]),
      el('div.list__row', { style: { paddingInline: '0' } }, [
        el('span.t-sm.u-grow', { text: 'Tasks saved' }),
        el('span.t-sm.t-mono.t-muted', { text: String(tasks.count()) }),
      ]),
      el('div.list__row', { style: { paddingInline: '0' } }, [
        el('span.t-sm.u-grow', { text: 'Notes saved' }),
        el('span.t-sm.t-mono.t-muted', { text: String(notes.count()) }),
      ]),
      el('div.list__row', { style: { paddingInline: '0' } }, [
        el('span.t-sm.u-grow', { text: 'Exams saved' }),
        el('span.t-sm.t-mono.t-muted', { text: String(exams.count()) }),
      ]),
      el('div.list__row', { style: { paddingInline: '0' } }, [
        el('span.t-sm.u-grow', { text: 'Attendance records saved' }),
        el('span.t-sm.t-mono.t-muted', { text: String(attendance.count()) }),
      ]),
      el('div.list__row', { style: { paddingInline: '0' } }, [
        el('span.t-sm.u-grow', { text: 'Goals saved' }),
        el('span.t-sm.t-mono.t-muted', { text: String(goals.count()) }),
      ]),
      el('div.list__row', { style: { paddingInline: '0' } }, [
        el('span.t-sm.u-grow', { text: 'Approximate storage used' }),
        el('span.t-sm.t-mono.t-muted', { text: approximateStorageUsed() }),
      ]),
    ]),
    el('div', { style: { marginTop: 'var(--sp-4)' } }, [clearBtn]),
  ]);
}

function aboutCard() {
  const rows = [
    ['Version', APP.version],
    ['Stage', APP.stage],
    ['Routes registered', String(ROUTES.length)],
    ['Backend', 'None — fully static'],
  ];

  return el('div.card.card--flush', {}, [
    el('div', { style: { padding: 'var(--sp-5) var(--sp-5) var(--sp-3)' } }, [
      el('h3.card__title', { text: 'About' }),
    ]),
    el(
      'div.list',
      {},
      rows.map(([label, value]) =>
        el('div.list__row', {}, [
          el('span.t-sm.u-grow', { text: label }),
          el('span.t-sm.t-mono.t-muted', { text: value }),
        ])
      )
    ),
    el('div.list', {}, [
      el('a.list__row.list__row--interactive', { href: '#/styleguide' }, [
        el('span.u-grow', {}, [
          el('span.t-sm', { text: 'Design system reference' }),
          el('span.hint', {
            style: { display: 'block' },
            text: 'Live catalogue of tokens and components',
          }),
        ]),
        icon('palette', { class: 'navlink__icon', size: 18 }),
      ]),
    ]),
  ]);
}

export default {
  title: 'Settings',

  render() {
    return el('section', {}, [
      pageHead({
        title: 'Settings',
        description: 'Preferences are saved to this device as you change them.',
      }),

      section('Profile', el('div.card', {}, [nameField()])),
      section('Appearance', el('div.card', {}, [themeField(), motionField()])),
      section('Study', el('div.card', {}, [weekStartField(), attendanceTargetField()])),
      section('Storage', dataCard()),
      section('Application', aboutCard()),
    ]);
  },
};
