# Phase 6 — MISSION NOVA: architecture audit & implementation plan

**Status:** planning only. No implementation code written.
**Baseline:** v0.5.0, 2,175 passing assertions, three locked snapshots byte-identical.
**Scope:** UI/UX transformation. Data, storage, routing contracts and feature logic are preserved.

---

## 1. Architecture audit (what exists today)

### 1.1 Footprint

| Layer | Facts |
|---|---|
| CSS | 11 files, **4,837 lines**, **543 selectors**, no preprocessor, no build |
| JS | 52 modules, **11,752 lines**, ES modules, zero dependencies |
| Tokens | **122 custom properties** in `css/tokens.css`; light theme re-points ~28 of them |
| Icons | **40** inline SVG paths in `js/core/icons.js`, 24×24, stroke 1.5–1.7, `currentColor` |
| Routes | 12 (`js/config/routes.js`), 5 marked `primary` for the bottom bar |
| Tests | 2,175 assertions across 15 suites; **~100 distinct DOM hooks**, 40 geometry assertions, 10 computed-style assertions |

### 1.2 CSS architecture

Load order in `index.html` is the cascade contract:

```
tokens → base → layout → components → modules → tasks → notes → exams → attendance → goals → animation
```

* `tokens.css` — the only place colour/space/type/motion values are defined. Light theme is `:root[data-theme="light"]` re-pointing the same names.
* `base.css` — reset, typography primitives, focus rings, utilities, `prefers-reduced-motion` blanket rule.
* `layout.css` — app shell, app bar, bottom nav, sidebar, drawer, page grids. Breakpoints **768 / 1024 / 1280** (plus one `max-width: 479`).
* `components.css` — 57 component classes: `.btn` (+5 variants), `.card` (+4), `.chip` (+3), `.input`, `.select`, `.textarea`, `.check`, `.switch`, `.segmented`, `.list`, `.stat`, `.empty`, `.progress`, `.modal`, `.toast`, `.divider`, `.field`, `.icon-btn`.
* Feature CSS (`modules/tasks/notes/exams/attendance/goals`) — 225 further classes, all additive, none redefining shared selectors.
* `animation.css` — 10 animation rules: view in/out, modal in/out, fade, toast in/out, skeleton.

**Implication:** the system is already token-first and additive-only. Nova can be a new layer at the end of the cascade rather than a rewrite.

### 1.3 Existing "glass" foundation

`backdrop-filter` is already in production in three places, each with an `@supports not` fallback:

| Element | Current value |
|---|---|
| `.appbar` | `saturate(140%) blur(12px)` over `bg-elevated` at 92% |
| `.bottomnav` | `saturate(140%) blur(14px)` |
| modal scrim | `blur(2px)` |

**Implication:** the browser capability and the fallback pattern are proven; Nova extends this into a formal material system.

### 1.4 Navigation

Generated entirely from the route table by `js/ui/nav.js` (one `navLink()` builder, three consumers):

* **Bottom bar** (`#bottomnav`, `<1024px`): 5 primary routes, `display: grid; grid-auto-flow: column`.
* **Sidebar** (`#sidebar`, `≥1024px`): grouped OVERVIEW / STUDY / PROGRESS / SYSTEM, plus a version footer.
* **Drawer** (`#drawer`): all routes grouped, focus trap, Escape, scrim.

Active state today = `aria-current="page"` + `color: var(--c-accent)` on the icon + a **2px accent bar** (`::before`). That accent bar and the accent icon colour are precisely what Nova replaces with the travelling glass bubble.

### 1.5 Theme implementation

`data-theme` (`dark|light`) and `data-motion` (`auto|reduced`) on `<html>`; a pre-paint inline script in `index.html` reads the stored preference before first paint (the one sanctioned direct `localStorage` read); `core/settings.js` applies changes live and follows the OS when the preference is `system`; the app-bar button toggles dark↔light.

### 1.6 Dialogs / sheets / toasts

* `ui/modal.js` — native `<dialog>` + `showModal()`: real focus trap, Escape, backdrop, exit animation, focus restore, declarative head/body/actions. There is **no sheet component yet** (Nova adds one).
* `ui/toast.js` — a single `#toaster` container, `role="status" aria-live="polite"`, variants default/ok/error, click-to-dismiss, reduced-motion aware. **No action buttons in toasts** (noted in M6 as a limitation).
* Menus: none — Nova introduces the first menu/popover primitive.

### 1.7 Responsive behaviour

Mobile-first. Bottom bar + app bar below 1024px; two-column shell with persistent sidebar at ≥1024px; reading-measure caps at 768–1023px; two-column card grids at ≥1280px. Verified across 320→1280 in both themes (168 combinations in M8).

### 1.8 Accessibility patterns in force

