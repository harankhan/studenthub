import { placeholderView } from './_shared.js';

export default placeholderView({
  title: 'Exam planner',
  description: 'Exam dates, countdowns and a revision plan that works backwards from them.',
  icon: 'exam',
  phase: 5,
  scope: [
    'Exam records with subject, date, syllabus scope and weighting.',
    'Countdown surfaced on the dashboard “Next exam” stat.',
    'Revision checklist generated per exam.',
    'Post-exam result capture feeding study statistics.',
  ],
});
