/**
 * Attendance — Phase 5, M4.
 *
 * Three sections, in the order a student needs them:
 *   1. Today   — the day's timetable classes, marked in one tap
 *   2. Summary — overall percentage, target state and the guidance line
 *   3. History — per-subject breakdown and every record, editable
 *
 * Deep link: #/attendance?date=YYYY-MM-DD opens a specific day.
 * All arithmetic and copy come from data/attendance.js — this view renders.
 */

import { clear, el } from '../core/dom.js';
import {
  addDaysISO,
  compareDate,
  dayKeyForDate,
  dayLabel,
  formatDueLabel,
  formatMonthLabel,
  isValidDate,
  monthKey,
  todayISO,
} from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { colorValue, getSubject, hasSubjects, listSubjects, subjects } from '../data/subjects.js';
import { entriesForDay, timetable } from '../data/timetable.js';
import {
  attendance,
  historyByDate,
  monthsWithRecords,
  overallStats,
  recordForSession,
  recordsForDate,
  statsBySubject,
  statusLabel,
  timetableSessionKey,
  upsertSession,
} from '../data/attendance.js';
import { settings } from '../core/settings.js';
import { attendanceRow } from '../features/attendance-marker.js';
import {
  openDeleteRecordDialog,
  openEditRecordDialog,
  openLogClassDialog,
  openSessionDialog,
} from '../features/attendance-dialog.js';
import { toast } from '../ui/toast.js';
import { emptyState, pageHead } from './_shared.js';

/** View state kept while the app is open. */
let state = { date: '', historySubject: '', historyMonth: '' };

let announceTimer = null;
function announce(message, delay = 150) {
  const region = document.querySelector('#route-announcer');
  if (!region) return;
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => {
    region.textContent = message;
  }, delay);
}

const target = () => Number(settings.value('attendanceTarget'));

/* ---------------------------------------------------------------------------
   Sessions for a day = timetable classes + anything logged manually
   --------------------------------------------------------------------------- */

function sessionsForDate(date) {
  const dayKey = dayKeyForDate(date);
  const scheduled = (dayKey ? entriesForDay(dayKey) : []).map((entry) => ({
    subjectId: entry.subjectId,
    entryId: entry.id,
    sessionKey: timetableSessionKey(date, entry.id),
    startTime: entry.startTime,
    endTime: entry.endTime,
    room: entry.room || getSubject(entry.subjectId)?.room || '',
    adHoc: false,
  }));

  const adHoc = recordsForDate(date)
    .filter((record) => !record.entryId)
    .map((record) => ({
      subjectId: record.subjectId,
      entryId: '',
      sessionKey: record.sessionKey,
      startTime: '',
      endTime: '',
      room: getSubject(record.subjectId)?.room || '',
      adHoc: true,
    }));

  return [...scheduled, ...adHoc];
}

/* ---------------------------------------------------------------------------
   Today section
   --------------------------------------------------------------------------- */

function dateBar(date, repaint) {
  const today = todayISO();
  const isFuture = compareDate(addDaysISO(date, 1), today) > 0;

  const prev = el('button.icon-btn', {
    type: 'button',
    'aria-label': 'Previous day',
    title: 'Previous day',
    on: {
      click: () => {
        state = { ...state, date: addDaysISO(date, -1) };
        repaint({ announceDay: true });
      },
    },
  });
  prev.appendChild(icon('chevronLeft'));

  const next = el('button.icon-btn', {
    type: 'button',
    'aria-label': 'Next day',
    title: isFuture ? 'You can only mark classes up to today' : 'Next day',
    disabled: isFuture,
    on: {
      click: () => {
        if (isFuture) return;
        state = { ...state, date: addDaysISO(date, 1) };
        repaint({ announceDay: true });
      },
    },
  });
  next.appendChild(icon('chevronRight'));

  const picker = el('input.input.att-date__input', {
    id: 'att-date',
    type: 'date',
    value: date,
    max: today,
    'aria-label': 'Date to mark',
    on: {
      change: (event) => {
        const value = event.target.value;
        if (!isValidDate(value)) return;
        if (compareDate(value, today) > 0) {
          toast('You can only mark classes up to today.', { variant: 'error' });
          event.target.value = state.date;
          return;
        }
        state = { ...state, date: value };
        repaint({ announceDay: true });
      },
    },
  });

  const jumpToday = el('button.btn.btn--ghost.btn--sm', {
    type: 'button',
    text: 'Today',
    disabled: date === today,
    on: {
      click: () => {
        state = { ...state, date: today };
        repaint({ announceDay: true });
      },
    },
  });

  // "Monday / Today" duplicates the Today button beside it; show the relative
  // label only when the date is not today.
  const relative = date === today ? date : formatDueLabel(date) || date;

  return el('div.att-date', {}, [
    prev,
    el('div.att-date__label', {}, [
      el('p.att-date__day', { text: dayKeyForDate(date) ? dayLabel(dayKeyForDate(date)) : '' }),
      el('p.att-date__meta', { text: relative }),
    ]),
    next,
    picker,
    jumpToday,
  ]);
}

