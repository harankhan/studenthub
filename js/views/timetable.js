/**
 * Timetable — Phase 2 (functional).
 *
 * Mobile / tablet: a day selector plus a vertical list of that day's classes.
 * Desktop (>= 1024px): a real weekly grid positioned on a 15-minute lattice.
 * Both read the same records from data/timetable.js.
 */

import { clear, el } from '../core/dom.js';
import {
  dayLabel,
  formatDuration,
  formatRange,
  minutesNow,
  orderedDays,
  todayKey,
  toMinutes,
} from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { hasSubjects } from '../data/subjects.js';
import { hasEntries, listEntries } from '../data/timetable.js';
import { decorate, decoratedForDay, subscribeSchedule } from '../data/schedule.js';
import { openClassDialog, openDeleteClassDialog } from '../features/class-dialog.js';
import { emptyState, pageHead } from './_shared.js';

const DESKTOP = '(min-width: 1024px)';
const SLOT = 15; // minutes per grid row
const DEFAULT_START = 8 * 60; // 08:00
const DEFAULT_END = 17 * 60; // 17:00

let selectedDay = null; // remembered while the app stays open

/* ---------------------------------------------------------------------------
   Mobile: day chips + list
   --------------------------------------------------------------------------- */

function dayChips(onSelect) {
  const today = todayKey();
  const days = orderedDays();

  const chips = days.map((day) => {
    const count = decoratedForDay(day.key).length;
    const selected = day.key === selectedDay;
    return el(
      `button.daychip${day.key === today ? '.daychip--today' : ''}`,
      {
        type: 'button',
        role: 'tab',
        id: `daytab-${day.key}`,
        'aria-selected': String(selected),
        'aria-controls': 'day-panel',
        tabindex: selected ? '0' : '-1',
        'data-day': day.key,
        on: { click: () => onSelect(day.key) },
      },
      [
        el('span', { text: day.short }),
        el('span.daychip__count', {
          text: count ? `${count}` : '–',
          'aria-label': count ? `${count} classes` : 'no classes',
        }),
      ]
    );
  });

  const strip = el('div.dayselect', { role: 'tablist', 'aria-label': 'Day of the week' }, chips);

  // Roving tabindex + arrow-key navigation, as expected of a tablist.
  strip.addEventListener('keydown', (event) => {
    const keys = { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const index = days.findIndex((day) => day.key === selectedDay);
    let nextIndex;
    if (keys[event.key] === 'first') nextIndex = 0;
    else if (keys[event.key] === 'last') nextIndex = days.length - 1;
    else nextIndex = (index + keys[event.key] + days.length) % days.length;
    onSelect(days[nextIndex].key);
    strip.querySelector(`[data-day="${days[nextIndex].key}"]`)?.focus();
  });

  return strip;
}

/** Bring the selected day into view in the horizontally scrolling strip. */
function revealSelected(strip) {
  const chip = strip.querySelector('.daychip[aria-selected="true"]');
  if (!chip || !chip.scrollIntoView) return;
  chip.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'auto' });
}

/** Update the strip in place so focus and scroll position survive. */
function syncChips(strip) {
  for (const chip of strip.querySelectorAll('.daychip')) {
    const selected = chip.dataset.day === selectedDay;
    chip.setAttribute('aria-selected', String(selected));
    chip.tabIndex = selected ? 0 : -1;
    const count = decoratedForDay(chip.dataset.day).length;
    const counter = chip.querySelector('.daychip__count');
    counter.textContent = count ? `${count}` : '–';
    counter.setAttribute('aria-label', count ? `${count} classes` : 'no classes');
  }
}