Skip link (first focusable, fixed in M8), exactly one `<h1>` per route, `#route-announcer` live region, focus moved to the heading on navigation, `aria-current="page"`, visible focus rings via `--ring`, labelled fields, named icon buttons, drawer/dialog focus traps, ≥36px effective touch targets, reduced motion honoured two ways.

### 1.9 Reusable components already available (do not duplicate)

`el()/append()/qs()/focusables()/uid()` (`core/dom.js`), `icon()` (`core/icons.js`), `createField/createForm/fieldRow` (`ui/form.js`), `createModal/confirmModal` (`ui/modal.js`), `toast()` (`ui/toast.js`), `pageHead/section/emptyState/placeholderView` (`views/_shared.js`), `createCollection` (`core/collection.js`).

### 1.10 Test coupling — the hard constraint

The battery asserts DOM structure, not pixels, but it asserts **a lot** of it:

* Class hooks used by tests include `.task-row`, `.note-card`, `.note-editor`, `.goal-card`, `.goal-bar__fill`, `.goal-quick`, `.exam-card`, `.att-summary*`, `.stat*`, `.subject-card`, `.chip`, `.icon-btn`, `.toast`, `.skip-link`, `#main`, `#route-announcer`, `#toaster`, `#att-date`, `#task-search`.
* Ten **computed-style** assertions: `.goal-list` must be 2 columns at ≥1280; `.goal-bar__fill` transition must be off under reduced motion; scroller `overflow-x`; `white-space`/`text-overflow` truncation; `.note-editor__back` display.
* Forty **geometry** assertions: no horizontal overflow 320→1280, ≥36px effective tap targets, no clipped cards.

**Implication — the single most important architectural rule of Phase 6:**
> Nova re-skins existing class hooks and adds new ones. It does **not** rename or remove any hook the battery depends on. Where a hook must change, the test is updated in the same milestone with the durable property preserved, exactly as milestone boundary guards were handled in Phase 5.

---

## 2. Risk register

| # | Risk | Mitigation |
|---|---|---|
| R1 | Renaming classes breaks 2,175 assertions | Additive skin layer; no renames; hooks are contract |
| R2 | Stacked `backdrop-filter` layers destroy scroll performance on Android | Material tiers: real blur only for chrome/overlays (≤3 blurred layers on screen); list items use tinted translucency, never backdrop blur |
| R3 | SVG refraction (`feTurbulence`/`feDisplacementMap`) is expensive | Used on **one** element (the nav bubble), static filter, `@supports`+capability probe, CSS-only fallback |
| R4 | jsdom cannot evaluate blur, filters or animation | Structure/token tests in jsdom; all visual/motion proof in Chromium suites |
| R5 | Floating nav changes shell metrics → overflow/tap-target failures | `--bottomnav-h` remains the single source of shell spacing; matrix re-run every milestone |
| R6 | Reduced-motion regressions | Motion tokens collapse to 0ms under both `prefers-reduced-motion` and `data-motion="reduced"`; bubble snaps instead of travelling |
| R7 | Contrast loss on translucent surfaces | Every text/surface pair measured in Chromium against WCAG AA (4.5:1 body, 3:1 large) in both themes |
| R8 | Scope creep into AI/PWA/cloud | Hard boundary; those files are not touched in Phase 6 |
| R9 | Locked snapshots | Never written; verified by md5 each milestone |

---

## 3. Nova architecture strategy

1. **Token-first.** A new `css/nova-tokens.css` defines the Nova material, elevation, blur, radius, spring and typography scales for both themes. No component rules.
2. **Material engine.** `css/nova-material.css` (M6.2) exposes reusable material *classes* (`.nova-glass`, `.nova-glass--chrome`, `--overlay`, `--raised`, `--inset`) composed purely from tokens, plus the highlight/refraction layers.
3. **Skin, don't rewrite.** Component appearance is upgraded by restyling existing hooks (`.btn`, `.card`, `.input`, `.modal`, `.toast`…) in `css/nova-components.css`, loaded last.
4. **New structure only where the interaction is new** — the travelling selection bubble, sheets, menus, tooltips, progress rings, segmented tabs.
5. **Motion in one place.** `css/nova-motion.css` + `js/core/nova-motion.js` (M6.6) own springs and the FLIP/transform logic; views never hand-roll animation.
6. **Accent policy.** Monochrome is the interface; colour survives only as *semantic status* (ok/warn/danger). The current blue accent is re-pointed to a neutral so nothing blue remains dominant.
7. **Every milestone ends green**: its own suite + full 2,175 regression + locks + zero console errors.

### Planned file map for the whole phase

