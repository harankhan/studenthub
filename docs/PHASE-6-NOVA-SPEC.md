# NOVA — design language specification (Phase 6)

**Milestone of record:** M6.1 (token layer). Later milestones implement against this document; they do not renegotiate it.
**Applies to:** StudentHub v0.5.0 → v0.6.0. Data, storage, routing and feature behaviour are unchanged by Phase 6.

---

## 0. The one rule

> If the effect is more noticeable than the content, the effect is too strong.

Nova is a *material*, not a theme. It earns its appearance from translucency, blur, depth and light — never from colour, glow or gradient decoration.

---

## 1. Colour policy (locked)

| Rule | Detail |
|---|---|
| Monochrome interface | Black, white and neutral greys only. Every neutral token is achromatic: `|R−G| ≤ 2` and `|G−B| ≤ 2`, machine-verified in source **and** on rendered pixels. |
| Colour is meaning | The only chromatic tokens are `--nova-status-{ok,warn,danger}`. They mark state (target met / at risk / destructive), never decoration. |
| No accents | No blue, purple or neon. Nothing glows. No coloured shadows, no gradient backgrounds, no tinted glass. Selection is expressed by **material**, not hue. |
| Focus is neutral | `--nova-focus-ring` is white in dark, near-black in light. Focus is loud in luminance, silent in hue. |

Verified in M6.1: 33 neutral tokens audited in source, 16 re-audited after the engine resolved them, in both themes. Zero chromatic drift.

---

## 2. Token layer

`css/nova-tokens.css` is loaded last and defines values only — no selectors beyond `:root`.

### 2.1 Ink (text)

| Token | Dark | Light | Role |
|---|---|---|---|
| `--nova-ink-0` | `#f5f5f5` | `#111111` | headings, primary |
| `--nova-ink-1` | `#c9c9c9` | `#3c3c3c` | body |
| `--nova-ink-2` | `#9a9a9a` | `#6b6b6b` | meta, secondary |
| `--nova-ink-3` | `#6e6e6e` | `#8a8a8a` | disabled, hairline labels |

Four steps: enough for hierarchy, few enough to stay consistent.

### 2.2 Surfaces (opaque substrate behind the glass)

| Token | Dark | Light |
|---|---|---|
| `--nova-surface-0` | `#0b0b0b` | `#f4f4f4` |
| `--nova-surface-1` | `#131313` | `#ffffff` |
| `--nova-surface-2` | `#191919` | `#fafafa` |
| `--nova-surface-3` | `#202020` | `#ededed` |

Never pure `#000`: shadows and highlights need somewhere to live, and OLED smearing on scroll is real.

### 2.3 Tints (the substance of the glass)

| Token | Dark | Light |
|---|---|---|
| `--nova-tint-soft` | `rgba(255,255,255,.06)` | `rgba(255,255,255,.55)` |
| `--nova-tint-base` | `rgba(255,255,255,.10)` | `rgba(255,255,255,.70)` |
| `--nova-tint-strong` | `rgba(255,255,255,.16)` | `rgba(255,255,255,.86)` |

Dark glass = white light over a dark substrate. Light glass = white body with soft grey shading; its alpha is higher because a bright backdrop needs more body to stay legible.

### 2.4 Blur, saturation, edges, depth

| Token | Value | Note |
|---|---|---|
| `--nova-glass-blur-sm/md/lg` | 8 / 16 / 24px | 24px is a **ceiling**, not a suggestion |
| `--nova-glass-sat` | 118% dark, 112% light | restrained; keeps monochrome monochrome |
| `--nova-glass-border` | `rgba(255,255,255,.12)` / `rgba(0,0,0,.10)` | one hairline, never a heavy stroke |
| `--nova-glass-highlight-top` | `rgba(255,255,255,.28)` / `.90` | light from above |
| `--nova-glass-highlight-edge` | `rgba(255,255,255,.10)` / `.60` | rim |
| `--nova-glass-shadow-inner` | `rgba(0,0,0,.45)` / `.08` | thickness |
| `--nova-elev-0…4` | pure-black shadows, low alpha | no coloured shadows, ever |
| `--nova-glass-refract` | `7` dark / `6` light, `0` when reduced | displacement scale, M6.3 bubble only |

