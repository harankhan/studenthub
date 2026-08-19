/**
 * NOVA — icon registry (Phase 6, M6.4).
 *
 * One monochrome, iOS-inspired family. Every glyph is drawn on the same
 * 24×24 grid, inside an 18–20px optical box, with a single stroke weight and
 * rounded caps and joins, so a row of icons reads as one typeface rather than
 * as a collection.
 *
 * Rules every glyph obeys (enforced by tests/phase6-m4-icons.mjs):
 *   • viewBox "0 0 24 24", no width/height baked in
 *   • stroke only, `currentColor`, `fill="none"` — the theme decides the ink
 *   • stroke-width 1.6, linecap and linejoin "round"
 *   • no colour literal anywhere, no gradient, no filter, no emoji
 *   • geometry is identical in dark and light: only the ink changes
 *
 * Bundled as code: no icon font, no sprite sheet, no network request, no
 * dependency. This module is the single source of truth — nothing in the app
 * is allowed to hand-write SVG markup for an icon.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The one geometry every Nova icon is drawn with. */
export const NOVA_ICON_GEOMETRY = Object.freeze({
  viewBox: '0 0 24 24',
  stroke: 'currentColor',
  strokeWidth: '1.6',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  fill: 'none',
});

const PATHS = {
  /* ---- Destinations ---------------------------------------------------- */
  home:
    '<path d="M4 10.6 12 4.4l8 6.2"/><path d="M6.1 9.8V18a1.8 1.8 0 0 0 1.8 1.8h8.2a1.8 1.8 0 0 0 1.8-1.8V9.8"/><path d="M10 19.8v-4.3a2 2 0 0 1 4 0v4.3"/>',
  book:
    '<path d="M5 5.6A1.6 1.6 0 0 1 6.6 4H18a1 1 0 0 1 1 1v12.4"/><path d="M5 5.6v11.8A2.6 2.6 0 0 1 7.6 14.8H19"/><path d="M7.6 14.8A2.6 2.6 0 0 0 5 17.4 2.6 2.6 0 0 0 7.6 20H19v-5.2"/>',
  check:
    '<path d="M9 4.8h6"/><rect x="5.2" y="4.8" width="13.6" height="15" rx="2.6"/><path d="M9 4.8V4a1.4 1.4 0 0 1 1.4-1.4h3.2A1.4 1.4 0 0 1 15 4v.8"/><path d="m9.4 12.4 1.9 1.9 3.6-3.9"/>',
  sparkle:
    '<path d="M11.2 4.2a.4.4 0 0 1 .8 0l.9 3a3 3 0 0 0 2 2l3 .9a.4.4 0 0 1 0 .8l-3 .9a3 3 0 0 0-2 2l-.9 3a.4.4 0 0 1-.8 0l-.9-3a3 3 0 0 0-2-2l-3-.9a.4.4 0 0 1 0-.8l3-.9a3 3 0 0 0 2-2z"/><path d="M17.6 15.4a.3.3 0 0 1 .6 0l.4 1.3a1.6 1.6 0 0 0 1 1l1.3.4a.3.3 0 0 1 0 .6l-1.3.4a1.6 1.6 0 0 0-1 1l-.4 1.3a.3.3 0 0 1-.6 0l-.4-1.3a1.6 1.6 0 0 0-1-1l-1.3-.4a.3.3 0 0 1 0-.6l1.3-.4a1.6 1.6 0 0 0 1-1z"/>',
  calendar:
    '<rect x="3.6" y="5.4" width="16.8" height="15" rx="3"/><path d="M3.6 10.2h16.8"/><path d="M8.2 3.4v3.6M15.8 3.4v3.6"/><path d="M8 14.2h.01M12 14.2h.01M16 14.2h.01M8 17.2h.01M12 17.2h.01"/>',
  note:
    '<path d="M5.4 6.2A2.6 2.6 0 0 1 8 3.6h5.6L18.6 8.6v9.2A2.6 2.6 0 0 1 16 20.4H8a2.6 2.6 0 0 1-2.6-2.6z"/><path d="M13.4 3.8v3.4a1.6 1.6 0 0 0 1.6 1.6h3.4"/><path d="M8.8 13h6.4M8.8 16.2h4.2"/>',
  exam:
    '<path d="M12 4.2 3.4 8.2 12 12.2l8.6-4z"/><path d="M6.8 10.4v4.2c0 1.7 2.3 2.9 5.2 2.9s5.2-1.2 5.2-2.9v-4.2"/><path d="M20.6 8.4v5.2"/>',
  presence:
    '<circle cx="9.4" cy="8.4" r="3.4"/><path d="M3.8 19.6v-1a4 4 0 0 1 4-4h3.2"/><path d="m14.6 16.8 2 2 3.6-3.9"/>',
  target:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1"/>',
  timer:
    '<circle cx="12" cy="13" r="7.6"/><path d="M12 9.2V13l2.6 1.6"/><path d="M9.6 2.8h4.8"/>',
  stopwatch:
    '<circle cx="12" cy="13.4" r="7.2"/><path d="M12 9.8v3.6"/><path d="M9.8 2.8h4.4"/><path d="M12 2.8v2.6"/><path d="m18 7.4 1.4-1.4"/>',
  palette:
    '<path d="M12 3.6a8.4 8.4 0 0 0 0 16.8c1.2 0 1.9-.8 1.9-1.8 0-.5-.2-.9-.5-1.2a1.7 1.7 0 0 1-.5-1.2c0-1 .8-1.7 1.8-1.7h1.5a4.4 4.4 0 0 0 4.2-4.4c0-3.7-3.8-6.5-8.4-6.5z"/><circle cx="8" cy="11.4" r="1"/><circle cx="10.8" cy="7.8" r="1"/><circle cx="15" cy="8.6" r="1"/>',

  /* ---- Shell & controls ------------------------------------------------- */
  menu: '<path d="M4.4 7.2h15.2M4.4 12h15.2M4.4 16.8h15.2"/>',
  close: '<path d="m6.6 6.6 10.8 10.8M17.4 6.6 6.6 17.4"/>',
  plus: '<path d="M12 5.2v13.6M5.2 12h13.6"/>',
  minus: '<path d="M5.2 12h13.6"/>',
  search: '<circle cx="11" cy="11" r="6.4"/><path d="m15.8 15.8 3.8 3.8"/>',
  edit:
    '<path d="M4.6 19.4h3.8L19 8.8a2.4 2.4 0 0 0-3.4-3.4L5 16v3.4z"/><path d="m14.6 6.8 2.6 2.6"/>',
  trash:
    '<path d="M4.6 6.8h14.8"/><path d="M9.6 6.8V5.4A1.6 1.6 0 0 1 11.2 3.8h1.6a1.6 1.6 0 0 1 1.6 1.6v1.4"/><path d="M6.6 6.8h10.8l-.8 12a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z"/><path d="M10.4 10.6v6M13.6 10.6v6"/>',
  chevronRight: '<path d="m9.6 5.6 6.4 6.4-6.4 6.4"/>',
  chevronLeft: '<path d="M14.4 5.6 8 12l6.4 6.4"/>',
  chevronDown: '<path d="m5.6 9.6 6.4 6.4 6.4-6.4"/>',
  chevronUp: '<path d="m5.6 14.4 6.4-6.4 6.4 6.4"/>',
  checkmark: '<path d="m5.4 12.6 4.2 4.2 9-9.6"/>',
  checkbox: '<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="4.4"/><path d="m8.6 12.2 2.4 2.4 4.6-5"/>',
  clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.4V12l3 1.8"/>',
  alert: '<path d="M12 4.6 3.8 19h16.4z"/><path d="M12 10v4M12 16.6v.2"/>',
  info: '<circle cx="12" cy="12" r="8.2"/><path d="M12 11.2v5M12 7.9v.2"/>',
  about:
    '<rect x="3.8" y="3.8" width="16.4" height="16.4" rx="5"/><path d="M12 11.2v5M12 7.9v.2"/>',
  mail:
    '<rect x="3.4" y="5.6" width="17.2" height="12.8" rx="3"/><path d="m4.4 8 6.6 4.6a1.8 1.8 0 0 0 2 0L19.6 8"/>',
  link:
    '<path d="M10.2 13.8a3.9 3.9 0 0 0 5.6 0l2.8-2.8a3.9 3.9 0 0 0-5.6-5.6l-1.3 1.3"/><path d="M13.8 10.2a3.9 3.9 0 0 0-5.6 0L5.4 13a3.9 3.9 0 0 0 5.6 5.6l1.3-1.3"/>',
  user: '<circle cx="12" cy="8.2" r="3.6"/><path d="M4.8 20v-1a4.4 4.4 0 0 1 4.4-4.4h5.6A4.4 4.4 0 0 1 19.2 19v1"/>',
  device: '<rect x="6" y="2.8" width="12" height="18.4" rx="3"/><path d="M10.4 18.2h3.2"/>',
  download: '<path d="M12 4.2v10.4"/><path d="m7.8 10.6 4.2 4.2 4.2-4.2"/><path d="M4.6 19.4h14.8"/>',
  undo: '<path d="M4.4 9.2h9.4a5.6 5.6 0 1 1 0 11.2H8.4"/><path d="m8.2 4.6-3.8 4.6 3.8 4.6"/>',
  sort: '<path d="M7.2 4.6v14.8"/><path d="m3.8 8 3.4-3.4L10.6 8"/><path d="M16.8 19.4V4.6"/><path d="m13.4 16 3.4 3.4 3.4-3.4"/>',
  list: '<path d="M9 6.6h10.6M9 12h10.6M9 17.4h10.6"/><path d="M4.6 6.6h.01M4.6 12h.01M4.6 17.4h.01"/>',
  grid:
    '<rect x="3.8" y="3.8" width="7" height="7" rx="2.2"/><rect x="13.2" y="3.8" width="7" height="7" rx="2.2"/><rect x="3.8" y="13.2" width="7" height="7" rx="2.2"/><rect x="13.2" y="13.2" width="7" height="7" rx="2.2"/>',
  layers: '<path d="M12 3.8 3.8 8 12 12.2 20.2 8z"/><path d="m3.8 12.6 8.2 4.2 8.2-4.2"/><path d="m3.8 17 8.2 4.2 8.2-4.2"/>',
  chart: '<path d="M4.4 4.4v15.2h15.2"/><path d="M8.6 16.4v-4M12.4 16.4v-7.6M16.2 16.4v-5.2"/>',
  flag: '<path d="M6 20.4V4.2"/><path d="M6 5h10.6l-2 3.6 2 3.6H6"/>',
  pin: '<path d="M12 21c0-4.4 5.2-7.6 5.2-11.4A5.2 5.2 0 0 0 6.8 9.6C6.8 13.4 12 16.6 12 21z"/><circle cx="12" cy="9.6" r="2.2"/>',
  pinned:
    '<path d="M9.4 3.8h5.2l-.7 5 3 2.8h-4.3V21L12 17.8 11.4 21v-9.4H7.1l3-2.8z"/>',
  eye: '<path d="M2.8 12S6.4 5.8 12 5.8 21.2 12 21.2 12 17.6 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="3.1"/>',
  inbox:
    '<path d="M4.2 13.6 6.4 6a2.2 2.2 0 0 1 2.1-1.6h7a2.2 2.2 0 0 1 2.1 1.6l2.2 7.6v4.2a2.2 2.2 0 0 1-2.2 2.2H6.4a2.2 2.2 0 0 1-2.2-2.2z"/><path d="M4.2 13.6h4.2l1.2 2.4h4.8l1.2-2.4h4.2"/>',
  settings:
    '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.2v2.2M12 18.6v2.2M20.8 12h-2.2M5.4 12H3.2M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6M18.2 18.2l-1.6-1.6M7.4 7.4 5.8 5.8"/>',
  moon: '<path d="M20 14.4A8.4 8.4 0 0 1 9.6 4 8.5 8.5 0 1 0 20 14.4z"/>',
  sun:
    '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/>',
};

