/**
 * NOVA — motion engine (Phase 6, M6.3 → M6.6).
 *
 * Everything in the product that moves under script moves through here. The
 * module owns three things and nothing else:
 *
 *   1. the reduced-motion decision (both signals, one answer),
 *   2. a damped-spring integrator, sampled into WAAPI keyframes,
 *   3. the small set of choreographies the shell needs: travel, fade, FLIP,
 *      and the one-shot theme cross-fade.
 *
 * It hard-codes no duration and no easing. Durations, springs, distances,
 * scales, stiffness, damping, mass and the overshoot ceiling are all read
 * from css/nova-tokens.css, so retiming the product is a token edit.
 *
 * It also never assumes it is running in a browser that can animate: every
 * entry point degrades to "place the element in its final state", which is
 * exactly what a reduced-motion user gets. Motion is never load-bearing.
 */

import { prefersReducedMotion } from './dom.js';

const ROOT = () => document.documentElement;

/**
 * Read a custom property off <html>, trimmed.
 * Reached through `window.` on purpose: the codebase never assumes bare
 * browser globals, and a motion helper must not be the reason a non-browser
 * runtime (or an embedded webview) throws.
 */
const token = (name) => {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return '';
  return window.getComputedStyle(ROOT()).getPropertyValue(name).trim();
};

/** A numeric token, with a caller-supplied fallback when it cannot be read. */
function numberOf(name, fallback) {
  const value = Number(String(token(name)).replace(/[a-z%]+$/i, ''));
  return Number.isFinite(value) && value !== 0 ? value : fallback;
}

/** Milliseconds from a duration token; 0 when the token is missing or zeroed. */
export function durationOf(name) {
  const raw = token(name);
  const ms = Number(String(raw).replace('ms', ''));
  return Number.isFinite(ms) ? ms : 0;
}

/** Easing from a spring token, with a safe linear default. */
export const easingOf = (name) => token(name) || 'linear';

/**
 * Motion is off when the OS asks for it, when the student asked for it in
 * Settings, or when the tokens themselves have collapsed to zero.
 */
export function motionOff() {
  // No readable tokens (or a zeroed duration) means: place it, do not animate.
  return prefersReducedMotion() || ROOT().dataset.motion === 'reduced' || durationOf('--nova-dur-3') === 0;
}

/** Can this element actually be animated by the engine we are running on? */
const animatable = (el) => Boolean(el) && typeof el.animate === 'function';

/* ==========================================================================
   SPRING PHYSICS
   ========================================================================== */

/** Fallback physics, used only when the tokens cannot be read at all. */
const FALLBACK = {
  snap: { stiffness: 2600, damping: 102 },
  glide: { stiffness: 1100, damping: 71 },
  settle: { stiffness: 420, damping: 31 },
};

/** Integration step, in seconds: 240 Hz, four substeps per displayed frame. */
const STEP = 1 / 240;

/** Sampling step, in seconds: one keyframe per displayed frame at 60 Hz. */
const SAMPLE = 1 / 60;

/**
 * The physical parameters of a named spring, read from the token layer.
 * @param {'snap'|'glide'|'settle'} preset
 */
export function springProfile(preset = 'glide') {
  const base = FALLBACK[preset] ? preset : 'glide';
  return {
    name: base,
    mass: numberOf('--nova-spring-mass', 1),
    stiffness: numberOf(`--nova-spring-${base}-stiffness`, FALLBACK[base].stiffness),
    damping: numberOf(`--nova-spring-${base}-damping`, FALLBACK[base].damping),
    /** Damping ratio: < 1 overshoots, 1 is critical, > 1 cannot overshoot. */
    get zeta() {
      return this.damping / (2 * Math.sqrt(this.stiffness * this.mass));
    },
  };
}

/**
 * Integrate a damped harmonic oscillator from 0 to 1 and sample it.
 *
 * Semi-implicit Euler at a fixed 240 Hz step: stable for every profile Nova
 * ships, and deterministic, which matters because the result is asserted in
 * tests rather than eyeballed.
 *
 * The curve is clamped to the overshoot ceiling from the token layer, so no
 * amount of tuning can turn a Nova spring into a bounce.
 *
 * @param {'snap'|'glide'|'settle'} preset
 * @returns {{progress: number[], velocity: number[], duration: number, profile: object}}
 *          `progress` is 0 → 1; `velocity` is SIGNED and normalised to its own
 *          peak, so a caller can tell "moving toward the target" from
 *          "recoiling after passing it" — that sign is what turns a stretch
 *          into squash-and-stretch; `duration` is milliseconds clamped into
 *          the token duration range.
 */
