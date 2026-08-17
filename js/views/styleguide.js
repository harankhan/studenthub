/**
 * Design system reference — a live catalogue of the tokens and components
 * that later phases must reuse. Not part of the product navigation; reachable
 * from Settings and at #/styleguide. Every control here is functional.
 */

import { el, uid } from '../core/dom.js';
import { icon, iconNames } from '../core/icons.js';
import { createModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { emptyState, pageHead, section } from './_shared.js';

const swatch = (varName, label) =>
  el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } }, [
    el('div', {
      style: {
        height: '48px',
        borderRadius: 'var(--r-md)',
        background: `var(${varName})`,
        border: '1px solid var(--border)',
      },
      'aria-hidden': 'true',
    }),
    el('p.t-sm', { text: label }),
    el('p.hint.t-mono', { text: varName }),
  ]);

function colours() {
  return el(
    'div.grid',
    { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' } },
    [
      swatch('--bg', 'Background'),
      swatch('--surface-1', 'Surface 1'),
      swatch('--surface-2', 'Surface 2'),
      swatch('--surface-3', 'Surface 3'),
      swatch('--c-accent', 'Accent'),
      swatch('--ok', 'Success'),
      swatch('--warn', 'Warning'),
      swatch('--danger', 'Danger'),
    ]
  );
}

function typeScale() {
  const rows = [
    ['t-display', 'Display — greeting'],
    ['t-h1', 'Heading 1 — page title'],
    ['t-h2', 'Heading 2 — modal title'],
    ['t-h3', 'Heading 3 — card title'],
    ['t-body', 'Body — default paragraph text at 15px'],
    ['t-sm', 'Small — secondary text'],
    ['t-eyebrow', 'Eyebrow — section label'],
  ];
  return el(
    'div.card.u-stack',
    {},
    rows.map(([cls, text]) => el(`p.${cls}`, { text }))
  );
}

function buttons() {
  return el('div.card.u-stack', {}, [
    el('div.u-row', { style: { flexWrap: 'wrap' } }, [
      el('button.btn.btn--primary', { type: 'button' }, [icon('plus', { class: 'btn__icon' }), 'Primary']),
      el('button.btn.btn--secondary', { type: 'button', text: 'Secondary' }),
      el('button.btn.btn--ghost', { type: 'button', text: 'Ghost' }),
      el('button.btn.btn--danger', { type: 'button', text: 'Danger' }),
      el('button.btn.btn--primary', { type: 'button', text: 'Disabled', disabled: true }),
    ]),
    el('div.u-row', { style: { flexWrap: 'wrap' } }, [
      el('button.btn.btn--secondary.btn--sm', { type: 'button', text: 'Small' }),
      el('button.icon-btn', { type: 'button', 'aria-label': 'Add' }, [icon('plus')]),
      el('span.chip', { text: 'Chip' }),
      el('span.chip.chip--accent', { text: 'Accent' }),
      el('span.chip.chip--ok', { text: 'On track' }),
      el('span.chip.chip--warn', { text: 'At risk' }),
    ]),
  ]);
}

function inputs() {
  const textId = uid('sg-text');
  const selectId = uid('sg-select');
  const areaId = uid('sg-area');
  const checkId = uid('sg-check');

  return el('div.card', {}, [
    el('div.field', {}, [
      el('label.label', { for: textId, text: 'Text input' }),
      el('input.input', { id: textId, type: 'text', placeholder: 'Placeholder text' }),
      el('p.hint', { text: 'Hint text explaining the field.' }),
    ]),
    el('div.field', {}, [
      el('label.label', { for: selectId, text: 'Select' }),
      el('select.select', { id: selectId }, [
        el('option', { text: 'Option one' }),
        el('option', { text: 'Option two' }),
      ]),
    ]),
    el('div.field', {}, [
      el('label.label', { for: areaId, text: 'Textarea' }),
      el('textarea.textarea', { id: areaId, placeholder: 'Longer text…' }),
    ]),
    el('div.field', {}, [
      el('label.check', { for: checkId }, [
        el('input.check__input', { id: checkId, type: 'checkbox' }),
        el('span', { text: 'Checkbox with a real label' }),
      ]),
    ]),
  ]);
}

function overlays() {
  const openModal = el('button.btn.btn--secondary', { type: 'button', text: 'Open modal' });
  openModal.addEventListener('click', () => {
    const modal = createModal({
      title: 'Example modal',
      description: 'Native <dialog>: focus trapped, Escape closes, backdrop click closes.',
      body: el('p.t-sm', {
        text:
          'Feature modals in later phases (add task, add subject, log attendance) are built ' +
          'from this same primitive.',
      }),
      actions: [
        { label: 'Cancel', variant: 'ghost', value: 'cancel' },
        {
          label: 'Confirm',
          variant: 'primary',
          value: 'confirm',
          autofocus: true,
          onClick: () => toast('Modal confirmed.', { variant: 'ok' }),
        },
      ],
    });
    modal.open();
  });

  const toastBtn = el('button.btn.btn--ghost', { type: 'button', text: 'Show toast' });
  toastBtn.addEventListener('click', () => toast('This is a toast notification.'));

  return el('div.card.u-row', { style: { flexWrap: 'wrap' } }, [openModal, toastBtn]);
}

function iconGrid() {
  return el(
    'div.card.grid',
    { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 'var(--sp-4)' } },
    iconNames().map((name) =>
      el('div', { style: { display: 'grid', justifyItems: 'center', gap: 'var(--sp-2)' } }, [
        el('span', { style: { color: 'var(--text-2)' } }, [icon(name, { size: 22 })]),
        el('span.hint', { text: name }),
      ])
    )
  );
}

export default {
  title: 'Design system',

  render() {
    return el('section', {}, [
      pageHead({
        eyebrow: 'Reference',
        title: 'Design system',
        description:
          'Tokens and components available to every feature phase. Change a token in ' +
          'css/tokens.css and everything below updates.',
      }),
      section('Colour tokens', colours()),
      section('Typography', typeScale()),
      section('Buttons & chips', buttons()),
      section('Form controls', inputs()),
      section('Overlays', overlays()),
      section('Progress', el('div.card.u-stack', {}, [
        el('div.progress', { role: 'progressbar', 'aria-valuenow': '62', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'Example progress' }, [
          el('div.progress__bar', { style: { width: '62%' } }),
        ]),
        el('p.hint', { text: 'Used later by attendance, goals and exam revision.' }),
      ])),
      section('Empty state', emptyState({
        iconName: 'layers',
        title: 'Empty state pattern',
        text: 'Used wherever a module has no data yet, instead of inventing sample records.',
      })),
      section('Icons', iconGrid()),
    ]);
  },
};
