/**
 * Inline SVG icon set (24x24, 1.5–1.7 stroke, currentColor).
 * Bundled as code so the app has zero network dependencies and works
 * offline — no icon font, no CDN, no external requests.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const PATHS = {
  home: '<path d="M4 10.2 12 4l8 6.2V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H18a1 1 0 0 1 1 1v13"/><path d="M5 4.5V18a2.5 2.5 0 0 1 2.5-2.5H19V21H7.5A2.5 2.5 0 0 1 5 18.5z"/>',
  check: '<path d="M9 5h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h1z"/><path d="M9 4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6H9z"/><path d="m9.5 13 1.8 1.8 3.4-3.6"/>',
  sparkle: '<path d="M12 3.5 13.6 8 18 9.6 13.6 11.2 12 15.7 10.4 11.2 6 9.6 10.4 8z"/><path d="M18 15.5l.7 1.9 1.8.7-1.8.7-.7 1.9-.7-1.9-1.8-.7 1.8-.7z"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 14.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  calendar:
    '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3.5v3M16 3.5v3"/>',
  note: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3h6.9L19 7.6v11A2.4 2.4 0 0 1 16.6 21H7.5A2.5 2.5 0 0 1 5 18.5z"/><path d="M14 3.2V8h4.8M8.5 12.5h7M8.5 16h4.5"/>',
  exam: '<path d="M12 4 3.5 8 12 12l8.5-4z"/><path d="M6.5 10.2V15c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.8M20.5 8v5.5"/>',
  presence:
    '<path d="M4 19v-1.2A3.8 3.8 0 0 1 7.8 14h2.4a3.8 3.8 0 0 1 3.8 3.8V19"/><circle cx="9" cy="8" r="3.2"/><path d="m16 12.5 1.7 1.7 3.3-3.4"/>',
  target:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  timer:
    '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4h3M9.5 2.5h5M18.5 6.2l1.6-1.6"/>',
  palette:
    '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.4-.5-.7-.5-1.2 0-.9.7-1.6 1.7-1.6h1.6a4.4 4.4 0 0 0 4.4-4.4c0-3.8-3.8-6.9-8.5-6.9z"/><circle cx="7.8" cy="11.3" r="1"/><circle cx="10.6" cy="7.6" r="1"/><circle cx="15" cy="8.4" r="1"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  moon: '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.4 8.4 0 1 0 20 14.2z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/>',
  device: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M10 17.5h4"/>',
  layers:
    '<path d="M12 3.5 3.5 8 12 12.5 20.5 8z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/>',
  chart:
    '<path d="M4 20V4M4 20h16"/><path d="M8.5 16.5v-4M12.5 16.5v-8M16.5 16.5v-5.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.4"/>',
  trash:
    '<path d="M4.5 7h15M9.5 7V5.4A1.4 1.4 0 0 1 10.9 4h2.2a1.4 1.4 0 0 1 1.4 1.4V7"/><path d="M6.5 7h11l-.8 12.1a1.9 1.9 0 0 1-1.9 1.8H9.2a1.9 1.9 0 0 1-1.9-1.8z"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15"/>',
  edit: '<path d="M4.5 19.5h4l10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M13.5 6.5l4 4"/>',
  pin: '<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/>',
  user: '<circle cx="12" cy="8" r="3.4"/><path d="M4.8 20v-1.2A4.3 4.3 0 0 1 9.1 14.5h5.8a4.3 4.3 0 0 1 4.3 4.3V20"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.4l-1.4 1.4"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.6l1.4-1.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>',
  alert: '<path d="M12 4.8 3.6 19.2h16.8z"/><path d="M12 10v4.2M12 16.8v.2"/>',
  chevronRight: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  chevronLeft: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
  list: '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2"/>',
  flag: '<path d="M6 21V4.5M6 5h10.5l-2 3.5 2 3.5H6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  sort: '<path d="M7 4.5v15M7 19.5 4 16.5M7 4.5l3 3M17 19.5v-15M17 4.5l3 3M17 19.5l-3-3"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  pinned: '<path d="M9 4h6l-.7 5.2 3.2 3.1H13v6.2L12 21l-1-2.5V12.3H6.5l3.2-3.1z"/>',
  inbox: '<path d="M4 13.5 6.2 5.6A2 2 0 0 1 8.1 4h7.8a2 2 0 0 1 1.9 1.6L20 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 13.5h4l1.2 2.2h5.6L16 13.5h4"/>',
};

/**
 * Build an <svg> icon element.
 * @param {keyof typeof PATHS} name
 * @param {{class?: string, size?: number, title?: string}} [opts]
 */
export function icon(name, opts = {}) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (opts.size) {
    svg.setAttribute('width', opts.size);
    svg.setAttribute('height', opts.size);
  }
  if (opts.class) svg.setAttribute('class', opts.class);
  svg.innerHTML = PATHS[name] || PATHS.info;
  return svg;
}

export const hasIcon = (name) => Object.hasOwn(PATHS, name);
export const iconNames = () => Object.keys(PATHS);
