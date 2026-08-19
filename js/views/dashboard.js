/**
 * Dashboard — reads live timetable data (Phase 2).
 *
 * Everything on this page comes from the same source of truth the Subjects
 * and Timetable pages use (data/schedule.js). Sections belonging to unbuilt
 * modules still show honest empty states.
 */

import { clear, el } from '../core/dom.js';
import { dayLabel, formatRange, minutesNow, todayKey, toMinutes } from '../core/datetime.js';
import { icon } from '../core/icons.js';
import { greeting, settings } from '../core/settings.js';
import { getSubject, hasSubjects } from '../data/subjects.js';
import { nextClass, subscribeSchedule, todaysClasses } from '../data/schedule.js';
import { dueTodayCount, hasTasks, tasks, upNext } from '../data/tasks.js';
import { countUpcoming, exams, nextExam } from '../data/exams.js';
import { attendance, overallStats } from '../data/attendance.js';
import { openClassDialog } from '../features/class-dialog.js';
import { openTaskDialog } from '../features/task-dialog.js';
import { openTaskDetail } from '../features/task-detail.js';
import { taskRow } from '../features/task-row.js';
import { emptyState, pageHead, section } from './_shared.js';

function statCard({ label, hint }) {
  return el('div.stat', {}, [
    el('p.stat__label', { text: label }),
    el('p.stat__value.stat__value--empty', {
      text: '—',
      'aria-label': `${label}: no data yet`,
    }),
    el('p.stat__meta', { text: hint }),
  ]);
}

/** Stat card with a real value (Phase 5); the empty variant is above. */
function statValueCard({ label, value, meta, href = null }) {
  const card = el('div.stat', {}, [
    el('p.stat__label', { text: label }),
    el('p.stat__value', { text: value }),
    meta ? el('p.stat__meta', { text: meta }) : null,
  ]);
  if (!href) return card;
  return el('a.stat.stat--link', { href, 'aria-label': `${label}: ${value}. ${meta || ''}`.trim() }, [
    el('p.stat__label', { text: label }),
    el('p.stat__value', { text: value }),
    meta ? el('p.stat__meta', { text: meta }) : null,
  ]);
}

/* Attendance stat (Phase 5, M7) — the placeholder is gone; the number comes
   from the M3 arithmetic, unchanged. Nothing is recomputed here. */
const TARGET_STATE = {
  ontrack: (target) => `On track · target ${target}%`,
  below: (target) => `Below target ${target}%`,
  notarget: () => 'No target set · tracking only',
};

function attendanceCard() {
  const target = Number(settings.value('attendanceTarget'));
  const stats = overallStats(target);

  // Nothing counted yet: an em dash and the data layer's own explanation,
  // never an invented 0%.
  if (stats.percent === null) {
    return statCard({ label: 'Attendance', hint: stats.guidance });
  }

  return statValueCard({
    label: 'Attendance',
    value: `${stats.percent}%`,
    meta: (TARGET_STATE[stats.state] || TARGET_STATE.notarget)(target),
    href: '#/attendance',
  });
}

/** "in 12 days" reads better as "12 days" in a stat card. */
function examStatValue(label) {
  return String(label || '').replace(/^in /, '');
}

function nextExamCard() {
  const next = nextExam();

  if (!next) {
    return statCard({
      label: 'Next exam',
      hint: countUpcoming() === 0 && exams.count() > 0 ? 'No exams scheduled' : 'No exams scheduled',
    });
  }

  const subject = next.exam.subjectId ? getSubject(next.exam.subjectId) : null;
  const meta = [next.exam.title, subject?.code].filter(Boolean).join(' · ');
  return statValueCard({
    label: 'Next exam',
    value: examStatValue(next.label),
    meta,
    href: '#/exams',
  });
}

