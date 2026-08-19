/**
 * Navigation: bottom bar (mobile), sidebar (>= 1024px) and the "More" drawer.
 * All three are generated from the same route table, so adding a route in
 * js/config/routes.js is the only change needed to expose a new page.
 */

import { el, focusables, qsa } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { fade, travel } from '../core/nova-motion.js';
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

  /* ---------------- Bottom bar: Home | Subjects | Tasks | AI | Settings --
     Nova (M6.3): the fixed bar becomes a transparent frame and the material
     moves to a floating deck inside it, so the bar can clear the screen edge.
     One glass bubble travels between destinations; the links themselves are
     unchanged, so every existing selector and aria contract still holds. */
  const bubble = el('span.novabar__bubble.nova-glass.nova-glass--bubble', {
    'aria-hidden': 'true',
    'data-visible': 'false',
  });
  const deck = el('div.novabar__deck.nova-glass.nova-glass--chrome', {}, [
    bubble,
    ...primary.map((route) => navLink(route)),
  ]);
  bottomNav.classList.add('novabar');
  bottomNav.append(deck);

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

  drawerPanel.classList.add('nova-glass', 'nova-glass--overlay');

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

  /* ---------------- Active state + the travelling bubble ------------------
     The bubble is decoration over a real state: aria-current is still what
     announces the destination. If the current route has no seat in the bar
     (Notes, Exams, Goals…), the bubble fades out rather than lying about
     where you are. */
  let bubbleX = null;

  /** Where the bubble should sit for a destination, in deck coordinates. */
  function slotFor(path) {
    /* Matched by dataset rather than a selector: CSS.escape() is not present
       in every environment (older webviews, non-browser test runtimes), and a
       navigation bar must never be the thing that throws. Five items — the
       scan is free. */
    const link = [...deck.querySelectorAll('.navlink')].find((node) => node.dataset.nav === path);
    if (!link) return null;
    const linkBox = link.getBoundingClientRect();
    const deckBox = deck.getBoundingClientRect();
    if (!linkBox.width || !deckBox.width) return null; // not laid out yet
    return { x: Math.round(linkBox.left - deckBox.left), width: Math.round(linkBox.width), deck: deckBox.width };
  }

  function syncBubble(path, { animate = true } = {}) {
    const slot = slotFor(path);

    if (!slot) {
      // No destination for this route: retire the bubble, keep its place.
      if (bubble.dataset.visible === 'true') {
        bubble.dataset.visible = 'false';
        fade(bubble, { to: 0 });
      }
      bubbleX = null;
      return;
    }

    bubble.style.setProperty('--novabar-bubble-w', `${slot.width}px`);

    const first = bubbleX === null;
    const from = first ? slot.x : bubbleX;
    const distanceRatio = slot.deck ? (slot.x - from) / slot.deck : 0;

    if (first || !animate) {
      bubble.style.transform = `translate3d(${slot.x}px, 0, 0) scaleX(1)`;
    } else {
      travel(bubble, { from, to: slot.x, distanceRatio });
    }

    bubbleX = slot.x;
    if (bubble.dataset.visible !== 'true') {
      bubble.dataset.visible = 'true';
      fade(bubble, { to: 1 });
    }
  }

  let activePath = null;

  function setActive(path) {
    for (const link of qsa('[data-nav]')) {
      const isActive = link.dataset.nav === path;
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }

    const changed = path !== activePath;
    activePath = path;
    // Measure after layout so the first paint lands in the right slot.
    requestAnimationFrame(() => syncBubble(path, { animate: changed }));
  }

  /* Re-measure when the deck resizes (rotation, window resize, font scaling).
     Position is derived, never remembered, so it cannot drift. */
  const remeasure = () => syncBubble(activePath, { animate: false });
  if (typeof ResizeObserver === 'function') new ResizeObserver(remeasure).observe(deck);
  else window.addEventListener('resize', remeasure);

  return { setActive, openDrawer, closeDrawer, syncBubble };
}
