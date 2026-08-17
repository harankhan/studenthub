/**
 * StudentHub — application bootstrap.
 *
 * Responsibilities: apply appearance, build navigation, start the router,
 * wire the app-bar controls. No feature logic lives here.
 */

import { APP } from './config/app.config.js';
import { DEFAULT_ROUTE, ROUTES } from './config/routes.js';
import { qs } from './core/dom.js';
import { createRouter } from './core/router.js';
import { applyAppearance, initAppearance, resolveTheme, settings } from './core/settings.js';
import { createNavigation } from './ui/nav.js';
import { tagHeading } from './views/_shared.js';

function bootstrap() {
  initAppearance();

  const nav = createNavigation({
    bottomNav: qs('#bottomnav'),
    sidebar: qs('#sidebar'),
    drawer: qs('#drawer'),
    drawerPanel: qs('#drawer-panel'),
    menuButton: qs('#menu-button'),
  });

  /* ---- Theme toggle in the app bar (explicit dark <-> light) ------------ */
  const themeButton = qs('#theme-button');
  const themeIcon = qs('#theme-icon');
  const MOON = '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.4 8.4 0 1 0 20 14.2z"/>';
  const SUN =
    '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/>';

  function syncThemeButton() {
    const isDark = resolveTheme() === 'dark';
    themeIcon.innerHTML = isDark ? MOON : SUN;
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