| File | Status | Milestone |
|---|---|---|
| `docs/PHASE-6-NOVA-SPEC.md` | new | M6.1 |
| `css/nova-tokens.css` | new | M6.1 |
| `css/nova-material.css` | new | M6.2 |
| `css/nova-motion.css` | new (shipped M6.6) | M6.6 |
| `css/nova-nav.css` | new | M6.3 |
| `css/nova-components.css` | new | M6.5 |
| `js/core/nova.js` (capability probe, material helpers) | new | M6.2 |
| `js/core/nova-motion.js` (springs, FLIP, bubble controller) | new M6.3, extended M6.6 | M6.3/M6.6 |
| `js/core/icons.js` | rewritten paths, same API | M6.4 |
| `js/ui/nav.js` | bubble element + controller wiring | M6.3 |
| `js/ui/sheet.js`, `js/ui/menu.js`, `js/ui/tooltip.js` | new | M6.5 |
| `js/ui/modal.js`, `toast.js`, `form.js` | extended, API-compatible | M6.5 |
| `js/views/styleguide.js` | Nova reference sections | M6.1 → M6.5 |
| `js/views/settings.js` (+ About/Contact IA) | restructured | M6.7 |
| `index.html` | stylesheet links, nav bubble host, SVG filter defs | M6.1–M6.3 |
| `js/config/app.config.js` | version → v0.6.0 | M6.8 (last) |

---

## 4. Milestone map

| # | Milestone | Delivers | Gate |
|---|---|---|---|
| **M6.1** | **Nova Design System** | Spec doc + `nova-tokens.css` + styleguide token reference | Tokens complete in both themes, AA contrast proven, 2,175 regression green, zero visual regressions |
| M6.2 | Liquid Glass Engine | `nova-material.css`, `js/core/nova.js`, the five material tiers, refraction + fallbacks | Materials render in both themes at 6 widths; perf budget met; fallback path proven |
| M6.3 | Nova Navigation | Floating bottom bar + travelling bubble, sidebar glass active state, drawer | Bubble travels/stretches/settles; keyboard + reduced-motion parity; no overflow; a11y intact |
| M6.4 | Nova Icons | One monochrome family, 12+ required glyphs, states | Geometry/stroke audit passes; every `icon()` reference resolves; labels intact |
| M6.5 | Nova Components | Cards, buttons, inputs, selects, toggles, progress bars/rings, dialogs, sheets, menus, segmented, tabs, toasts, empty/loading/error, tooltips | Styleguide shows every component in both themes; existing hooks unchanged |
| M6.6 | Nova Motion | Motion tokens + spring engine applied to nav, sheets, dialogs, completion feedback | Timings consistent; reduced motion = instant; no jank at 500 records |
| M6.7 | Complete Screen Redesign | All 12 routes on Nova; Settings/About IA with placeholder creator/contact | Every screen coherent; full battery green |
| M6.8 | Nova Hardening | Responsive/a11y/perf/failure sweep, docs, **version → v0.6.0 last** | Phase 6 DoD complete |

---

## 5. M6.1 — Nova Design System (detailed plan)

### 5.1 Objective

Define the entire Nova visual language as **data** (tokens) and **documentation**, with a live reference surface, before a single component is restyled. M6.1 changes no component appearance.

### 5.2 Deliverables

| # | File | Change | Est. size |
|---|---|---|---|
| 1 | `docs/PHASE-6-NOVA-SPEC.md` | new — design language spec | ~400 lines |
| 2 | `css/nova-tokens.css` | new — token layer, dark + light | ~260 lines |
| 3 | `index.html` | +1 `<link>` after `animation.css` | 1 line |
| 4 | `js/views/styleguide.js` | append a "Nova foundations" section (swatches, elevation, radii, blur, motion, type) | ~120 lines |
| 5 | `tests/phase6-m1-tokens.mjs` | new jsdom suite | ~110 assertions |
| 6 | `tests/browser-p6-m1.mjs` | new Chromium suite | ~30 assertions |

Nothing else is touched. No component CSS, no nav, no icons, no JS beyond the styleguide section.

### 5.3 Token taxonomy (names fixed in M6.1, values derived, not copied)

```
--nova-ink-{0..3}          text ramp (near-white → muted) / inverted in light
--nova-surface-{0..3}      opaque substrate ramp
--nova-tint-{soft,base,strong}      translucent fills that make glass
--nova-glass-blur-{sm,md,lg}        8 / 16 / 24px ceilings
--nova-glass-sat                    saturation boost (monochrome-safe)
--nova-glass-border                 restrained edge line
--nova-glass-highlight-{top,edge}   inner light: 1px top sheen + rim
--nova-glass-shadow-inner           inner shade giving thickness
--nova-glass-refract                displacement scale (0 when unsupported)
--nova-elev-{0..4}                  depth shadows, soft and low-contrast
--nova-radius-{xs,sm,md,lg,xl,pill} curved geometry scale
--nova-spring-{snap,glide,settle}   cubic-bezier approximations + durations
--nova-dur-{1..5}                   90 / 140 / 220 / 320 / 480ms
--nova-focus-ring                   neutral, non-blue
--nova-status-{ok,warn,danger}      the only chromatic tokens
```

