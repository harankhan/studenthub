/**
 * NOVA — glass engine runtime (Phase 6, M6.2).
 *
 * Decides, once, what this device can actually afford, and records the answer
 * on <html> so the material layer can style against it:
 *
 *   data-nova-glass      "on" | "off"   real backdrop blur is in use
 *   data-nova-refraction "on" | "off"   the nav bubble may refract (T4 only)
 *
 * Policy: performance beats the effect. If the engine cannot parse an SVG
 * filter inside backdrop-filter, or the user asked for reduced motion, or the
 * device reports very little memory, refraction is simply not switched on and
 * the CSS fallback renders a clean, intentional pane instead.
 *
 * This module owns no DOM of its own beyond two attributes and the `scale`
 * of the shared filter, and it touches no storage.
 */

const ROOT = () => document.documentElement;

/** Refraction is not worth it below this reported memory (GB). */
const MIN_DEVICE_MEMORY = 2;

/** Ask the engine what it supports; never assume from the user agent. */
export function probeGlass() {
  const supportsCss = typeof CSS !== 'undefined' && typeof CSS.supports === 'function';

  const backdrop = supportsCss
    ? CSS.supports('backdrop-filter: blur(1px)') || CSS.supports('-webkit-backdrop-filter: blur(1px)')
    : false;

  /* Parsing is the honest test: some engines accept `backdrop-filter` but drop
     a url() reference, which would leave the bubble unrefracted but styled as
     though it were. */
  const filterUrl = supportsCss
    ? CSS.supports('backdrop-filter: url("#nova-refraction")') ||
      CSS.supports('-webkit-backdrop-filter: url("#nova-refraction")')
    : false;

  const svgFilters =
    typeof SVGFEDisplacementMapElement !== 'undefined' &&
    typeof SVGFETurbulenceElement !== 'undefined';

  const memory = typeof navigator !== 'undefined' && navigator.deviceMemory
    ? navigator.deviceMemory
    : null;

  return {
    backdrop,
    filterUrl,
    svgFilters,
    memory,
    /** The filter element must actually be in the document to be referenced. */
    defs: Boolean(document.getElementById('nova-refraction')),
  };
}

/** Both the OS preference and the in-app setting suppress motion effects. */
export function motionReduced() {
  const stored = ROOT().dataset.motion === 'reduced';
  const system =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  return stored || system;
}

/** Should the single refracted element be allowed to refract right now? */
export function refractionAllowed(caps = probeGlass()) {
  if (!caps.backdrop || !caps.filterUrl || !caps.svgFilters || !caps.defs) return false;
  if (caps.memory !== null && caps.memory < MIN_DEVICE_MEMORY) return false;
  return !motionReduced();
}

/**
 * Keep the SVG displacement scale in step with --nova-glass-refract, so the
 * token file remains the single source of truth for the material.
 */
function syncRefractionScale() {
  const map = document.querySelector('#nova-refraction feDisplacementMap');
  if (!map) return null;
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return null;
  const token = window.getComputedStyle(ROOT()).getPropertyValue('--nova-glass-refract').trim();
  const scale = Number(token);
  if (!Number.isFinite(scale)) return null;
  map.setAttribute('scale', String(scale));
  return scale;
}

/**
 * Apply the decision to <html>. Safe to call repeatedly.
 * @returns {{glass: boolean, refraction: boolean, caps: object}}
 */
export function applyGlassFlags() {
  const caps = probeGlass();
  const glass = caps.backdrop;
  const refraction = refractionAllowed(caps);

  ROOT().dataset.novaGlass = glass ? 'on' : 'off';
  ROOT().dataset.novaRefraction = refraction ? 'on' : 'off';
  if (refraction) syncRefractionScale();

  return { glass, refraction, caps };
}

/**
 * Start the engine. Called once from the bootstrap, before the first view is
 * rendered, and re-evaluated when the motion preference changes so the bubble
 * stops refracting the moment a student asks for less motion.
 */
export function initNova() {
  const state = applyGlassFlags();

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => applyGlassFlags();
    if (typeof query.addEventListener === 'function') query.addEventListener('change', onChange);
    else if (typeof query.addListener === 'function') query.addListener(onChange);
  }

  /* The in-app setting writes data-motion on <html>; follow it. */
  if (typeof MutationObserver === 'function') {
    new MutationObserver(() => applyGlassFlags()).observe(ROOT(), {
      attributes: true,
      attributeFilter: ['data-motion'],
    });
  }

  return state;
}
