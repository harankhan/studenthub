/**
 * NOVA — bottom sheet (Phase 6, M6.5).
 *
 * A sheet is a dialog that arrives from the bottom edge: the right shape for
 * a phone, where the top of the screen is out of thumb reach. Built on the
 * same native <dialog> as ui/modal.js, so focus trapping, inertness, Escape
 * and the backdrop are the platform's job, not ours.
 *
 * API mirrors createModal() deliberately — a caller can swap one for the
 * other without rewriting anything.
 */

import { afterAnimations, el, uid } from '../core/dom.js';

/**
 * @param {object} options
 * @param {string} options.title
 * @param {string} [options.description]
 * @param {Node|Node[]|string} [options.body]
 * @param {Array<{label: string, variant?: string, value?: string, onClick?: Function, close?: boolean}>} [options.actions]
 * @param {boolean} [options.dismissible=true]
 */
export function createSheet(options) {
  const { title, description, body = null, actions = [], dismissible = true, onClose } = options;

  const titleId = uid('sheet-title');
  const descId = uid('sheet-desc');
  let lastFocused = null;
  let resolveOpen = null;

  const foot = actions.length
    ? el(
        'div.nova-sheet__foot',
        {},
        actions.map((action) =>
          el(`button.btn.btn--${action.variant || 'secondary'}`, {
            type: 'button',
            text: action.label,
            on: {
              click: async () => {
                const result = action.onClick ? await action.onClick() : undefined;
                if (result === false) return;
                if (action.close !== false) close(action.value ?? action.label);
              },
            },
          })
        )
      )
    : null;

  const sheet = el(
    'dialog.nova-sheet',
    { 'aria-labelledby': titleId, 'aria-describedby': description ? descId : null },
    [
      el('div.nova-sheet__grip', { 'aria-hidden': 'true' }),
      el('div.nova-sheet__head', {}, [
        el('h2.nova-sheet__title', { id: titleId, text: title }),
        description ? el('p.hint', { id: descId, text: description }) : null,
      ]),
      body ? el('div.nova-sheet__body', {}, body) : null,
      foot,
    ]
  );

  /* Tapping the backdrop dismisses, exactly like the modal. */
  sheet.addEventListener('click', (event) => {
    if (!dismissible || event.target !== sheet) return;
    const box = sheet.getBoundingClientRect();
    const outside =
      event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom;
    if (outside) close('dismiss');
  });

  sheet.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (dismissible) close('dismiss');
  });

  async function close(value = null) {
    if (!sheet.open) return;
    sheet.classList.add('is-closing');
    await afterAnimations(sheet, 240);
    sheet.classList.remove('is-closing');
    sheet.close();
    sheet.remove();
    lastFocused?.focus?.({ preventScroll: true });
    onClose?.(value);
    resolveOpen?.(value);
  }

  function open() {
    lastFocused = document.activeElement;
    document.body.appendChild(sheet);
    sheet.showModal();
    const target =
      sheet.querySelector('[autofocus]') ||
      sheet.querySelector('input, textarea, select') ||
      sheet.querySelector('.btn');
    target?.focus?.({ preventScroll: true });
    return new Promise((resolve) => {
      resolveOpen = resolve;
    });
  }

  return { sheet, open, close };
}

/** Convenience: a confirmation that arrives from the bottom. */
export function confirmSheet({ title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false }) {
  const sheet = createSheet({
    title,
    description,
    actions: [
      { label: cancelLabel, variant: 'ghost', value: 'cancel' },
      { label: confirmLabel, variant: danger ? 'danger' : 'primary', value: 'confirm' },
    ],
  });
  return sheet.open().then((value) => value === 'confirm');
}
