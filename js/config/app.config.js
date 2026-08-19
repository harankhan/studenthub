/**
 * StudentHub — application configuration.
 *
 * Everything here is configuration, not data. No student information,
 * no sample content, no API keys. Anything user-specific is stored at
 * runtime in localStorage (see js/core/store.js).
 */

export const APP = Object.freeze({
  name: 'StudentHub',
  shortName: 'StudentHub',
  version: '0.5.0',
  stage: 'Exams, Attendance & Goals (Phase 5)',
  /** localStorage namespace — bump only with a migration. */
  storageNamespace: 'studenthub',
  storageVersion: 1,
  repositoryHint: 'Static build — deployable to GitHub Pages as-is.',
});

/**
 * Default user preferences. These are *defaults*, never hard-coded values
 * baked into feature logic. The user overrides them in Settings.
 */
export const DEFAULT_SETTINGS = Object.freeze({
  /** Empty by design: the greeting degrades gracefully with no name set. */
  displayName: '',
  /** 'system' | 'dark' | 'light' — dark-first: dark unless the user opts out. */
  theme: 'dark',
  /** 'auto' respects prefers-reduced-motion; 'reduced' forces it off. */
  motion: 'auto',
  /** First day shown by the timetable once it is implemented. */
  weekStartsOn: 1, // 1 = Monday (ISO)
  /** Attendance threshold used later by the attendance tracker. */
  attendanceTarget: 75,
});

/** Feature phases — used by placeholder views to state what is not built. */
export const PHASES = Object.freeze({
  1: 'Foundation & design system',
  2: 'Subjects & timetable',
  3: 'Tasks & homework',
  4: 'Notes',
  5: 'Exams, attendance & goals',
  6: 'Focus timer & study statistics',
  7: 'AI study assistant',
  8: 'PWA, offline & data portability',
});