Rules enforced by tests:
* Every `--nova-*` token defined for dark **must** be defined for light (parity).
* Every neutral token must be achromatic (|R−G|, |G−B| ≤ 2) — the monochrome guarantee.
* No token may reference the legacy blue accent.
* All 122 existing tokens remain defined (nothing removed) so Phases 1–5 keep rendering.

### 5.4 Material recipe (specified in M6.1, implemented in M6.2)

Each tier is a fixed composition, so glass never looks accidental:

| Tier | Used by | Backdrop blur | Tint | Highlight | Shadow | Refraction |
|---|---|---|---|---|---|---|
| **T0 chrome** | app bar, bottom bar, sidebar | `blur(md) saturate` | soft | top sheen | elev-1 | no |
| **T1 overlay** | dialog, sheet, drawer, menu, toast | `blur(lg) saturate` | base | top sheen + rim | elev-3 | no |
| **T2 raised** | cards, list rows | **none** (perf) | soft | rim only | elev-1 | no |
| **T3 inset** | inputs, selects, segmented track | none | strong | inner shadow | inset | no |
| **T4 bubble** | nav selection bubble | `blur(sm)` | base | rim + specular | elev-2 | yes (single instance) |

### 5.5 Typography & geometry refinement

System font stack retained (no web fonts, offline rule). M6.1 fixes: tightened display/H1 tracking, a 15px body baseline that survives to desktop, tabular numerals for all metrics, and the curved-geometry radius ramp above. No font files, no size changes to existing components in this milestone.

### 5.6 Test plan

**jsdom — `tests/phase6-m1-tokens.mjs` (~110 assertions)**
* `nova-tokens.css` exists, is linked exactly once, and is last in the cascade order.
* Every declared `--nova-*` token exists in `:root` and in `[data-theme="light"]` (parity).
* Achromatic audit of every neutral token; chromatic tokens limited to the three status names.
* No `--nova-*` value references `--c-accent`.
* All 122 legacy tokens still present.
* Motion tokens exist and are numerically ordered; reduced-motion overrides present.
* Styleguide route renders the Nova section, one `h1`, no console errors.
* No component CSS was shipped in this milestone (guard: `nova-tokens.css` contains no non-`:root` selectors).

**Chromium — `tests/browser-p6-m1.mjs` (~30 assertions)**
* Tokens resolve to real computed values in both themes at 320/768/1280.
* Contrast: ink ramp over each surface ≥ AA in both themes (measured, not asserted by eye).
* Monochrome check on *computed* colours, not just source text.
* `backdrop-filter` capability probe reports support and the fallback path exists.
* Baseline performance snapshot (dashboard/goals paint) recorded for comparison in later milestones.
* Screenshots: styleguide Nova section, dark and light.

**Regression gate:** full 690 Phase 2–4 + 1,287 Phase 5 node assertions + all browser suites + lock md5s + zero console errors.

### 5.7 Definition of done (M6.1)

- [ ] Spec document approved and committed to `docs/`
- [ ] `nova-tokens.css` complete for dark and light, monochrome-verified
- [ ] Legacy tokens untouched; no component appearance changed
- [ ] Styleguide shows the foundations live
- [ ] New suites green; 2,175 existing assertions green; locks intact; zero console errors
- [ ] Perf baseline recorded for M6.2 comparison

### 5.8 Explicitly out of scope for M6.1

Component restyling, navigation, icons, motion behaviour, sheets/menus/tooltips, Settings/About IA, version bump, and anything touching AI, PWA, cloud, data or routing logic.

---

## 6. Open decisions needed before implementation

1. **Accent policy** — re-point the existing blue accent to a neutral (white in dark / near-black in light), keeping only ok/warn/danger as colour. Confirm.
2. **Bottom bar destinations** — keep Home / Subjects / Tasks / AI / Settings (AI is still a Phase 7 placeholder). Confirm the bubble travels between those five.
3. **Icon family** — hand-built monochrome set on a 24px grid, 1.5px stroke, rounded caps (no external icon library; zero-dependency rule). Confirm, plus the new **About** glyph.
4. **Refraction** — a single SVG displacement filter on the nav bubble only, with a CSS-only fallback, versus pure CSS layered highlights everywhere. Confirm appetite.
5. **Settings/About IA** — build the new tree in M6.7 with placeholder creator/contact fields ("—", disabled Gmail row) until real details are supplied. Confirm.
6. **Version target** — v0.6.0 · Nova, bumped as the last change of M6.8. Confirm.
