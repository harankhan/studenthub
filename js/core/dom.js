/**
 * Tiny DOM helpers — no framework, no dependencies.
 * Element creation is declarative so views stay readable and XSS-safe
 * (text is always assigned via textContent, never innerHTML).
 */

/**
 * Create an element.
 * @param {string} tag        e.g. 'div', 'button.btn.btn--primary', 'h2#title'
 * @param {object} [props]    attributes/properties. Special keys:
 *                            class, text, html (trusted only), dataset, on, style
 * @param {Array|Node|string} [children]
 * @returns {HTMLElement}
 */
export function el(tag, props = {}, children = []) {
  const [name, ...rest] = String(tag).split(/(?=[.#])/);
  const node = document.createElement(name || 'div');

  for (const token of rest) {
    if (token.startsWith('.')) node.classList.add(token.slice(1));
    else if (token.startsWith('#')) node.id = token.slice(1);
  }

  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;

    if (key === 'class' || key === 'className') {
      String(value)
        .split(/\s+/)
        .filter(Boolean)
        .forEach((c) => node.classList.add(c));
    } else if (key === 'text') {
      node.textContent = String(value);
    } else if (key === 'html') {
      node.innerHTML = value; // only used with author-controlled markup
    } else if (key === 'dataset') {
      Object.assign(node.dataset, value);
    } else if (key === 'style' && typeof value === 'object') {
      for (const [prop, val] of Object.entries(value)) {
        if (val === null || val === undefined) continue;
        // Custom properties (--subject-color) must go through setProperty.
        if (prop.startsWith('--')) node.style.setProperty(prop, String(val));
        else node.style[prop] = val;
      }
    } else if (key === 'on' && typeof value === 'object') {
      for (const [evt, handler] of Object.entries(value)) {
        node.addEventListener(evt, handler);
      }
    } else if (key in node && key !== 'list' && typeof value !== 'string') {
      node[key] = value;
    } else {
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }

  append(node, children);
  return node;
}

/** Append children of any shape (node, string, nested arrays, nullish). */
export function append(parent, children) {
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(parent, child);
    else if (child instanceof Node) parent.appendChild(child);
    else parent.appendChild(document.createTextNode(String(child)));
  }
  return parent;
}

export const frag = (children) => append(document.createDocumentFragment(), children);

export const qs = (selector, scope = document) => scope.querySelector(selector);
export const qsa = (selector, scope = document) => [...scope.querySelectorAll(selector)];

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

/** Focusable elements inside a container (for modal focus trapping). */
export function focusables(scope) {
  return qsa(
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]),' +
      ' select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    scope
  ).filter((node) => node.offsetParent !== null || node === document.activeElement);
}

/** True when the user (or the OS) has asked for less motion. */
export function prefersReducedMotion() {
  return (
    document.documentElement.dataset.motion === 'reduced' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Resolve after an element's animations finish (or immediately if reduced). */
export function afterAnimations(node, fallbackMs = 200) {
  if (prefersReducedMotion() || !node.getAnimations) return Promise.resolve();
  const anims = node.getAnimations({ subtree: false });
  if (!anims.length) return new Promise((r) => setTimeout(r, fallbackMs));
  return Promise.allSettled(anims.map((a) => a.finished));
}

export const uid = (prefix = 'id') =>
  `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