### 2.5 Geometry

`--nova-radius-xs 6 · sm 10 · md 14 · lg 20 · xl 28 · pill 999px` — one continuous family so controls, cards, sheets and the nav pill visibly belong together.

### 2.6 Motion

| Token | Value | Use |
|---|---|---|
| `--nova-spring-snap` | `cubic-bezier(.2,.9,.25,1)` | press / release |
| `--nova-spring-glide` | `cubic-bezier(.32,.72,0,1)` | travel, sheets |
| `--nova-spring-settle` | `cubic-bezier(.22,1.06,.3,1)` | arrival (peak 1.06 — physical, not bouncy) |
| `--nova-dur-1…5` | 90 / 140 / 220 / 320 / 480ms | feedback → control → travel → sheet → full surface |

**Reduced motion is a token concern.** Under `prefers-reduced-motion: reduce` *or* `:root[data-motion="reduced"]`, all five durations become `0ms`, all three springs become `linear`, refraction becomes `0`, and (M6.6) all four displacement steps become `0px`. No component has to remember.

### 2.6.1 Motion roles (M6.6 amendment)

A component never picks a duration. It picks a **role** — a (duration, easing) pair — and the role picks both.

| Role | = | Used by |
|---|---|---|
| `--nova-motion-feedback` | dur-1 + snap | press/release: buttons, icon buttons, pills, checkboxes, menu items, menu exit, tooltip entrance |
| `--nova-motion-control` | dur-2 + snap | hover, tint, selection ink, outgoing view |
| `--nova-motion-state` | dur-2 + glide | switch tracks, toast leaving |
| `--nova-motion-pop` | dur-2 + settle | menus and popovers arriving |
| `--nova-motion-travel` | dur-3 + glide | incoming view, scrims, progress fills, dialog/sheet exit |
| `--nova-motion-arrive` | dur-3 + settle | something lands: tick, switch thumb, nav glyph, toast, theme glyph |
| `--nova-motion-surface` | dur-4 + glide | the navigation drawer |
| `--nova-motion-present` | dur-4 + settle | sheet and dialog entrance |

### 2.6.2 Displacement and scale (M6.6 amendment)

`--nova-shift-1…4` = 4 / 8 / 12 / 20px — every offset any Nova animation may travel, zeroed under reduced motion.
`--nova-scale-press .975 · press-sm .94 · press-lg .995 · press-tap .92 · press-pill .97 · enter .985 · pop .96` — every scale a Nova animation may use. Nothing goes below 0.92.

### 2.6.3 Spring physics (M6.6 amendment)

The three cubic-beziers have physical counterparts, so a CSS transition and a scripted animation of the same role feel identical. `js/core/nova-motion.js` integrates a damped harmonic oscillator (semi-implicit Euler, 240 Hz) and samples it at 60 Hz into WAAPI keyframes.

| Preset | stiffness | damping | ζ | settles | overshoot |
|---|---|---|---|---|---|
| snap | 2600 | 102 | 1.00 | 150ms | none (critically damped) |
| glide | 1100 | 71 | 1.07 | 242ms | none (overdamped) |
| settle | 420 | 31 | 0.76 | 304ms | 1.9% |

`--nova-overshoot: 0.06` is a hard ceiling matching the 1.06 peak of `--nova-spring-settle`; the integrator clamps to it, so no amount of tuning can turn a Nova spring into a bounce.

**Motion is never load-bearing.** Every entry point in the engine degrades to "place the element in its final state" — which is exactly what a reduced-motion user gets.

---

## 3. Material tiers (implemented in M6.2)

Glass is not applied ad hoc. Five fixed recipes:

| Tier | Used by | Backdrop blur | Tint | Light | Depth | Refraction |
|---|---|---|---|---|---|---|
| **T0 chrome** | app bar, bottom bar, sidebar | `blur-md` + sat | soft | top sheen | elev-1 | no |
| **T1 overlay** | dialog, sheet, drawer, menu, toast | `blur-lg` + sat | base | sheen + rim | elev-3 | no |
| **T2 raised** | cards, list rows | **none** | soft | rim | elev-1 | no |
| **T3 inset** | inputs, selects, segmented track | none | strong | inner shadow | inset | no |
| **T4 bubble** | nav selection bubble only | `blur-sm` | base | rim + specular | elev-2 | **yes** |

