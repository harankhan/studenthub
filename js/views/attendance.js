import { placeholderView } from './_shared.js';

export default placeholderView({
  title: 'Attendance',
  description: 'Per-subject attendance tracking against your required percentage.',
  icon: 'presence',
  phase: 5,
  scope: [
    'Mark present, absent or cancelled per class from the timetable.',
    'Live percentage per subject and overall, against the configured target.',
    '“Classes you can still miss” calculation.',
    'Monthly history view.',
  ],
});
