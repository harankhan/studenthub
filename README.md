# StudentHub

A private, offline-first "student operating system".

**Built so far**
- **Phase 1 — Foundation & design system:** app shell, tokens, components, router, navigation.
- **Phase 2 — Subjects & Timetable:** both modules are fully functional, with local
  persistence, and the dashboard now reads real schedule data.
- **Phase 3 — Tasks & Homework:** task capture with due dates, priorities, subject
  links, filters, search and sort; the dashboard and subject detail read the same data.
- **Phase 4 — Notes:** per-subject notes with a Markdown renderer, autosave editor,
  pinning, search and sort.
- **Phase 5 — Exams, Attendance & Goals (current, v0.5.0):** exam countdowns, attendance
  marking with honest percentage guidance, and measurable goals with a
  complete/reopen/archive/restore lifecycle — wired into the dashboard, subject detail
  and Settings.

Focus (Phase 6) and the AI assistant (Phase 7) are still routed placeholders and are
built one phase at a time.

- No backend. No database. No build step. No paid services. No API keys.
- Plain HTML + CSS + ES modules — deployable to GitHub Pages exactly as-is.
- Mobile-first (Android), dark-first, keyboard accessible.

---

## 1. Files created

```
studenthub/
├── index.html                     App shell: app bar, sidebar, bottom nav, drawer, outlet
├── 404.html                       GitHub Pages fallback → redirects into the hash router
├── manifest.webmanifest           PWA metadata (installability lands in Phase 8)
├── .nojekyll                      Stops GitHub Pages running Jekyll over the files
├── .gitignore / .editorconfig
├── .github/workflows/deploy.yml   Optional free Pages deployment (no build step)
│
├── assets/icons/
│   ├── icon.svg                   Source app mark
│   ├── icon-192.png               Home-screen icon
│   ├── icon-512.png               Splash / store icon
│   └── icon-maskable-512.png      Android adaptive icon
│
├── css/
│   ├── tasks.css                  Phase 3: task rows, filter bar, dashboard tasks
│   ├── notes.css                  Phase 4: note cards, editor, markdown preview
│   ├── exams.css                  Phase 5: exam cards, filters, countdown chips
│   ├── attendance.css             Phase 5: session rows, marker, summary, history
│   ├── goals.css                  Phase 5: goal cards, progress bars, quick actions
│   ├── modules.css                Phase 2: forms, subject cards, day selector,
│   │                              weekly grid, class cards, dashboard schedule
│   ├── tokens.css                 ALL design tokens (colour, type, space, radius,
│   │                              shadow, motion, layout, z-index) + light theme
│   ├── base.css                   Reset, document defaults, typography primitives,
│   │                              focus styles, small utility set, reduced motion
│   ├── layout.css                 App shell, app bar, bottom nav, sidebar, drawer,
│   │                              page/section grids, breakpoints
│   ├── components.css             Buttons, icon buttons, cards, stat cards, inputs,
│   │                              select, textarea, checkbox, switch, segmented
│   │                              control, chips, lists, empty state, modal, toast,
│   │                              progress, divider
│   └── animation.css              View transitions, modal transitions, toast, skeleton
│
└── js/
    ├── app.js                     Bootstrap: appearance → navigation → router
    ├── config/
    │   ├── app.config.js          App constants, default preferences, phase map
    │   └── routes.js              Route table (single source of navigation truth)
    ├── core/
    │   ├── dom.js                 el()/append()/qs() helpers, focus + motion utils
    │   ├── icons.js               Inline SVG icon set (no icon font, no CDN)
    │   ├── store.js               Namespaced, versioned localStorage + observable store
    │   ├── settings.js            Preferences store, theme/motion application, greeting
    │   └── router.js              Hash router: lazy views, transitions, focus, a11y
    ├── data/                      Entities (the app's source of truth)
    │   ├── subjects.js            Schema, palette, validation, subject CRUD
    │   ├── timetable.js           Schema, validation, conflict detection, CRUD
    │   ├── schedule.js            Cross-entity joins: today, next class, cascade
    │   ├── tasks.js               Phase 3: schema, buckets, filters, sorts, CRUD
    │   ├── notes.js               Phase 4: schema, search, pinning, CRUD
    │   ├── exams.js               Phase 5: schema, countdown, cancel/restore, CRUD
    │   ├── attendance.js          Phase 5: sessions, percentage arithmetic, guidance
    │   └── goals.js               Phase 5: schema, progress, state machine, CRUD
    ├── features/                  Composed feature dialogs
    │   ├── subject-dialog.js      Add / edit subject + delete confirmation
    │   ├── subject-detail.js      Subject detail: classes + open tasks
    │   ├── class-dialog.js        Add / edit class, conflict warning, delete
    │   ├── task-dialog.js         Phase 3: add / edit task + delete confirmation
    │   ├── task-detail.js         Phase 3: task detail with complete / edit / delete
    │   ├── task-row.js            Phase 3: shared row used by 3 screens
    │   ├── note-card.js / note-dialog.js / note-editor.js
    │   │                          Phase 4: list card, dialog, autosave editor
    │   ├── exam-card.js / exam-dialog.js / exam-detail.js
    │   │                          Phase 5: exam card, add/edit dialog, detail
    │   ├── attendance-marker.js / attendance-dialog.js
    │   │                          Phase 5: session marking, ad-hoc log, edit
    │   └── goal-card.js / goal-dialog.js
    │                              Phase 5: goal card with progress bar, dialogs
    ├── ui/
    │   ├── form.js                Phase 2: reusable fields, colour picker, forms
    │   ├── nav.js                 Bottom bar + sidebar + drawer, active state, focus trap
    │   ├── modal.js               Accessible <dialog> wrapper + confirmModal()
    │   └── toast.js               Non-blocking status messages
    └── views/
        ├── _shared.js             pageHead / section / emptyState / placeholderView
        ├── dashboard.js           FUNCTIONAL: next class, today, tasks — real data
        ├── tasks.js               FUNCTIONAL: filters, search, sort, full CRUD
        ├── subjects.js            FUNCTIONAL: list, detail, create, edit, delete
        ├── timetable.js           FUNCTIONAL: day view + weekly grid, full CRUD
        ├── settings.js            FUNCTIONAL: name, theme, motion, week start, data
        ├── styleguide.js          FUNCTIONAL: live design-system reference
        ├── notes.js               FUNCTIONAL: list, search, editor (Phase 4)
        ├── exams.js               FUNCTIONAL: upcoming/past, countdowns (Phase 5)
        ├── attendance.js          FUNCTIONAL: marking, summary, history (Phase 5)
        ├── goals.js               FUNCTIONAL: progress, quick updates (Phase 5)
        └── focus.js  ai.js        (placeholders — Phases 6-7)
```