**Performance contract:** at most **3** backdrop-blurred layers may be on screen at once; repeated list items never blur (T2 is tinted, not blurred); refraction exists on exactly one element in the entire product.

---

## 4. Navigation (M6.3 target)

* A floating rounded glass bar, detached from the screen edge, with the five destinations inside it: Home · Subjects · Tasks · AI · Settings.
* Selection is **one separate glass object** — a bubble that travels between destinations, stretches slightly along the axis of travel, morphs around the destination icon, and settles with `--nova-spring-settle`.
* The bar itself stays visually stable while the bubble moves; the bubble's refraction changes as it passes over different content.
* No accent fill, no glow. The selected icon reads as selected because the material in front of it changed, not because it turned blue.
* Keyboard: focus order unchanged, `aria-current="page"` retained, the bubble follows focus-driven navigation.
* Reduced motion: the bubble **snaps** to position with no travel, stretch or refraction.

---

## 5. Icons (M6.4 target)

One family. 24×24 grid, ~1.5px stroke, rounded caps and joins, consistent optical weight, no mixed metaphors, no external library, `icon()` API unchanged, every existing name still resolving, plus a new **About** glyph. Selection is never expressed by colouring an icon.

---

## 6. Components (M6.5 target)

Cards · buttons · inputs · selects · toggles · progress bars · progress rings · dialogs · sheets · menus · segmented controls · tabs · toasts · empty states · loading states · error states · tooltips.

Rule: **skin the existing class hooks** (`.btn`, `.card`, `.input`, `.modal`, `.toast`, …). New classes only where the interaction itself is new. The 2,175-assertion battery depends on those hooks; Nova is a material layer, not a rename.

---

## 7. Typography (rewritten by M6.7)

Researched against Apple's HIG *Typography* and the iOS/iPadOS Dynamic Type tables; translated to the web rather than copied.

**Family.** `-apple-system, BlinkMacSystemFont, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif` + emoji. No web font, no CDN, no `@font-face`, no bundled file — verified at runtime as **0 font requests, 0 external requests**. `"Inter"` was removed from the front of the legacy stack, where it had been overriding the platform face on Apple devices.

**Weights.** Four, each with one job: Regular 400 content · Medium 500 controls · Semibold 600 headings and card titles · Bold 700 page titles only. No Ultralight/Thin/Light, per HIG.

**The eleven text styles** (rendered px / weight / leading / tracking):

| Style | px | Weight | Leading | Tracking |
|---|---|---|---|---|
| large-title | 32 | 700 | 1.21 | −0.022em |
| title-1 | 26 | 700 | 1.21 | −0.020em |
| title-2 | 21 | 600 | 1.27 | −0.017em |
| title-3 | 19 | 600 | 1.25 | −0.014em |
| headline | 16 | 600 | 1.29 | −0.011em |
| body | 16 | 400 | 1.50 | −0.006em |
| callout | 15 | 400 | 1.40 | −0.005em |
| subheadline | 14 | 400 | 1.43 | −0.004em |
| footnote | 13 | 400 | 1.38 | −0.002em |
| caption | 12 | 400 | 1.33 | 0 |
| caption-2 | 11 | 400 | 1.27 | +0.005em |

Body is 1rem because 16px is the web's platform default the way 17pt is iOS's; the styles above it keep Apple's ratios to body, and headline is body's size at semibold exactly as on iOS. Below subheadline the ladder becomes absolute (13/12/11) because the bottom is governed by the 11pt legibility floor, not by a ratio.

**Dynamic Type, web equivalent.** Everything is rem, so the browser's text-size setting moves the whole ladder. The two largest roles blend rem with a fixed part so headings grow more slowly than body — measured at 200%: body ×2.00, page title ×1.62. Two sizes deliberately do **not** scale, both chrome: the tab-bar label (11px) and the app-bar wordmark (13px), following HIG's "people don't expect the tab titles to increase in size".

