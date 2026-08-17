/**
 * Route table.
 *
 * `view` is a lazy loader so each page is a separate module and is only
 * fetched when first visited. This keeps the initial load small and the
 * codebase modular. Hash routing is used so the app works on GitHub Pages
 * (and from any static host) with no server rewrite rules.
 *
 * `primary: true` marks the five routes shown in the mobile bottom bar:
 * Home | Subjects | Tasks | AI | Settings
 */

export const ROUTES = [
  {
    path: 'dashboard',
    label: 'Home',
    title: 'Dashboard',
    icon: 'home',
    primary: true,
    group: 'main',
    view: () => import('../views/dashboard.js'),
  },
  {
    path: 'subjects',
    label: 'Subjects',
    title: 'Subjects',
    icon: 'book',
    primary: true,
    group: 'main',
    view: () => import('../views/subjects.js'),
  },
  {
    path: 'tasks',
    label: 'Tasks',
    title: 'Tasks',
    icon: 'check',
    primary: true,
    group: 'main',
    view: () => import('../views/tasks.js'),
  },
  {
    path: 'ai',
    label: 'AI',
    title: 'AI study assistant',
    icon: 'sparkle',
    primary: true,
    group: 'main',
    view: () => import('../views/ai.js'),
  },
  {
    path: 'settings',
    label: 'Settings',
    title: 'Settings',
    icon: 'settings',
    primary: true,
    group: 'system',
    view: () => import('../views/settings.js'),
  },

  /* --- Secondary routes: drawer on mobile, sidebar on desktop ----------- */
  {
    path: 'timetable',
    label: 'Timetable',
    title: 'Timetable',
    icon: 'calendar',
    group: 'study',
    view: () => import('../views/timetable.js'),
  },
  {
    path: 'notes',
    label: 'Notes',
    title: 'Notes',
    icon: 'note',
    group: 'study',
    view: () => import('../views/notes.js'),
  },
  {
    path: 'exams',
    label: 'Exams',
    title: 'Exam planner',
    icon: 'exam',
    group: 'study',
    view: () => import('../views/exams.js'),
  },
  {
    path: 'attendance',
    label: 'Attendance',
    title: 'Attendance',
    icon: 'presence',
    group: 'study',
    view: () => import('../views/attendance.js'),
  },
  {
    path: 'goals',
    label: 'Goals',
    title: 'Goals',
    icon: 'target',
    group: 'progress',
    view: () => import('../views/goals.js'),
  },
  {
    path: 'focus',
    label: 'Focus',
    title: 'Focus timer',
    icon: 'timer',
    group: 'progress',
    view: () => import('../views/focus.js'),
  },

  /* --- Developer reference (not in navigation, linked from Settings) ---- */
  {
    path: 'styleguide',
    label: 'Design system',
    title: 'Design system',
    icon: 'palette',
    group: 'hidden',
    view: () => import('../views/styleguide.js'),
  },
];

export const DEFAULT_ROUTE = 'dashboard';

/** Groups rendered in the drawer / sidebar, in order. */
export const NAV_GROUPS = [
  { id: 'main', label: 'Overview' },
  { id: 'study', label: 'Study' },
  { id: 'progress', label: 'Progress' },
  { id: 'system', label: 'System' },
];

export const getRoute = (path) => ROUTES.find((r) => r.path === path) || null;