function todaySection(date, repaint) {
  const sessions = sessionsForDate(date);
  const unmarked = sessions.filter((s) => !recordForSession(s.sessionKey));

  const logBtn = el('button.btn.btn--secondary.btn--sm', {
    type: 'button',
    on: {
      click: async () => {
        const created = await openLogClassDialog({ date });
        if (created) repaint();
      },
    },
  });
  logBtn.append(icon('plus', { class: 'btn__icon' }), 'Log a class');

  const actions = [logBtn];

  if (unmarked.length >= 2) {
    const allBtn = el('button.btn.btn--primary.btn--sm', {
      type: 'button',
      text: `Mark all present (${unmarked.length})`,
      on: {
        click: () => {
          let failed = 0;
          for (const session of unmarked) {
            const result = upsertSession({
              subjectId: session.subjectId,
              date,
              entryId: session.entryId,
              status: 'present',
            });
            if (!result.ok || result.persisted === false) failed += 1;
          }
          if (failed) {
            toast('Some classes could not be saved to storage.', { variant: 'error' });
          } else {
            toast(`Marked ${unmarked.length} classes present.`, { variant: 'ok' });
          }
          announce(`Marked ${unmarked.length} classes present.`, 0);
          repaint();
        },
      },
    });
    actions.unshift(allBtn);
  }

  const onMore = async (session, record) => {
    const outcome = await openSessionDialog({ session, record, date });
    if (outcome) repaint();
  };

  const body = sessions.length
    ? el(
        'div.att-list',
        {},
        sessions.map((session) =>
          attendanceRow(session, {
            date,
            onChange: ({ action, status }) => {
              const subject = getSubject(session.subjectId);
              announce(
                action === 'cleared'
                  ? `${subject?.name || 'Class'} un-marked.`
                  : `${subject?.name || 'Class'} marked ${statusLabel(status).toLowerCase()}.`,
                0
              );
              repaint();
            },
            onMore,
          })
        )
      )
    : emptyState({
        iconName: 'calendar',
        title: hasSubjects() ? 'No classes scheduled' : 'No subjects yet',
        text: hasSubjects()
          ? 'Nothing is on your timetable for this day. You can still log a class that happened.'
          : 'Create a subject and a timetable first, then mark attendance here.',
        children: hasSubjects()
          ? null
          : el('div', { style: { marginTop: 'var(--sp-2)' } }, [
              el('a.btn.btn--primary', { href: '#/subjects' }, [
                icon('book', { class: 'btn__icon' }),
                'Go to Subjects',
              ]),
            ]),
      });

  return el('section.section', {}, [
    el('div.section__head', {}, [
      el('h2.t-eyebrow', { text: 'Mark attendance' }),
      el('span.hint', { text: `${sessions.length - unmarked.length}/${sessions.length} marked` }),
    ]),
    dateBar(date, repaint),
    body,
    el('div.att-actions', {}, actions),
  ]);
}

/* ---------------------------------------------------------------------------
   Summary + per-subject breakdown
   --------------------------------------------------------------------------- */

const STATE_CHIP = {
  ontrack: { cls: '.chip--ok', text: 'On track' },
  below: { cls: '.chip--warn', text: 'Below target' },
  notarget: { cls: '', text: 'No target' },
  nodata: { cls: '', text: 'No data' },
};

