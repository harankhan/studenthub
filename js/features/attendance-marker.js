/**
 * Attendance marker — the status control used by the Today view (Phase 5, M4).
 *
 * Two-tap marking: one tap on Present/Absent/Cancelled records the session,
 * a second tap on the SAME state un-marks it (spec §B4 — a mis-tap must be
 * reversible without a dialog). Excused, which is rarer and usually needs a
 * note, lives behind the "More" control.
 *
 * All arithmetic and copy come from data/attendance.js; this file renders only.
 */

import { el } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { colorValue, getSubject } from '../data/subjects.js';
import {
  clearSession,
  recordForSession,
  statusLabel,
  timetableSessionKey,
  upsertSession,
} from '../data/attendance.js';
import { toast } from '../ui/toast.js';

/** Statuses offered inline on a row; the rest live in the More dialog. */
const INLINE = ['present', 'absent', 'cancelled'];

/**
 * @param {object} config
 * @param {string} config.subjectId
 * @param {string} config.date
 * @param {string} [config.entryId]      timetable entry id ('' for ad-hoc)
 * @param {string} [config.sessionKey]   explicit key (ad-hoc rows pass theirs)
 * @param {Function} config.onChange     called after any successful mutation
 * @param {Function} [config.onMore]     opens the full status dialog
 * @param {string} [config.label]        accessible name of the session
 */
export function attendanceMarker(config) {
  const {
    subjectId,
    date,
    entryId = '',
    sessionKey = entryId ? timetableSessionKey(date, entryId) : '',
    onChange,
    onMore = null,
    label = 'this class',
  } = config;

  const existing = sessionKey ? recordForSession(sessionKey) : null;
  const current = existing?.status || '';

  function apply(status) {
    // Tapping the active state again un-marks it.
    if (current === status && existing) {
      const result = clearSession(sessionKey);
      if (result.persisted === false) {
        toast('Un-marked here, but it could not be saved to storage.', { variant: 'error' });
      }
      onChange?.({ action: 'cleared', status });
      return;
    }

    const result = upsertSession({ subjectId, date, entryId, status });
    if (!result.ok) {
      toast(Object.values(result.errors)[0] || 'That class could not be marked.', {
        variant: 'error',
      });
      return;
    }
    if (result.persisted === false) {
      toast('Marked here, but it could not be saved to storage.', { variant: 'error' });
    }
    onChange?.({ action: 'marked', status, record: result.record });
  }

  const buttons = INLINE.map((status) =>
    el('button.att-status', {
      type: 'button',
      'data-status': status,
      'aria-pressed': String(current === status),
      'aria-label': `${statusLabel(status)} — ${label}`,
      text: statusLabel(status),
      on: { click: () => apply(status) },
    })
  );

  if (onMore) {
    const more = el('button.icon-btn.att-status__more', {
      type: 'button',
      'aria-label': `More attendance options for ${label}`,
      title: 'More',
      on: { click: () => onMore() },
    });
    more.appendChild(icon('list'));
    buttons.push(more);
  }

  return el(
    'div.att-marker',
    { role: 'group', 'aria-label': `Attendance for ${label}` },
    buttons
  );
}

/**
 * One row in the Today view: time, subject, room, and the marker.
 * @param {object} session  { subjectId, entryId, sessionKey, startTime, endTime, room, adHoc }
 */
export function attendanceRow(session, { date, onChange, onMore }) {
  const subject = getSubject(session.subjectId);
  const accent = subject ? colorValue(subject.color) : 'var(--border-strong)';
  const name = subject ? subject.name : 'Unlinked subject';
  const record = session.sessionKey ? recordForSession(session.sessionKey) : null;

  const meta = [];
  if (session.room) meta.push(session.room);
  if (session.adHoc) meta.push('Logged manually');
  if (record?.note) meta.push(record.note);

  return el(
    `article.att-row${record ? `.att-row--${record.status}` : ''}`,
    { style: { '--subject-color': accent }, 'data-session': session.sessionKey || '' },
    [
      el('div.att-row__time', {}, [
        session.startTime ? session.startTime : '—',
        session.endTime ? el('span', { text: session.endTime }) : null,
      ]),
      el('div.att-row__body', {}, [
        el('p.att-row__subject', { text: name }),
        meta.length ? el('p.att-row__meta', { text: meta.join(' · ') }) : null,
        record
          ? el('p.att-row__state', { text: `Marked ${statusLabel(record.status).toLowerCase()}` })
          : null,
      ]),
      attendanceMarker({
        subjectId: session.subjectId,
        date,
        entryId: session.entryId || '',
        sessionKey: session.sessionKey,
        label: `${name}${session.startTime ? ` at ${session.startTime}` : ''}`,
        onChange,
        onMore: () => onMore(session, record),
      }),
    ]
  );
}