export function springCurve(preset = 'glide') {
  const profile = springProfile(preset);
  const ceiling = numberOf('--nova-overshoot', 0.06);
  const floor = durationOf('--nova-dur-2') || 0;
  const cap = durationOf('--nova-dur-5') || 0;

  const progress = [];
  const velocity = [];

  let x = 0;
  let v = 0;
  let elapsed = 0;
  let sinceSample = 0;
  const maxSeconds = cap ? cap / 1000 : 0.5;
  /* Settled means "close enough that another frame would not be visible".
     Both are fractions of the total distance: on a 70px hop, 1% is 0.7px and
     0.3/s is 21px per second — a tenth of a pixel per frame. Solver
     tolerances, not design timings: the visible duration is decided by the
     physics above and clamped to the duration tokens below. */
  const restPosition = 0.01;
  const restVelocity = 0.3;

  progress.push(0);
  velocity.push(0);

  while (elapsed < maxSeconds) {
    const force = profile.stiffness * (1 - x) - profile.damping * v;
    v += (force / profile.mass) * STEP;
    x += v * STEP;
    elapsed += STEP;
    sinceSample += STEP;

    if (sinceSample >= SAMPLE) {
      sinceSample = 0;
      progress.push(Math.min(1 + ceiling, Math.max(-ceiling, x)));
      velocity.push(v);
    }
    if (Math.abs(1 - x) < restPosition && Math.abs(v) < restVelocity) break;
  }

  // The object always ends exactly on its target, whatever the integrator did.
  progress.push(1);
  velocity.push(0);

  const peak = velocity.reduce((max, value) => Math.max(max, Math.abs(value)), 0) || 1;
  const normalised = velocity.map((value) => value / peak);

  let ms = Math.round(elapsed * 1000);
  if (cap) ms = Math.min(ms, cap);
  if (floor) ms = Math.max(ms, floor);

  return { progress, velocity: normalised, duration: ms, profile };
}

/**
 * Run a spring-timed WAAPI animation.
 *
 * `frames` is a function of (progress, velocity, index) returning one keyframe
 * object, so a caller can derive anything it likes — position, scale, opacity —
 * from the same physics.
 *
 * @param {HTMLElement} el
 * @param {(progress: number, velocity: number) => object} frames
 * @param {{preset?: string, duration?: number, onFinish?: Function}} [options]
 * @returns {Animation|null} null when motion is off or the engine cannot animate
 */
export function spring(el, frames, options = {}) {
  const { preset = 'glide', onFinish } = options;
  if (motionOff() || !animatable(el)) {
    onFinish?.();
    return null;
  }

  const curve = springCurve(preset);
  const last = curve.progress.length - 1;
  const keyframes = curve.progress.map((progress, index) => ({
    ...frames(progress, curve.velocity[index]),
    offset: index / last,
    easing: 'linear',
  }));

  const ms = options.duration || curve.duration;
  const animation = el.animate(keyframes, { duration: ms, fill: 'none', easing: 'linear' });
  animation.addEventListener('finish', () => onFinish?.(), { once: true });
  animation.addEventListener('cancel', () => onFinish?.(), { once: true });
  return animation;
}

/* ==========================================================================
   CHOREOGRAPHY
   ========================================================================== */

/**
 * Move a glass object from one x to another.
 *
 * The choreography is the one described in the spec: it stretches along the
 * axis of travel, glides, overshoots by a hair, then settles. Since M6.6 the
 * path is a sampled spring rather than a four-step bezier, and the stretch is
 * derived from the object's *actual* velocity at each sampled frame — so it is
 * widest where it is fastest and perfectly round the moment it stops. The
 * amount of stretch still scales with the distance covered and is hard-capped,
 * so a neighbouring hop stays calm and a long jump reads as effort.
 *
 * Because the velocity is signed, the object also squashes very slightly while
 * it recoils from its overshoot, then is exactly round at rest: the M6.3
 * choreography, now produced by the physics instead of scripted into it.
 *
 * @param {HTMLElement} el
 * @param {{from: number, to: number, distanceRatio?: number, onFinish?: Function}} options
 * @returns {Animation|null} null when motion is off (the element is placed instantly)
 */