function summarySection() {
  const stats = overallStats(target());
  const chip = STATE_CHIP[stats.state];

  return el('section.section', {}, [
    el('div.section__head', {}, [el('h2.t-eyebrow', { text: 'Overall' })]),
    el('div.att-summary', {}, [
      el('div.att-summary__head', {}, [
        el('p.att-summary__value', {
          text: stats.percent === null ? '—' : `${stats.percent}%`,
          'aria-label':
            stats.percent === null ? 'Attendance: no data yet' : `Attendance ${stats.percent} percent`,
        }),
        el(`span.chip${chip.cls}`, { text: chip.text }),
      ]),
      el('div.progress', {
        role: 'progressbar',
        'aria-valuenow': String(stats.percent ?? 0),
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-label': 'Overall attendance',
      }, [el('div.progress__bar', { style: { width: `${stats.percent ?? 0}%` } })]),
      el('p.att-summary__counts', {
        text: `${stats.present} attended · ${stats.absent} missed · ${stats.held} counted`,
      }),
      el('p.att-summary__guidance', { text: stats.guidance }),
      stats.excused || stats.cancelled
        ? el('p.hint', {
            text: `${stats.excused} excused · ${stats.cancelled} cancelled (excluded from the percentage)`,
          })
        : null,
    ]),
  ]);
}

function subjectBreakdown() {
  const rows = statsBySubject(target());
  if (!rows.length) return null;

  return el('section.section', {}, [
    el('div.section__head', {}, [el('h2.t-eyebrow', { text: 'By subject' })]),
    el(
      'div.att-subjects',
      {},
      rows
        .map((row) => ({ ...row, subject: getSubject(row.subjectId) }))
        .sort((a, b) => (a.subject?.name || '').localeCompare(b.subject?.name || ''))
        .map((row) =>
          el(
            'article.att-subject',
            { style: { '--subject-color': colorValue(row.subject?.color) } },
            [
              el('div.att-subject__head', {}, [
                el('p.att-subject__name', { text: row.subject?.name || 'Unlinked subject' }),
                el('p.att-subject__value', {
                  text: row.percent === null ? '—' : `${row.percent}%`,
                }),
              ]),
              el('div.progress', {
                role: 'progressbar',
                'aria-valuenow': String(row.percent ?? 0),
                'aria-valuemin': '0',
                'aria-valuemax': '100',
                'aria-label': `${row.subject?.name || 'Subject'} attendance`,
              }, [el('div.progress__bar', { style: { width: `${row.percent ?? 0}%` } })]),
              el('p.att-subject__meta', {
                text: `${row.present}/${row.held} attended`,
              }),
              el('p.att-subject__guidance', { text: row.guidance }),
            ]
          )
        )
    ),
  ]);
}

/* ---------------------------------------------------------------------------
   History
   --------------------------------------------------------------------------- */

function historySection(repaint) {
  const months = monthsWithRecords();
  const withRecords = new Set(statsBySubject(target()).map((row) => row.subjectId));
  const subjectList = listSubjects().filter((subject) => withRecords.has(subject.id));

  const subjectSelect = el(
    'select.select',
    {
      id: 'att-history-subject',
      'aria-label': 'Filter history by subject',
      on: {
        change: (event) => {
          state = { ...state, historySubject: event.target.value };
          repaint({ announceHistory: true });
        },
      },
    },
    [
      el('option', { value: '', text: 'All subjects' }),
      ...subjectList.map((subject) =>
        el('option', { value: subject.id, text: subject.code || subject.name })
      ),
    ]
  );
  subjectSelect.value = subjectList.some((s) => s.id === state.historySubject) ? state.historySubject : '';

  const monthSelect = el(
    'select.select',
    {
      id: 'att-history-month',
      'aria-label': 'Filter history by month',
      on: {
        change: (event) => {
          state = { ...state, historyMonth: event.target.value };
          repaint({ announceHistory: true });
        },
      },
    },
    [
      el('option', { value: '', text: 'All months' }),
      ...months.map((key) => el('option', { value: key, text: formatMonthLabel(key) })),
    ]
  );
  monthSelect.value = months.includes(state.historyMonth) ? state.historyMonth : '';

  const groups = historyByDate({
    subjectId: subjectSelect.value,
    month: monthSelect.value,
  });

  const body = groups.length
    ? el(
        'div.att-history',
        {},
        groups.map((group) =>
          el('section.att-history__day', {}, [
            el('p.att-history__date', {
              text: `${formatDueLabel(group.date) || group.date} · ${group.date}`,
            }),
            el(
              'div.list',
              {},
              group.records.map((record) => {
                const subject = getSubject(record.subjectId);
                const edit = el('button.icon-btn', {
                  type: 'button',
                  'aria-label': `Edit ${subject?.name || 'record'} on ${record.date}`,
                  title: 'Edit',
                  on: {
                    click: async () => {
                      const outcome = await openEditRecordDialog(record);
                      if (outcome) repaint();
                    },
                  },
                });
                edit.appendChild(icon('edit'));

                const remove = el('button.icon-btn', {
                  type: 'button',
                  'aria-label': `Delete ${subject?.name || 'record'} on ${record.date}`,
                  title: 'Delete',
                  on: {
                    click: async () => {
                      const deleted = await openDeleteRecordDialog(record);
                      if (deleted) repaint();
                    },
                  },
                });
                remove.appendChild(icon('trash'));

                return el('div.list__row.att-history__row', {}, [
                  el('span.subject-dot', {
                    style: { '--subject-color': colorValue(subject?.color) },
                    'aria-hidden': 'true',
                  }),
                  el('span.u-grow.u-truncate', { text: subject?.name || 'Unlinked subject' }),
                  el(`span.chip.att-chip--${record.status}`, { text: statusLabel(record.status) }),
                  el('div.u-row', { style: { gap: 'var(--sp-1)' } }, [edit, remove]),
                ]);
              })
            ),
          ])
        )
      )
    : emptyState({
        iconName: 'presence',
        title: 'No records in this view',
        text: 'Mark a class above, or clear the filters to see everything you have recorded.',
      });

  return el('section.section', {}, [
    el('div.section__head', {}, [el('h2.t-eyebrow', { text: 'History' })]),
    el('div.att-history__controls', {}, [subjectSelect, monthSelect]),
    body,
  ]);
}

