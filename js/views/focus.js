import { placeholderView } from './_shared.js';

export default placeholderView({
  title: 'Focus timer',
  description: 'A Pomodoro-style focus timer whose sessions feed your study statistics.',
  icon: 'timer',
  phase: 6,
  scope: [
    'Configurable focus/break lengths with long-break cadence.',
    'Timer that survives navigation and page reloads.',
    'Optional subject tagging so sessions roll up per subject.',
    'Session history and study statistics charts.',
  ],
});
