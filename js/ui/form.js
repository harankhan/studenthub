/**
 * Reusable form primitives.
 *
 * Every Phase 2 dialog (add/edit subject, add/edit class) is built from these
 * fields, so labels, hints, inline errors, focus behaviour and touch targets
 * stay identical everywhere. Uses the existing .field/.label/.input classes
 * from css/components.css — no new form styling was invented.
 */

import { el, uid } from '../core/dom.js';
import { SUBJECT_COLORS } from '../data/subjects.js';

/**
 * @param {object} config
 * @param {string} config.name
 * @param {string} config.label
 * @param {'text'|'textarea'|'select'|'time'|'url'|'color'} [config.type]
 * @param {string} [config.value]
 * @param {boolean} [config.required]
 * @param {string} [config.hint]
 * @param {string} [config.placeholder]
 * @param {Array<{value: string, label: string}>} [config.options]
 * @param {number} [config.maxlength]
 * @param {boolean} [config.autofocus]
 */
export function createField(config) {
  const {
    name,
    label,
    type = 'text',
    value = '',
    required = false,
    hint = '',
    placeholder = '',
    options = [],
    maxlength,
    autofocus = false,
    inputmode,
  } = config;

  const id = uid(`f-${name}`);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const errorNode = el('p.error-text', { id: errorId, hidden: true });
  const hintNode = hint ? el('p.hint', { id: hintId, text: hint }) : null;

  let control;

  if (type === 'textarea') {
    control = el('textarea.textarea', {
      id,
      name,
      placeholder,
      maxlength,
      rows: 3,
      text: value,
    });
  } else if (type === 'select') {
    control = el(
      'select.select',
      { id, name },
      options.map((option) =>
        el('option', {
          value: option.value,
          text: option.label,
          selected: String(option.value) === String(value),
          disabled: option.disabled || false,
        })
      )
    );
    control.value = value;
  } else if (type === 'color') {
    return createColorField({ id, name, label, value, hint });
  } else {
    control = el('input.input', {
      id,
      name,
      // Native pickers where they help on Android; plain text otherwise.
      // ('date' added in Phase 3 — existing text/url/time behaviour unchanged.)
      type: ['time', 'date', 'url'].includes(type) ? type : 'text',
      value,
      placeholder,
      maxlength,
      inputmode,
      autocomplete: 'off',
      // Native <input type="time"> gives Android its own accessible picker.
      step: type === 'time' ? 300 : undefined,
    });
  }

  if (required) control.required = true;
  if (autofocus) control.setAttribute('autofocus', '');
  control.setAttribute('aria-describedby', hint ? hintId : '');

  const field = el('div.field', {}, [
    el('label.label', { for: id }, [
      label,
      required ? el('span.label__req', { text: ' *', 'aria-hidden': 'true' }) : null,
    ]),
    control,
    hintNode,
    errorNode,
  ]);

  return {
    name,
    node: field,
    control,
    get value() {
      return control.value;
    },
    set value(next) {
      control.value = next ?? '';
    },
    focus() {
      control.focus({ preventScroll: false });
    },
    setError(message) {
      if (message) {
        errorNode.textContent = message;
        errorNode.hidden = false;
        control.setAttribute('aria-invalid', 'true');
        control.setAttribute('aria-describedby', `${hint ? `${hintId} ` : ''}${errorId}`);
      } else {
        errorNode.textContent = '';
        errorNode.hidden = true;
        control.removeAttribute('aria-invalid');
        control.setAttribute('aria-describedby', hint ? hintId : '');
      }
    },
  };
}

/** Colour chooser: a real radio group (keyboard arrows work natively). */
function createColorField({ id, name, label, value, hint }) {
  const groupName = `${id}-color`;
  const inputs = [];

  const swatches = SUBJECT_COLORS.map((color) => {
    const inputId = `${groupName}-${color.id}`;
    const input = el('input.swatch__input', {
      id: inputId,
      type: 'radio',
      name: groupName,
      value: color.id,
      checked: color.id === value,
    });
    inputs.push(input);
    return el('label.swatch', { for: inputId, title: color.label }, [
      input,
      el('span.swatch__dot', {
        style: { '--swatch': color.value },
        'aria-hidden': 'true',
      }),
      el('span.sr-only', { text: color.label }),
    ]);
  });

  const field = el('fieldset.field.field--fieldset', {}, [
    el('legend.label', { text: label }),
    el('div.swatches', { role: 'radiogroup', 'aria-label': label }, swatches),
    hint ? el('p.hint', { text: hint }) : null,
  ]);

  return {
    name,
    node: field,
    control: inputs[0],
    get value() {
      return inputs.find((input) => input.checked)?.value || SUBJECT_COLORS[0].id;
    },
    set value(next) {
      inputs.forEach((input) => {
        input.checked = input.value === next;
      });
    },
    focus() {
      (inputs.find((input) => input.checked) || inputs[0]).focus();
    },
    setError() {
      /* a radio group with a default value cannot be invalid */
    },
  };
}

/**
 * Compose fields into a form.
 * @param {Array} fieldConfigs
 * @param {{onSubmit?: Function, layout?: 'stack'|'grid'}} [opts]
 */
export function createForm(fieldConfigs, opts = {}) {
  // Items may be: a field config, an already-built field, or a row
  // ({ node, fields }) produced by fieldRow().
  const items = fieldConfigs.filter(Boolean).map((config) => {
    if (config.node) return config;
    return createField(config);
  });

  const fields = items.flatMap((item) => (item.fields ? item.fields : [item]));
  const byName = new Map(fields.map((field) => [field.name, field]));

  const form = el('form.form', { novalidate: true });
  for (const item of items) form.appendChild(item.node);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    opts.onSubmit?.();
  });

  return {
    node: form,
    fields,
    field: (name) => byName.get(name),
    values() {
      const out = {};
      for (const field of fields) out[field.name] = field.value;
      return out;
    },
    setValues(values) {
      for (const [name, value] of Object.entries(values || {})) {
        const field = byName.get(name);
        if (field) field.value = value;
      }
    },
    clearErrors() {
      for (const field of fields) field.setError('');
    },
    setErrors(errors = {}) {
      this.clearErrors();
      let first = null;
      for (const [name, message] of Object.entries(errors)) {
        const field = byName.get(name);
        if (!field) continue;
        field.setError(message);
        if (!first) first = field;
      }
      first?.focus();
      return first;
    },
    focusFirst() {
      fields[0]?.focus();
    },
  };
}

/** Two fields side by side on wider screens (start/end time). */
export function fieldRow(fields) {
  return {
    fields,
    node: el(
      'div.field-row',
      {},
      fields.map((field) => field.node)
    ),
  };
}