function classCard(entry, { isNow = false } = {}) {
  const editBtn = el('button.icon-btn', {
    type: 'button',
    'aria-label': `Edit ${entry.subjectName} at ${entry.startTime}`,
    title: 'Edit',
    on: { click: () => openClassDialog({ entry }) },
  });
  editBtn.appendChild(icon('edit'));

  const deleteBtn = el('button.icon-btn', {
    type: 'button',
    'aria-label': `Delete ${entry.subjectName} at ${entry.startTime}`,
    title: 'Delete',
    on: {
      click: async () => {
        const removed = await openDeleteClassDialog(entry);
        if (removed) {
          document
            .querySelector('#main .page-head .btn--primary')
            ?.focus({ preventScroll: true });
        }
      },
    },
  });
  deleteBtn.appendChild(icon('trash'));

  const meta = [entry.displayRoom, entry.displayTeacher].filter(Boolean).join(' · ');

  return el(
    `article.class-card${isNow ? '.class-card--now' : ''}`,
    { style: { '--subject-color': entry.accent } },
    [
      el('div.class-card__time', {}, [
        entry.startTime,
        el('span', { text: entry.endTime }),
      ]),
      el('div.class-card__body', {}, [
        el('p.class-card__subject', {}, [
          entry.subjectName,
          isNow ? el('span.chip.chip--accent', { text: 'Now', style: { marginLeft: 'var(--sp-2)' } }) : null,
        ]),
        el('p.class-card__meta', {
          text: [meta, formatDuration(entry.startTime, entry.endTime)]
            .filter(Boolean)
            .join(' · '),
        }),
        entry.isOrphan
          ? el('p.class-card__meta', {
              text: 'This class points at a subject that no longer exists — edit it to relink.',
              style: { color: 'var(--warn)' },
            })
          : null,
        entry.notes ? el('p.class-card__notes', { text: entry.notes }) : null,
      ]),
      el('div.class-card__actions', {}, [editBtn, deleteBtn]),
    ]
  );
}

function dayPanel(day) {
  const entries = decoratedForDay(day);
  const isToday = day === todayKey();
  const now = minutesNow();

  if (!entries.length) {
    return el('div.dayview', {
      id: 'day-panel',
      role: 'tabpanel',
      tabindex: '-1',
      'aria-labelledby': `daytab-${day}`,
    }, [
      emptyState({
        iconName: 'calendar',
        title: `Nothing on ${dayLabel(day)}`,
        text: 'No classes are scheduled for this day yet.',
        children: el('div', { style: { marginTop: 'var(--sp-2)' } }, [
          addClassButton({ day }),
        ]),
      }),
    ]);
  }

  return el('div.dayview', {
    id: 'day-panel',
    role: 'tabpanel',
    tabindex: '-1',
    'aria-labelledby': `daytab-${day}`,
  }, [
    el(
      'div.class-list',
      {},
      entries.map((entry) =>
        classCard(entry, {
          isNow:
            isToday && toMinutes(entry.startTime) <= now && toMinutes(entry.endTime) > now,
        })
      )
    ),
  ]);
}

/* ---------------------------------------------------------------------------
   Desktop: weekly grid
   --------------------------------------------------------------------------- */

function weekGrid() {
  const days = orderedDays();
  const entries = listEntries().map(decorate);
  const today = todayKey();

  const starts = entries.map((e) => toMinutes(e.startTime));
  const ends = entries.map((e) => toMinutes(e.endTime));
  const rangeStart = Math.min(DEFAULT_START, ...(starts.length ? starts : [DEFAULT_START]));
  const rangeEnd = Math.max(DEFAULT_END, ...(ends.length ? ends : [DEFAULT_END]));

  const gridStart = Math.floor(rangeStart / 60) * 60;
  const gridEnd = Math.ceil(rangeEnd / 60) * 60;
  const rows = Math.max(1, (gridEnd - gridStart) / SLOT);
  const rowTemplate = `repeat(${rows}, var(--slot-h))`;

  const grid = el('div.weekgrid', {
    style: { '--day-count': String(days.length) },
    'aria-label': 'Weekly timetable',
  });

  grid.appendChild(el('div.weekgrid__corner', { 'aria-hidden': 'true' }));
  for (const day of days) {
    grid.appendChild(
      el(`div.weekgrid__dayhead${day.key === today ? '.weekgrid__dayhead--today' : ''}`, {
        text: day.short,
      })
    );
  }

  // Hour axis
  const hours = el('div.weekgrid__hours', { style: { gridTemplateRows: rowTemplate } });
  for (let minute = gridStart; minute < gridEnd; minute += 60) {
    const row = (minute - gridStart) / SLOT + 1;
    hours.appendChild(
      el('div.weekgrid__hour', {
        style: { gridRow: `${row} / span 4` },
        text: `${String(Math.floor(minute / 60)).padStart(2, '0')}:00`,
      })
    );
  }
  grid.appendChild(hours);

  // Day columns
  for (const day of days) {
    const column = el(
      `div.weekgrid__col${day.key === today ? '.weekgrid__col--today' : ''}`,
      { style: { gridTemplateRows: rowTemplate } }
    );

    for (let minute = gridStart; minute < gridEnd; minute += 30) {
      const row = (minute - gridStart) / SLOT + 1;
      const isHour = minute % 60 === 0;
      column.appendChild(
        el(`div.weekgrid__rule${isHour ? '' : '.weekgrid__rule--half'}`, {
          style: { gridRow: `${row} / span ${30 / SLOT}` },
          'aria-hidden': 'true',
        })
      );
    }

    for (const entry of entries.filter((e) => e.day === day.key)) {
      const start = toMinutes(entry.startTime);
      const end = toMinutes(entry.endTime);
      const row = Math.max(1, Math.round((start - gridStart) / SLOT) + 1);
      const span = Math.max(2, Math.round((end - start) / SLOT));
      const compact = end - start < 45;

      const button = el(
        `button.weekgrid__entry${compact ? '.weekgrid__entry--compact' : ''}`,
        {
          type: 'button',
          style: {
            gridRow: `${row} / span ${span}`,
            '--subject-color': entry.accent,
          },
          'aria-label': `${entry.subjectName}, ${dayLabel(entry.day)} ${formatRange(entry.startTime, entry.endTime)}${entry.displayRoom ? `, ${entry.displayRoom}` : ''} — edit`,
          on: { click: () => openClassDialog({ entry }) },
        },
        [
          el('strong', { text: entry.subjectCode || entry.subjectName }),
          el('span', { text: entry.startTime }),
          !compact && entry.displayRoom
            ? el('span', { text: entry.displayRoom, style: { fontFamily: 'var(--font-sans)' } })
            : null,
        ]
      );

      column.appendChild(button);
    }

    grid.appendChild(column);
  }

  return grid;
}