/* ---------------------------------------------------------------------------
   View
   --------------------------------------------------------------------------- */

export default {
  title: 'Attendance',

  render(ctx) {
    const today = todayISO();
    const requested = ctx?.query?.get?.('date') || '';

    if (requested) {
      // An explicit ?date= is honoured when it is a real, non-future day.
      // Anything else (malformed, or in the future) falls back to today rather
      // than silently leaving the user on a previously remembered day.
      const usable = isValidDate(requested) && compareDate(requested, today) <= 0;
      state = { ...state, date: usable ? requested : today };
    } else if (!isValidDate(state.date) || compareDate(state.date, today) > 0) {
      state = { ...state, date: today };
    }

    const host = el('div.attendance-host', { id: 'attendance-host' });

    function paint(options = {}) {
      clear(host);

      if (!hasSubjects() && !attendance.count()) {
        host.appendChild(
          emptyState({
            iconName: 'presence',
            title: 'Nothing to track yet',
            text: 'Attendance is recorded per subject. Create your subjects and timetable, then mark classes here in one tap.',
            children: el('div.u-row', { style: { marginTop: 'var(--sp-2)', flexWrap: 'wrap' } }, [
              el('a.btn.btn--primary', { href: '#/subjects' }, [
                icon('book', { class: 'btn__icon' }),
                'Go to Subjects',
              ]),
              el('a.btn.btn--ghost', { href: '#/timetable' }, [
                icon('calendar', { class: 'btn__icon' }),
                'Timetable',
              ]),
            ]),
          })
        );
        return;
      }

      host.append(todaySection(state.date, paint), summarySection());
      const breakdown = subjectBreakdown();
      if (breakdown) host.appendChild(breakdown);
      host.appendChild(historySection(paint));

      if (options.announceDay) {
        const count = sessionsForDate(state.date).length;
        announce(
          `${formatDueLabel(state.date) || state.date}: ${count} ${count === 1 ? 'class' : 'classes'}.`
        );
      }
      if (options.announceHistory) {
        const groups = historyByDate({
          subjectId: state.historySubject,
          month: state.historyMonth,
        });
        announce(`History: ${groups.length} ${groups.length === 1 ? 'day' : 'days'} shown.`);
      }
    }

    paint();
    host.__paint = paint;

    return el('section', {}, [
      pageHead({
        title: 'Attendance',
        description: 'Mark each class in one tap and see where you stand against your target.',
      }),
      host,
    ]);
  },

  onMount(node) {
    const host = node.querySelector('#attendance-host');
    const repaint = () => host.__paint?.();
    this._offAttendance = attendance.subscribe(repaint);
    this._offSubjects = subjects.subscribe(repaint);
    this._offTimetable = timetable.subscribe(repaint);
    this._offSettings = settings.subscribe((_, changed) => {
      if (changed.includes('attendanceTarget')) repaint();
    });
  },

  onUnmount() {
    this._offAttendance?.();
    this._offSubjects?.();
    this._offTimetable?.();
    this._offSettings?.();
    this._offAttendance = null;
    this._offSubjects = null;
    this._offTimetable = null;
    this._offSettings = null;
  },
};
