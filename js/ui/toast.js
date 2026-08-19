/**
 * Toast notifications — small, non-blocking, screen-reader friendly.
 */

import { el, prefersReducedMotion } from '../core/dom.js';
import { flip } from '../core/nova-motion.js';

let container = null;

function mountContainer() {
  if (container) return container;
  container = el('div.toaster', {
    id: 'toaster',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'false',
  });
  document.body.appendChild(container);
  return container;
}

/**
 * @param {string} message
 * @param {{variant?: 'default'|'ok'|'error', duration?: number}} [opts]
 */
export function toast(message, opts = {}) {
  const { variant = 'default', duration = 3200 } = opts;
  const root = mountContainer();

  const node = el(`div.toast.toast--${variant}`, {}, [
    el('span.toast__dot', { 'aria-hidden': 'true' }),
    el('span.u-grow', { text: message }),
  ]);

  root.appendChild(node);

  const dismiss = () => {
    if (!node.isConnected) return;
    node.classList.add('is-leaving');
    /* Nova motion (M6.6): the toast fades itself out, and the ones left
       behind close the gap with a FLIP instead of jumping. Transform only —
       the layout has already happened by the time the first frame runs. */
    const remove = () => {
      const others = [...root.children].filter((child) => child !== node);
      flip(others, () => node.remove());
    };
    if (prefersReducedMotion()) remove();
    else node.addEventListener('animationend', remove, { once: true });
  };

  const timer = setTimeout(dismiss, duration);
  node.addEventListener('click', () => {
    clearTimeout(timer);
    dismiss();
  });

  return dismiss;
}
