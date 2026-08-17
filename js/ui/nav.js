/**
 * Navigation: bottom bar (mobile), sidebar (>= 1024px) and the "More" drawer.
 * All three are generated from the same route table, so adding a route in
 * js/config/routes.js is the only change needed to expose a new page.
 */

import { el, focusables, qsa } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { NAV_GROUPS, ROUTES } from '../config/routes.js';



function navLink(route, { variant = 'bar' } = {}) {
  const link = el(
    `a.navlink${variant === 'drawer' ? '.navlink--drawer' : ''}`,
    {
      href: `#/${route.path}`,
      'data-nav': route.path,
    },
    [
      icon(route.icon, { class: 'navlink__icon' }),
      el('span.navlink__label', { text: route.label }),
    ]
  );
  return link;
}

export function createNavigation({ bottomNav, sidebar, drawer, drawerPanel, menuButton }) {
  const primary = ROUTES.filter((r) => r.primary);

  /* ---------------- Bottom bar: Home | Subjects | Tasks | AI | Settings -- */
  bottomNav.append(...primary.map((route) => navLink(route)));

  /* ---------------- Sidebar (desktop): grouped, full route list ---------- */
  const sidebarFoot = sidebar.querySelector('.sidebar__foot');
  for (const group of NAV_GROUPS) {
    const items = ROUTES.filter((r) => r.group === group.id);
    if (!items.length) continue;
    const block = [
      el('div.sidebar__section', {}, [el('p.t-eyebrow', { text: group.label })]),
      el('nav', { 'aria-label': group.label }, items.map((route) => navLink(route))),
    ];
    if (sidebarFoot) block.forEach((node) => sidebar.insertBefore(node, sidebarFoot));
    else sidebar.append(...block);
  }

  /* ---------------- Drawer (mobile "More"): grouped secondary routes ----- */
  for (const group of NAV_GROUPS) {
    const items = ROUTES.filter((r) => r.group === group.id);
    if (!items.length) continue;
    drawerPanel.append(
      el('div.drawer__group', {}, [
        el('p.t-eyebrow.drawer__label', { text: group.label }),
        el(
          'nav',
          { 'aria-label': `${group.label} (drawer)` },
          items.map((route) => navLink(route, { variant: 'drawer' }))
        ),
      ])
    );
  }

  /* ---------------- Drawer open/close ------------------------------------ */
  let drawerOpen = false;
  let lastFocused = null;

  function openDrawer() {
    if (drawerOpen) return;
    drawerOpen = true;
    lastFocused = document.activeElement;
    drawer.hidden = false;
    // next frame so the transition runs from the closed state
    requestAnimationFrame(() => drawer.classList.add('is-open'));
    menuButton?.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    focusables(drawerPanel)[0]?.focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (!drawerOpen) return;
    drawerOpen = false;
    drawer.classList.remove('is-open');
    menuButton?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    const hide = () => {
      if (!drawerOpen) drawer.hidden = true;
    };
    setTimeout(hide, 240);
    lastFocused?.focus?.({ preventScroll: true });
  }

  menuButton?.addEventListener('click', () => (drawerOpen ? closeDrawer() : openDrawer()));
  drawer.addEventListener('click', (event) => {
    if (
      event.target.closest('[data-drawer-close]') ||
      event.target.closest('.drawer__scrim') ||
      event.target.closest('[data-nav]')
    ) {
      closeDrawer();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawerOpen) closeDrawer();
    // Simple focus trap while the drawer is open.
    if (event.key === 'Tab' && drawerOpen) {
      const items = focusables(drawerPanel);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* ---------------- Active state ----------------------------------------- */
  function setActive(path) {
    for (const link of qsa('[data-nav]')) {
      const isActive = link.dataset.nav === path;
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  return { setActive, openDrawer, closeDrawer };
}
