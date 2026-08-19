/**
 * Settings: the single persisted store that exists in Stage 1.
 * It holds preferences only — no student content, no sample data.
 */

import { DEFAULT_SETTINGS } from '../config/app.config.js';
import { createStore } from './store.js';

export const settings = createStore('settings', DEFAULT_SETTINGS);

/* -------------------------------------------------------------------------
   Theme + motion are applied to <html> so CSS tokens can react instantly.
   ------------------------------------------------------------------------- */

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

export function resolveTheme(preference = settings.value('theme')) {
  if (preference === 'light' || preference === 'dark') return preference;
  return darkQuery.matches ? 'dark' : 'light';
}

export function applyAppearance() {
  const root = document.documentElement;
  const theme = resolveTheme();
  root.dataset.theme = theme;
  root.dataset.motion = settings.value('motion') === 'reduced' ? 'reduced' : 'auto';

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f7f8fa' : '#0b0c0e');
}

export function initAppearance() {
  applyAppearance();
  settings.subscribe((_, changed) => {
    if (changed.includes('theme') || changed.includes('motion')) applyAppearance();
  });
  // Follow the OS when the preference is 'system'.
  darkQuery.addEventListener('change', () => {
    if (settings.value('theme') === 'system') applyAppearance();
  });
}

/** Time-of-day greeting; name is optional and never hard-coded. */
export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}