function untilLabel(minutes) {
  if (minutes <= 0) return 'in progress';
  if (minutes < 60) return `in ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `in ${h} h ${m} min` : `in ${h} h`;
}

function nextClassCard() {
  const next = nextClass();

  if (!next) {
    const classesToday = todaysClasses().length;
    return el('div.card', {}, [
      el('p.t-eyebrow', { text: 'Next class' }),
      el('p.t-body', {
        style: { marginTop: 'var(--sp-2)' },
        text: classesToday
          ? 'No more classes today.'
          : 'No classes scheduled for today.',
      }),
    ]);
  }

  const { entry, status, minutesUntil } = next;

  return el('div.nextclass', { style: { '--subject-color': entry.accent } }, [
    el('div.nextclass__body', {}, [
      el('p.t-eyebrow', { text: 'Next class' }),
      el('p.nextclass__subject', { text: entry.subjectName }),
      el('p.nextclass__meta', {
        text: [
          formatRange(entry.startTime, entry.endTime),
          entry.displayRoom,
          entry.displayTeacher,
        ]
          .filter(Boolean)
          .join(' · '),
      }),
    ]),
    el(
      `span.chip${status === 'now' ? '.chip--accent' : ''}`,
      { text: status === 'now' ? 'Now' : untilLabel(minutesUntil) }
    ),
  ]);
}

function todayBlock() {
  const classes = todaysClasses();
  const now = minutesNow();

  if (!classes.length) {
    return emptyState({
      iconName: 'calendar',
      title: 'No classes scheduled today',
      text: hasSubjects()
        ? `Nothing is on your timetable for ${dayLabel(todayKey())}.`
        : 'Add your subjects and build a timetable to see your day here.',
      children: el('div.u-row', { style: { marginTop: 'var(--sp-2)', flexWrap: 'wrap' } }, [
        el('a.btn.btn--secondary.btn--sm', { href: '#/timetable' }, [
          icon('calendar', { class: 'btn__icon' }),
          'Open timetable',
        ]),
      ]),
    });
  }

  return el(
    'div.today-list',
    {},
    classes.map((entry) => {
      const isNow = toMinutes(entry.startTime) <= now && toMinutes(entry.endTime) > now;
      const done = toMinutes(entry.endTime) <= now;
      const meta = [entry.displayRoom, entry.displayTeacher].filter(Boolean).join(' · ');

      return el(`div.today-row${isNow ? '.today-row--now' : ''}`, {}, [
        el('p.today-row__time', { text: entry.startTime }),
        el('p.today-row__subject', {}, [
          el('span.subject-dot', {
            style: { '--subject-color': entry.accent },
            'aria-hidden': 'true',
          }),
          el('span.u-truncate', {
            text: entry.subjectName,
            style: done ? { color: 'var(--text-3)' } : null,
          }),
          isNow ? el('span.chip.chip--accent', { text: 'Now' }) : null,
        ]),
        meta ? el('p.today-row__meta', { text: meta }) : null,
      ]);
    })
  );
}

function tasksBlock(repaint) {
  const items = upNext(5);

  if (!items.length) {
    return emptyState({
      iconName: 'check',
      title: hasTasks() ? 'Nothing due' : 'No tasks yet',
      text: hasTasks()
        ? 'Every task is completed. New homework will appear here as you add it.'
        : 'Add homework and assignments to see what is due at a glance.',
      children: el('div.u-row', { style: { marginTop: 'var(--sp-2)', flexWrap: 'wrap' } }, [
        addTaskButton(),
        el('a.btn.btn--ghost.btn--sm', { href: '#/tasks' }, [
          icon('check', { class: 'btn__icon' }),
          'Open tasks',
        ]),
      ]),
    });
  }

  const due = dueTodayCount();

  return el('div.tasks-panel', {}, [
    ...items.map((task) =>
      taskRow(task, {
        compact: true,
        actions: false,
        onOpen: (t) => openTaskDetail(t),
        onToggle: repaint,
      })
    ),
    el('div.tasks-panel__foot', {}, [
      el('span.hint', {
        text: due ? `${due} due today or overdue` : 'Nothing due today',
      }),
      el('a.btn.btn--ghost.btn--sm', { href: '#/tasks' }, ['View all tasks']),
    ]),
  ]);
}

function addTaskButton() {
  const btn = el('button.btn.btn--secondary.btn--sm', {
    type: 'button',
    on: { click: () => openTaskDialog({}) },
  });
  btn.append(icon('plus', { class: 'btn__icon' }), 'Add task');
  return btn;
}

function quickActions() {
  const addClass = el('button.btn.btn--secondary.btn--sm', {
    type: 'button',
    on: { click: () => openClassDialog({}) },
  });
  addClass.append(icon('plus', { class: 'btn__icon' }), 'Add class');

  return el('div.u-row', { style: { flexWrap: 'wrap' } }, [
    addTaskButton(),
    addClass,
    el('a.btn.btn--ghost.btn--sm', { href: '#/subjects' }, [
      icon('book', { class: 'btn__icon' }),
      'Subjects',
    ]),
    el('a.btn.btn--ghost.btn--sm', { href: '#/timetable' }, [
      icon('calendar', { class: 'btn__icon' }),
      'Timetable',
    ]),
  ]);
}

export default {
  title: 'Dashboard',

  render() {
    const name = (settings.value('displayName') || '').trim();
    const hello = name ? `${greeting()}, ${name}.` : `${greeting()}.`;

    const liveHost = el('div.u-stack', { id: 'dashboard-live', style: { gap: 'var(--sp-6)' } });

    function paint() {
      clear(liveHost);
      liveHost.append(
        nextClassCard(),
        el('div.grid.grid--stats', {}, [
          attendanceCard(),
          nextExamCard(),
        ]),
        el('section', {}, [
          el('div.section__head', {}, [
            el('h2.t-eyebrow', { text: `Today · ${dayLabel(todayKey())}` }),
          ]),
          todayBlock(),
        ]),
        el('section', {}, [
          el('div.section__head', {}, [
            el('h2.t-eyebrow', { text: 'Tasks' }),
            el('button.btn.btn--ghost.btn--sm', {
              type: 'button',
              text: 'Add task',
              on: { click: () => openTaskDialog({}) },
            }),
          ]),
          tasksBlock(paint),
        ])
      );
    }

    paint();
    liveHost.__paint = paint;

    return el('section', {}, [
      pageHead({
        eyebrow: 'StudentHub',
        title: hello,
        description: name
          ? 'Your day at a glance.'
          : 'Add your name in Settings to personalise this greeting.',
      }),

      liveHost,

      section('Quick actions', quickActions()),
    ]);
  },

  onMount(node) {
    const host = node.querySelector('#dashboard-live');
    const repaint = () => host.__paint?.();
    this._off = subscribeSchedule(repaint);
    this._offTasks = tasks.subscribe(repaint);
    this._offExams = exams.subscribe(repaint);
    this._offAttendance = attendance.subscribe(repaint);
    // The attendance stat is target-dependent, so Settings must reach it.
    this._offSettings = settings.subscribe((_, changed) => {
      if (changed.includes('attendanceTarget')) repaint();
    });
    // Keep "Next class" and the "Now" markers honest as time passes.
    this._timer = window.setInterval(repaint, 60_000);
  },

  onUnmount() {
    this._off?.();
    this._offTasks?.();
    this._offExams?.();
    this._offAttendance?.();
    this._offSettings?.();
    window.clearInterval(this._timer);
    this._off = null;
    this._offTasks = null;
    this._offExams = null;
    this._offAttendance = null;
    this._offSettings = null;
    this._timer = null;
  },
};
