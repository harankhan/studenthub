/**
 * Modal — a thin, accessible wrapper around the native <dialog> element.
 *
 * Native <dialog>.showModal() gives us focus trapping, inertness of the
 * background, Escape handling and the ::backdrop pseudo-element for free.
 * This module adds: exit animation, click-outside-to-close, focus restore,
 * and a declarative API for building the head/body/footer.
 */

import { afterAnimations, el, uid } from '../core/dom.js';
import { icon } from '../core/icons.js';

/**
 * @param {object} options
 * @param {string} options.title
 * @param {string} [options.description]
 * @param {Node|Node[]|string} [options.body]
 * @param {Array<{label: string, variant?: string, value?: string, autofocus?: boolean, onClick?: Function, close?: boolean}>} [options.actions]
 * @param {boolean} [options.dismissible=true]
 * @param {string} [options.size]
 */
export function createModal(options) {
  const {
    title,
    description,
    body = null,
    actions = [],
    dismissible = true,
    onClose,
  } = options;

  const titleId = uid('modal-title');
  const descId = uid('modal-desc');
  let returnValue = null;
  let lastFocused = null;

  const closeBtn = dismissible
    ? el('button.icon-btn', {
        type: 'button',
        'aria-label': 'Close dialog',
        on: { click: () => close('dismiss') },
      })
    : null;
  // One source of truth for glyphs (M6.4): no inline SVG outside the registry.
  if (closeBtn) closeBtn.appendChild(icon('close'));

  const footer = actions.length
    ? el(
        'div.modal__foot',
        {},
        actions.map((action) =>
          el(`button.btn.btn--${action.variant || 'secondary'}`, {
            type: 'button',
            text: action.label,
            autofocus: action.autofocus || false,
            on: {
              click: async () => {
                const result = action.onClick ? await action.onClick() : undefined;
                if (result === false) return; // handler cancelled the close
                if (action.close !== false) close(action.value ?? action.label);
              },
            },
          })
        )
      )
    : null;

  const dialog = el('dialog.modal', {
    'aria-labelledby': titleId,
    'aria-describedby': description ? descId : null,
  }, [
    el('div.modal__head', {}, [
      el('div', {}, [
        el('h2.modal__title', { id: titleId, text: title }),
        description ? el('p.modal__desc', { id: descId, text: description }) : null,
      ]),
      closeBtn,
    ]),
    body ? el('div.modal__body', {}, body) : null,
    footer,
  ]);

  // Click on the backdrop (outside the dialog box) closes it.
  dialog.addEventListener('click', (event) => {
    if (!dismissible || event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const outside =
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom;
    if (outside) close('dismiss');
  });

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault(); // take over so the exit animation can run
    if (dismissible) close('dismiss');
  });

  async function close(value = null) {
    if (!dialog.open) return;
    returnValue = value;
    dialog.classList.add('is-closing');
    await afterAnimations(dialog, 180);
    dialog.classList.remove('is-closing');
    dialog.close();
    dialog.remove();
    lastFocused?.focus?.({ preventScroll: true });
    onClose?.(value);
    resolveOpen?.(value);
  }

  let resolveOpen = null;

  function open() {
    lastFocused = document.activeElement;
    document.body.appendChild(dialog);
    dialog.showModal();
    // Focus the first autofocus target, else the first field, else the dialog.
    const target =
      dialog.querySelector('[autofocus]') ||
      dialog.querySelector('input, textarea, select') ||
      dialog.querySelector('.btn');
    target?.focus?.({ preventScroll: true });
    return new Promise((resolve) => {
      resolveOpen = resolve;
    });
  }

  return { dialog, open, close, get value() { return returnValue; } };
}

/** Convenience: yes/no confirmation. Resolves true when confirmed. */
export function confirmModal({
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
}) {
  const modal = createModal({
    title,
    description,
    actions: [
      { label: cancelLabel, variant: 'ghost', value: 'cancel' },
      {
        label: confirmLabel,
        variant: danger ? 'danger' : 'primary',
        value: 'confirm',
        autofocus: true,
      },
    ],
  });
  return modal.open().then((value) => value === 'confirm');
}
