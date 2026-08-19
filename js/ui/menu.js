/**
 * NOVA — popover menu (Phase 6, M6.5).
 *
 * A short list of actions anchored to the control that opened it. Keyboard
 * behaviour follows the platform: arrows move, Home/End jump, Escape closes
 * and returns focus to the trigger, Tab closes rather than trapping (a menu
 * is not a dialog).
 */

import { el, uid } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { durationOf, motionOff } from '../core/nova-motion.js';

const GAP = 6;

/**
 * @param {HTMLElement} anchor            the control the menu belongs to
 * @param {Array<{label: string, icon?: string, variant?: string, onSelect?: Function}>} items
 * @param {{align?: 'start'|'end', label?: string}} [options]
 * @returns {Promise<string|null>} the label chosen, or null
 */
export function openMenu(anchor, items, options = {}) {
  const { align = 'end', label = 'Actions' } = options;
  const id = uid('menu');
  let resolveOpen = null;
  let closed = false;

  const buttons = items.map((item) =>
    el('button.nova-menu__item', {
      type: 'button',
      role: 'menuitem',
      'data-variant': item.variant || 'default',
      on: {
        click: async () => {
          await item.onSelect?.();
          close(item.label);
        },
      },
    }, [item.icon ? icon(item.icon, { size: 18 }) : null, el('span', { text: item.label })])
  );

  const menu = el('div.nova-menu', { id, role: 'menu', 'aria-label': label }, buttons);

  function place() {
    const box = anchor.getBoundingClientRect();
    document.body.appendChild(menu);
    const own = menu.getBoundingClientRect();
    let left = align === 'end' ? box.right - own.width : box.left;
    left = Math.max(8, Math.min(left, window.innerWidth - own.width - 8));
    let top = box.bottom + GAP;
    let flipped = false;
    if (top + own.height > window.innerHeight - 8) {
      top = Math.max(8, box.top - own.height - GAP);
      flipped = true;
    }
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
    /* Nova motion (M6.6): a menu grows out of the control that opened it, so
       the origin has to follow the placement that was actually chosen — a menu
       forced above its anchor grows downward from its own bottom edge. */
    menu.style.setProperty(
      '--nova-menu-origin',
      `${flipped ? 'bottom' : 'top'} ${align === 'end' ? 'right' : 'left'}`
    );
  }

  function close(value = null) {
    if (closed) return;
    closed = true;
    /* The menu is out of the accessibility tree and out of reach the moment it
       is dismissed; only its pixels linger for the exit animation, and only
       when motion is allowed. */
    menu.setAttribute('aria-hidden', 'true');
    menu.style.pointerEvents = 'none';
    if (motionOff()) {
      menu.remove();
    } else {
      menu.classList.add('is-closing');
      const drop = () => menu.remove();
      menu.addEventListener('animationend', drop, { once: true });
      window.setTimeout(drop, durationOf('--nova-dur-1'));
    }
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onOutside, true);
    window.removeEventListener('resize', reposition);
    window.removeEventListener('scroll', reposition, true);
    anchor.setAttribute('aria-expanded', 'false');
    anchor.focus?.({ preventScroll: true });
    resolveOpen?.(value);
  }

  const reposition = () => close(null);

  function focusItem(index) {
    const list = buttons.filter((b) => !b.disabled);
    if (!list.length) return;
    const next = (index + list.length) % list.length;
    list[next].focus();
  }

  function onKey(event) {
    if (event.key === 'Escape') { event.preventDefault(); close(null); return; }
    if (event.key === 'Tab') { close(null); return; }
    const index = buttons.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') { event.preventDefault(); focusItem(index + 1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); focusItem(index - 1); }
    else if (event.key === 'Home') { event.preventDefault(); focusItem(0); }
    else if (event.key === 'End') { event.preventDefault(); focusItem(buttons.length - 1); }
  }

  function onOutside(event) {
    if (!menu.contains(event.target) && event.target !== anchor) close(null);
  }

  place();
  anchor.setAttribute('aria-haspopup', 'menu');
  anchor.setAttribute('aria-expanded', 'true');
  anchor.setAttribute('aria-controls', id);
  buttons[0]?.focus({ preventScroll: true });

  document.addEventListener('keydown', onKey, true);
  document.addEventListener('pointerdown', onOutside, true);
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', reposition, true);

  return new Promise((resolve) => {
    resolveOpen = resolve;
  });
}