/**
 * Aliases: one glyph, several jobs. Cheaper and more consistent than drawing
 * a second picture of the same idea.
 */
const ALIASES = {
  back: 'chevronLeft',
  forward: 'chevronRight',
  add: 'plus',
  delete: 'trash',
  preview: 'eye',
  contact: 'mail',
  theme: 'moon',
  progress: 'chart',
  subjects: 'book',
  tasks: 'check',
  notes: 'note',
  exams: 'exam',
  attendance: 'presence',
  goals: 'target',
  focus: 'timer',
  ai: 'sparkle',
  dashboard: 'home',
};

const resolve = (name) => (PATHS[name] ? name : ALIASES[name] || null);

/**
 * Build an <svg> icon element.
 * @param {string} name
 * @param {{class?: string, size?: number, title?: string}} [opts]
 */
export function icon(name, opts = {}) {
  const key = resolve(name) || 'info';
  const svg = document.createElementNS(SVG_NS, 'svg');

  svg.setAttribute('viewBox', NOVA_ICON_GEOMETRY.viewBox);
  svg.setAttribute('fill', NOVA_ICON_GEOMETRY.fill);
  svg.setAttribute('stroke', NOVA_ICON_GEOMETRY.stroke);
  svg.setAttribute('stroke-width', NOVA_ICON_GEOMETRY.strokeWidth);
  svg.setAttribute('stroke-linecap', NOVA_ICON_GEOMETRY.strokeLinecap);
  svg.setAttribute('stroke-linejoin', NOVA_ICON_GEOMETRY.strokeLinejoin);
  svg.setAttribute('data-nova-icon', key);
  svg.setAttribute('focusable', 'false');

  /* Decorative by default: the accessible name lives on the control that owns
     the icon. A titled icon becomes an image with that name instead. */
  if (opts.title) {
    svg.setAttribute('role', 'img');
    const title = document.createElementNS(SVG_NS, 'title');
    title.textContent = opts.title;
    svg.appendChild(title);
  } else {
    svg.setAttribute('aria-hidden', 'true');
  }

  if (opts.size) {
    svg.setAttribute('width', opts.size);
    svg.setAttribute('height', opts.size);
  }
  if (opts.class) svg.setAttribute('class', opts.class);

  svg.insertAdjacentHTML('beforeend', PATHS[key]);
  return svg;
}

/** Raw path markup — for the two shell elements that own their own <svg>. */
export const iconPaths = (name) => PATHS[resolve(name) || 'info'];

export const hasIcon = (name) => Boolean(resolve(name));
export const iconNames = () => Object.keys(PATHS);
export const iconAliases = () => ({ ...ALIASES });
