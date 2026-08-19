/**
 * StudentHub — application bootstrap.
 *
 * Responsibilities: apply appearance, build navigation, start the router,
 * wire the app-bar controls. No feature logic lives here.
 */

import { APP } from './config/app.config.js';
import { DEFAULT_ROUTE, ROUTES } from './config/routes.js';
import { qs, qsa } from './core/dom.js';
import { icon, iconPaths } from './core/icons.js';
import { createRouter } from './core/router.js';
import { initNova } from './core/nova.js';
import { themeShift } from './core/nova-motion.js';
import { applyAppearance, initAppearance, resolveTheme, settings } from './core/settings.js';
import { createNavigation } from './ui/nav.js';
import { tagHeading } from './views/_shared.js';

function bootstrap() {
  /* Nova motion (M6.6): the cross-fade window has to be open BEFORE the theme
     attribute flips, and initAppearance() flips it from its own subscriber.
     Registering this listener first is therefore deliberate, not incidental —
     store subscribers run in registration order. */
  settings.subscribe((_, changed) => {
    if (changed.includes('theme')) themeShift();
  });

  initAppearance();
  // Nova decides what this device can afford before anything is painted.
  initNova();

  const nav = createNavigation({
    bottomNav: qs('#bottomnav'),
    sidebar: qs('#sidebar'),
    drawer: qs('#drawer'),
    drawerPanel: qs('#drawer-panel'),
    menuButton: qs('#menu-button'),
  });

  /* ---- Shell icons come from the registry (M6.4) -------------------------
     Every button that owns an icon declares which glyph it wants; nothing in
     the shell hand-writes SVG. */
  for (const host of qsa('[data-icon]')) {
    host.replaceChildren(icon(host.dataset.icon));
  }

  /* ---- Theme toggle in the app bar (explicit dark <-> light) ------------ */
  const themeButton = qs('#theme-button');
  const themeIcon = qs('#theme-icon');

  function syncThemeButton() {
    const isDark = resolveTheme() === 'dark';
    themeIcon.innerHTML = iconPaths(isDark ? 'moon' : 'sun');
    themeIcon.setAttribute('data-nova-icon', isDark ? 'moon' : 'sun');
    themeButton.setAttribute(
      'aria-label',
      isDark ? 'Switch to light theme' : 'Switch to dark theme'
    );
  }

  themeButton.addEventListener('click', () => {
    settings.set({ theme: resolveTheme() === 'dark' ? 'light' : 'dark' });
  });
  settings.subscribe((_, changed) => {
    if (changed.includes('theme')) syncThemeButton();
  });
  syncThemeButton();

  /* ---- Re-render the current view when identity-affecting settings change */
  const router = createRouter({
    outlet: qs('#main'),
    routes: ROUTES,
    defaultRoute: DEFAULT_ROUTE,
    announcer: qs('#route-announcer'),
    onChange: (route) => {
      nav.setActive(route?.path ?? null);
      tagHeading(qs('#main'));
    },
  });

  const versionLabel = qs('#sidebar-version');
  if (versionLabel) versionLabel.textContent = `v${APP.version} · ${APP.stage}`;

  router.start();
  applyAppearance();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
