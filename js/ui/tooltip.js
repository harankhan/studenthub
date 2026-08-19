/**
 * NOVA — tooltip (Phase 6, M6.5).
 *
 * A tooltip supplements a control that already has an accessible name; it is
 * never the only way to learn what something does. Shown on hover and on
 * keyboard focus, hidden on blur, leave, Escape and scroll.
 */

import { el, uid } from '../core/dom.js';

const GAP = 8;
let active = null;

function hide() {
  if (!active) return;
  active.node.remove();
  active.target.removeAttribute('aria-describedby');
  active = null;
}

function show(target, text) {
  hide();
  const id = uid('tip');
  const node = el('div.nova-tooltip', { id, role: 'tooltip', text });
  document.body.appendChild(node);

  const box = target.getBoundingClientRect();
  const own = node.getBoundingClientRect();
  let left = box.left + box.width / 2 - own.width / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - own.width - 8));
  let top = box.top - own.height - GAP;
  let below = false;
  if (top < 8) {
    top = box.bottom + GAP;
    below = true;
  }
  node.style.left = `${Math.round(left)}px`;
  node.style.top = `${Math.round(top)}px`;
  /* Nova motion (M6.6): the tip grows from the edge nearest its target, so it
     reads as belonging to the control rather than appearing beside it. It has
     no exit animation on purpose — a tooltip that fades out lingers over
     whatever you have already moved on to. */
  node.style.setProperty('--nova-tooltip-origin', below ? 'top center' : 'bottom center');

  target.setAttribute('aria-describedby', id);
  active = { node, target };
}

/**
 * @param {HTMLElement} target  must already carry its own accessible name
 * @param {string} text
 * @returns {Function} detach
 */
export function attachTooltip(target, text) {
  const onEnter = () => show(target, text);
  const onLeave = () => hide();
  const onKey = (event) => { if (event.key === 'Escape') hide(); };

  target.addEventListener('pointerenter', onEnter);
  target.addEventListener('pointerleave', onLeave);
  target.addEventListener('focus', onEnter);
  target.addEventListener('blur', onLeave);
  target.addEventListener('keydown', onKey);
  window.addEventListener('scroll', onLeave, true);

  return () => {
    onLeave();
    target.removeEventListener('pointerenter', onEnter);
    target.removeEventListener('pointerleave', onLeave);
    target.removeEventListener('focus', onEnter);
    target.removeEventListener('blur', onLeave);
    target.removeEventListener('keydown', onKey);
    window.removeEventListener('scroll', onLeave, true);
  };
}

export const hideTooltip = hide;