---

## 2. What currently works

**Shell & navigation**
- Mobile bottom navigation: **Home · Subjects · Tasks · AI · Settings** with an accent
  active indicator, 44px+ touch targets and safe-area padding for Android gesture bars.
- Hamburger → slide-in drawer containing *all eleven* routes, grouped
  (Overview / Study / Progress / System), with Escape-to-close and a focus trap.
- At ≥1024px the layout becomes a two-column grid and the drawer/bottom bar are replaced
  by a persistent sidebar. Nothing is duplicated: all three menus are generated from
  `js/config/routes.js`.

**Routing**
- Hash router (`#/dashboard`, `#/tasks`, …): deep-linkable, refresh-safe, back/forward
  safe, works under a GitHub Pages project sub-path with zero server configuration.
- Views are lazy `import()`ed and cached, so only the visited pages are downloaded.
- Unknown routes render a real "Page not found" view; a failed module renders an error
  view instead of a blank screen.
- On every navigation: document title updates, focus moves to the page `<h1>`, the route
  is announced through an `aria-live` region, scroll resets, and nav `aria-current`
  updates.

**Design system**
- Every colour, font size, space, radius, shadow and duration is a CSS variable in
  `css/tokens.css`. Light theme re-points the same tokens.
- Components implemented and demonstrated live at `#/styleguide`: buttons (primary /
  secondary / ghost / danger / small / icon / disabled), cards, stat cards, inputs,
  select, textarea, checkbox, switch, segmented control, chips, lists, empty state,
  progress, modal, toast, divider.

**Settings (fully functional, persisted)**
- Display name → drives the dashboard greeting (blank by default; nothing hard-coded).
- Theme: System / Dark / Light, applied instantly, plus an app-bar quick toggle.
  A pre-paint inline script prevents a theme flash on load.
- Reduce motion switch → disables all animation via `data-motion="reduced"`.
- Storage panel: shows whether localStorage is available and how many keys are in use;
  "Clear all local data" runs through a real confirmation modal and only removes keys
  under the `studenthub.v1.` prefix.

**Accessibility**
- Skip link, semantic landmarks, real `<button>`/`<a>` semantics, every input labelled,
  visible focus rings, keyboard-operable drawer and modals, `prefers-reduced-motion`
  honoured, contrast checked (body text ≈7:1, headings ≈16:1 on the dark surface).

