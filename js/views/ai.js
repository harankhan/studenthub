import { placeholderView } from './_shared.js';

export default placeholderView({
  title: 'AI study assistant',
  description: 'Explanations, summaries and quiz generation driven by your own study data.',
  icon: 'sparkle',
  phase: 7,
  scope: [
    'Bring-your-own-key model: the key is entered by the user and stored only on device.',
    'No key is ever bundled in the repository or committed to GitHub Pages.',
    'Context built locally from your subjects, notes and upcoming exams.',
    'Graceful offline state — the rest of the app never depends on the assistant.',
  ],
});