/* ---------------------------------------------------------------------------
   Shared bits
   --------------------------------------------------------------------------- */

function addClassButton({ day = null, block = false } = {}) {
  const btn = el(`button.btn.btn--primary${block ? '.btn--block' : ''}`, {
    type: 'button',
    on: { click: () => openClassDialog({ defaultDay: day || selectedDay }) },
  });
  btn.append(icon('plus', { class: 'btn__icon' }), 'Add class');
  return btn;
}

export default {
  title: 'Timetable',

  render() {
    if (!selectedDay) selectedDay = todayKey();
    const host = el('div', { id: 'timetable-host' });
    const desktop = window.matchMedia(DESKTOP);

    function paint() {
      clear(host);

      if (!hasEntries()) {
        host.appendChild(
          emptyState({
            iconName: 'calendar',
            title: 'No classes scheduled',
            text: hasSubjects()
              ? 'Add your first class to start building the week. Classes link to a subject, so rooms and teachers fill themselves in.'
              : 'Create a subject first, then add classes to your week.',
            children: el('div.u-row', { style: { marginTop: 'var(--sp-2)', flexWrap: 'wrap' } }, [
              hasSubjects()
                ? addClassButton()
                : el('a.btn.btn--primary', { href: '#/subjects' }, [
                    icon('book', { class: 'btn__icon' }),
                    'Go to Subjects',
                  ]),
            ]),
          })
        );
        return;
      }

      if (desktop.matches) {
        host.appendChild(weekGrid());
        host.appendChild(
          el('p.hint', { style: { marginTop: 'var(--sp-3)' } }, [
            'Select a class to edit or delete it.',
          ])
        );
        return;
      }

      const strip = dayChips((day) => {
        if (day === selectedDay) return;
        selectedDay = day;
        syncChips(strip);
        revealSelected(strip);
        panelHost.replaceChildren(dayPanel(selectedDay));
      });
      const panelHost = el('div', { style: { marginTop: 'var(--sp-4)' } }, [
        dayPanel(selectedDay),
      ]);
      host.append(strip, panelHost);
      // The strip scrolls horizontally: make sure today is not hidden off-screen.
      requestAnimationFrame(() => revealSelected(strip));
    }

    paint();
    host.__paint = paint;
    host.__desktop = desktop;

    return el('section', {}, [
      pageHead({
        title: 'Timetable',
        description: 'Your weekly class schedule, stored on this device.',
        actions: [addClassButton()],
      }),
      host,
    ]);
  },

  onMount(node) {
    const host = node.querySelector('#timetable-host');
    const repaint = () => host.__paint?.();
    this._off = subscribeSchedule(repaint);
    this._mq = host.__desktop;
    this._mqHandler = repaint;
    this._mq.addEventListener('change', repaint);
  },

  onUnmount() {
    this._off?.();
    this._mq?.removeEventListener('change', this._mqHandler);
    this._off = null;
    this._mq = null;
  },
};