**Verification performed:** all 11 routes plus `#/styleguide` render without console
errors, navigation state stays in sync, settings persist across reloads, and the unknown
route falls back correctly (headless Chromium + a jsdom smoke run over every route).

---

## 3. What has intentionally NOT been implemented

| Area | Status |
| --- | --- |
| Focus timer & study statistics | Phase 6. Routed placeholder stating its planned scope. |
| AI assistant | Phase 7 placeholder. Will be bring-your-own-key, stored on device only — no key will ever be committed. |
| Exam results / grades | Deferred to Phase 6 (decision D3): Phase 5 records the event, not the outcome. |
| Automatic goal progress | Phase 5 goals are updated by hand (decision D6); `source: 'manual'` is stored so derived progress can be added later without a migration. |
| Goals on the dashboard | Deliberately absent (decision D7): the dashboard shows attendance and the next exam only. |
| Service worker / offline caching / install prompt | Deferred to Phase 8. The manifest exists, but a service worker during active development causes stale-cache confusion. |
| Study statistics & charts | Phase 6. |
| Import / export / backup | Phase 8, built on `core/store.js`. |
| Web fonts | Deliberately none — system font stack keeps the app fully offline and fast. |
| Bulk import / export | Phase 8, built on `core/store.js`. |

Nothing in the app displays sample subjects, fake tasks, invented percentages, or a
placeholder student name.

---

## 4. How to run the project

It is a static site, so it must be served over HTTP (ES modules do not load from
`file://`).

```bash
cd studenthub
python3 -m http.server 8080        # then open http://localhost:8080
# or:  npx serve .                 # or:  php -S localhost:8080
```

**On Android (primary device):** any local web-server app that serves a folder works;
alternatively push to GitHub and use the deployed Pages URL.

**Deploy to GitHub Pages (free):**
1. Push the contents of `studenthub/` to a repository.
2. Settings → Pages → *Deploy from a branch* → `main` / `/ (root)`.
3. Open `https://<user>.github.io/<repo>/`.

Relative paths and hash routing mean the sub-path works with no configuration.
`.nojekyll` is included; `.github/workflows/deploy.yml` is an optional alternative.

---

## 5. Dependencies

**None.** Zero runtime dependencies, zero build tooling, zero CDN requests, zero
external fonts or icon libraries. Requirements are browser-side only:

- ES modules and dynamic `import()`
- `<dialog>` with `showModal()`
- CSS custom properties, `color-mix()`, `clamp()`, `dvh`, `env(safe-area-inset-*)`

That is Chrome/Edge 111+, Firefox 113+, Safari 16.4+ — i.e. any current Android browser.

---

## 6. Known issues & notes

- **Older browsers:** `color-mix()` (used for translucent surfaces and status chips) has
  no fallback; below the versions above some surfaces will look flat. `backdrop-filter`
  already falls back to a solid bar via `@supports`.
- **Private browsing / blocked storage:** settings fall back to an in-memory store and are
  lost on reload; the Settings screen shows a warning chip when this happens.
- **No service worker yet**, so the app is not installable/offline-capable until Phase 8.
- **Theme flash:** handled by the pre-paint script; if you rename the storage key in
  `app.config.js`, update that inline script too (it is the one intentional duplication).
- **`#/styleguide`** is a developer reference page. It is deliberately outside the
  navigation; remove the route before a public release if you don't want it exposed.
- **Route ↔ nav coupling:** adding a route requires only an entry in
  `js/config/routes.js`; forgetting `group` hides it from the drawer and sidebar (that is
  how `styleguide` stays hidden).
- The greeting is time-based and uses the device clock; no timezone handling is needed
  because everything is local.

---

## Phase 2 — Subjects & Timetable (implemented)

**Data model** (`studenthub.v1.subjects`, `studenthub.v1.timetable`, both arrays):

```js
subject = { id, name, code, teacher, room, description, color, resourceUrl,
            createdAt, updatedAt }
entry   = { id, subjectId, day, startTime, endTime, room, teacherOverride,
            notes, color, createdAt, updatedAt }
```

Entries reference subjects **by id only**, so renaming a subject or changing its room
instantly updates every class, the dashboard and the weekly grid. `day` is a stable key
(`mon`…`sun`) and times are `"HH:MM"` strings — both timezone-proof and readable in
storage.