**Numbers.** Same typeface, tabular figures, applied to every hook where a number is aligned, compared or updated. Monospace survives on code only.

**Text and symbol.** Measured: nav 22px glyph : 11px label (2.0×), drawer 22:15 (1.47×), button 18:15 (1.2×) — all sharing a centre line to within 0px, all at the M6.4 1.6 stroke.

---

## 8. Accessibility invariants (never traded for aesthetics)

Skip link works and is first in the tab order · exactly one `<h1>` per route · `aria-current="page"` on the active destination · live-region route announcements · visible neutral focus ring on every interactive element · ≥36px effective touch targets · labelled fields, named buttons · dialogs keep the native `<dialog>` focus trap · text contrast meets the floors below in both themes.

### Measured contrast (Chromium, M6.1)

| Pair | Dark | Light | Floor |
|---|---|---|---|
| ink-0 on surface-0 | 18.05 | 17.17 | 7 |
| ink-0 on surface-1 | 17.04 | 18.88 | 7 |
| ink-1 on surface-0 | 11.89 | 10.03 | 4.5 |
| ink-1 on surface-1 | 11.22 | 11.03 | 4.5 |
| ink-2 on surface-0 | 6.99 | 4.85 | 4.5 |
| ink-2 on surface-1 | 6.60 | 5.33 | 4.5 |
| ink-3 on surface-0 | 3.86 | 3.14 | 3 |
| status ok / warn / danger | 10.56 / 10.62 / 7.81 | 4.88 / 5.24 / 5.94 | 4.5 |
| focus ring on surface-0 | 19.68 | 18.00 | 3 |

---

## 8b. Motion policy (M6.6)

Motion exists to answer one of three questions: **where did this come from**, **where did it go**, **did my tap register**. An animation that answers none of them is removed.

| Rule | Detail |
|---|---|
| One home | `css/nova-motion.css` is the only Nova layer that declares a `transition`, an `animation` or a `@keyframes`. Tokens, material, nav, icons and components declare none. |
| No invented timing | The motion layer contains no literal `ms`, no literal `s`, no literal `cubic-bezier`, no easing keyword. Every offset is a `--nova-shift-*`, every scale a `--nova-scale-*`. |
| Compositor first | Keyframes animate `transform` and `opacity` only. Transitions may additionally touch paint (colour, border, shadow, `outline-offset`, `stroke-dashoffset`). The single geometry transition in the product is `.progress__bar { transition: width }`, and `.progress` carries `contain: layout style` so it cannot reach the page. |
| Squash and stretch, not bounce | The nav bubble's stretch is derived from its own signed velocity: it widens where it is fastest, squashes ~0.3% while recoiling, and is exactly round at rest. |
| Focus never fades | Only `outline-offset` eases, and only while `:focus-visible`. A ring that animates in is a ring that is briefly invisible. |
| Hover is for pointers | The card lift lives inside `@media (hover: hover)`. A stuck hover state on touch is worse than no motion. |
| Theme is a window, not a mode | A theme change raises `data-nova-theme-shift` on `<html>` for exactly `--nova-dur-3`, cross-fades paint, and clears itself. No permanent transition is left on any element. |
| Reduced motion is total | Both signals remove every animation and collapse every transition. Sheets, dialogs, menus, tooltips, toasts and the nav bubble all remain fully usable and correctly placed. |

## 9. What Nova is not

No neon. No purple or blue glow. No colourful background gradients or themes. No gaming/cyberpunk styling. No excessive transparency, no frosted-everything, no heavy borders, no decorative animation, no bouncing. Blue is not a UI colour in Nova.

---

## 10. Milestone ledger

| # | Milestone | State |
|---|---|---|
| M6.1 | Design system (tokens + spec + reference) | **complete** |
| M6.2 | Liquid Glass engine | not started |
| M6.3 | Navigation (travelling bubble) | not started |
| M6.4 | Icons | not started |
| M6.5 | Components | not started |
| M6.6 | Motion | **complete** |
| M6.7 | Typography | **complete** — screen redesign + Settings/About IA still to come |
| M6.8 | Hardening + version bump to v0.6.0 | not started |