export function travel(el, { from, to, distanceRatio = 0, onFinish } = {}) {
  const place = (x, scale = 1) => {
    el.style.transform = `translate3d(${x}px, 0, 0) scaleX(${scale})`;
  };

  if (motionOff() || from === to || !animatable(el)) {
    place(to);
    onFinish?.();
    return null;
  }

  /* Only one animation may ever run on the bubble: retargeting mid-flight
     replaces the trip, it does not race it. */
  if (typeof el.getAnimations === 'function') {
    for (const running of el.getAnimations()) running.cancel();
  }

  const stretch = Math.min(0.16, Math.max(0.04, Math.abs(distanceRatio) * 0.28));

  const animation = spring(
    el,
    (progress, velocity) => ({
      transform: `translate3d(${from + (to - from) * progress}px, 0, 0) scaleX(${1 + stretch * velocity})`,
    }),
    { preset: 'settle' }
  );

  // The style is the source of truth; the animation only decorates the trip.
  place(to);
  if (!animation) {
    onFinish?.();
    return null;
  }
  animation.addEventListener('finish', () => onFinish?.(), { once: true });
  animation.addEventListener('cancel', () => onFinish?.(), { once: true });
  return animation;
}

/**
 * Fade a glass object in or out without moving it — used when the selection
 * leaves the bar entirely (a route that has no destination in it).
 * @returns {Animation|null}
 */
export function fade(el, { to = 1 } = {}) {
  const from = typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
    ? Number(window.getComputedStyle(el).opacity) || 0
    : 0;
  el.style.opacity = String(to);
  if (motionOff() || from === to || !animatable(el)) return null;
  return el.animate(
    [{ opacity: from }, { opacity: to }],
    { duration: durationOf('--nova-dur-2'), easing: easingOf('--nova-spring-snap'), fill: 'none' }
  );
}

/**
 * FLIP: let the layout change, then animate the difference away.
 *
 * Used where elements are repositioned by something other than an animation —
 * the toast stack closing a gap, for instance. Only `transform` is animated:
 * the browser has already done the layout by the time the first frame runs, so
 * the motion itself costs nothing but compositing.
 *
 * @param {HTMLElement[]} nodes    elements whose position may change
 * @param {Function} mutate        the change to apply (called synchronously)
 * @param {{preset?: string}} [options]
 * @returns {Animation[]} the animations that were started (possibly none)
 */
export function flip(nodes, mutate, options = {}) {
  const list = [...nodes];

  const measurable = typeof window !== 'undefined' && list.every((node) => node.getBoundingClientRect);
  if (motionOff() || !measurable) {
    mutate();
    return [];
  }

  const first = list.map((node) => node.getBoundingClientRect());
  mutate();
  const animations = [];

  list.forEach((node, index) => {
    if (!node.isConnected || !animatable(node)) return;
    const last = node.getBoundingClientRect();
    const dx = first[index].left - last.left;
    const dy = first[index].top - last.top;
    // Sub-pixel drift is not movement; animating it only costs a layer.
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const animation = spring(
      node,
      (progress) => ({
        transform: `translate3d(${dx * (1 - progress)}px, ${dy * (1 - progress)}px, 0)`,
      }),
      { preset: options.preset || 'glide' }
    );
    if (animation) animations.push(animation);
  });

  return animations;
}

/**
 * Cross-fade the whole interface for exactly one duration after a theme change.
 *
 * The flag lives on <html> so css/nova-motion.css can scope a paint-only
 * transition to that window and to nothing else: a permanent colour transition
 * on every element would tax every hover, every press and every re-render for
 * the rest of the session.
 *
 * @returns {number|null} the timer id, or null when nothing was scheduled
 */
export function themeShift() {
  if (typeof window === 'undefined') return null;
  const root = ROOT();
  if (motionOff()) {
    delete root.dataset.novaThemeShift;
    return null;
  }
  const ms = durationOf('--nova-dur-3');
  if (!ms) return null;

  root.dataset.novaThemeShift = 'on';
  if (themeShift.timer) window.clearTimeout(themeShift.timer);
  themeShift.timer = window.setTimeout(() => {
    delete root.dataset.novaThemeShift;
    themeShift.timer = null;
  }, ms);
  return themeShift.timer;
}
themeShift.timer = null;