**Subjects** — card list with colour spine, teacher, room and weekly class count; detail
dialog listing that subject's scheduled classes; create/edit through one shared form
(name required, trimmed, duplicate-name and URL validation); delete behind a confirmation
that states how many classes will be cascade-deleted.

**Timetable** — mobile day selector (roving-tabindex tablist with arrow keys, per-day
counts, today marker) plus a vertical class list; a real weekly grid on ≥1024px laid out
on a 15-minute lattice with hour rules and today's column highlighted. Full CRUD, with
end-after-start validation and overlap detection that shows a *Time conflict* dialog
naming the clashing class and offering **Go back** / **Save anyway**.

**Dashboard** — a "Next class" card and a "Today" list computed from the same records,
refreshed on every data change and once a minute; honest empty states when the day is
free.

**Settings** — adds "Week starts on" (Monday/Sunday), which reorders the timetable and
day selector, plus live counts of stored subjects and classes.

## Phase 3 — Tasks & Homework (implemented)

**Data model** (`studenthub.v1.tasks`, an array):

```js
task = { id, title, notes, subjectId, dueDate, dueTime, priority, done,
         completedAt, createdAt, updatedAt }
```

`dueDate` is a plain `YYYY-MM-DD` calendar date (timezone-proof, readable in storage) and
`dueTime` an optional `"HH:MM"`. Overdue, Today, Tomorrow, This week, Later and No-date
buckets are **derived**, never stored.

- **Tasks page** — grouped list with All / Today / Overdue / Upcoming / Completed filters
  (live counts), search over title and notes, and three sort orders. Full CRUD with
  inline validation; delete behind a confirmation.
- **One-tap completion** — the row checkbox completes or reopens a task; completed tasks
  move to the Completed filter (decision D3).
- **Dashboard** — TASKS shows up to five, overdue first, with a due-today summary,
  in-place completion and quick add.
- **Subject detail** — lists that subject's open tasks.
- **Subject deletion (decision D1)** — tasks are **kept and unlinked**, never deleted; the
  confirmation states exactly how many classes are deleted and how many tasks are kept.

## Phase 4 — Notes (implemented)

**Data model** (`studenthub.v1.notes`, an array):

```js
note = { id, title, body, subjectId, pinned, createdAt, updatedAt }
```

- **Notes page** — pinned and all-notes groups, search over title and body, sorting, and
  a full-screen editor reached by `#/notes?note={id}`.
- **Autosave** — the editor saves as you type and says so honestly when a write fails,
  instead of pretending the text is safe.
- **Markdown** — a dependency-free renderer (`core/markdown.js`) with the full XSS suite
  covered by tests; storage keeps the raw text.
- **Subject deletion** — notes are kept and unlinked.

## Phase 5 — Exams, Attendance & Goals (implemented, v0.5.0)

**Data models** (`studenthub.v1.exams`, `…attendance`, `…goals`):

```js
exam       = { id, subjectId, title, date, startTime, endTime, location, notes,
               cancelled, createdAt, updatedAt }
attendance = { id, sessionKey, subjectId, date, entryId, status, note,
               createdAt, updatedAt }
goal       = { id, title, description, subjectId, target, current, unit, deadline,
               status, source, completedAt, createdAt, updatedAt }
```

- **Exams** — upcoming/past grouping, live countdown (`Now`, `Started`, `Today`,
  `in 3 weeks`, `2 days ago`), cancel and restore, and a dashboard "Next exam" stat.
- **Attendance** — mark each timetable session present/absent/excused/cancelled, log
  ad-hoc classes, browse monthly history, and read a percentage that refuses to lie: it
  never shows 100% while a class has been missed, nor 0% while one has been attended. The
  guidance line states exactly how many classes you can still miss, or must attend in a
  row, to reach your target.
- **Goals** — a target with a unit and deadline, one-tap `+1`/`+step` progress, an
  Exceeded state, overdue deadlines, and an explicit
  active → completed → archived → restore lifecycle. Reaching 100% never completes a goal
  for you; it offers.
- **Settings** — attendance target (0–100, where 0 means "no target") plus counters for
  exams, attendance records and goals.
- **Subject deletion (§4.2)** — classes and attendance records are deleted; tasks, notes,
  exams and goals are kept and unlinked. The confirmation states the exact counts and the
  attendance date range before anything is removed.

Full specification, including the two approved amendments and the Definition of Done:
[`docs/PHASE-5-SPEC.md`](docs/PHASE-5-SPEC.md).

## Next phase

Phase 6 — Focus timer & study statistics, built on the same collection primitive.
