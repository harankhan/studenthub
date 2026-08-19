# StudentHub — Phase 3 Specification: Tasks & Homework

**Status:** Draft for approval. Nothing in this document has been implemented.
**Baseline:** Phase 1 (foundation) + Phase 2 (Subjects & Timetable) are LOCKED. No
refactors, redesigns, renames or deletions of existing behaviour are proposed below;
every change to an existing file is strictly additive and is listed explicitly in §9.

---

## 1. Objective

Make **Tasks** a real module: the student can capture homework and assignments, give them
a due date, priority and (optionally) a subject, complete them, and see what is due today
or overdue — on the Tasks page, on the Dashboard, and in the Subject detail dialog.

Phase 3 is the third and final "core capture" module. After it, StudentHub answers the
three questions a student asks daily: *what subject*, *when is the class*, *what is due*.

**Success statement:** a student with an empty install can add three tasks in under a
minute on a phone, sees the two due today on the Dashboard, completes one with a single
tap, closes the browser, reopens it and finds the exact same state.

---

## 2. Scope — features to be implemented

| # | Feature | Description |
|---|---|---|
| F1 | Task list | All saved tasks, grouped by due bucket, newest-relevant first |
| F2 | Create task | Modal form; only the title is required |
| F3 | Edit task | Same form, pre-filled, reachable from row and detail |
| F4 | Complete / reopen | One tap on the row checkbox; instantly reversible |
| F5 | Delete task | Behind a confirmation dialog (consistent with Phase 2) |
| F6 | Task detail | Read-only summary + Edit / Delete, matching Subject detail |
| F7 | Filters | All · Today · Upcoming · Overdue · Completed (segmented control) |
| F8 | Sort | Due date (default) · Priority · Recently added |
| F9 | Search | Client-side text filter over title and notes |
| F10 | Subject link | Optional `subjectId`; subject colour + code shown on the row |
| F11 | Priority | Low · Normal (default) · High, shown as a restrained chip/marker |
| F12 | Due date & time | Optional date; optional time-of-day; overdue detection |
| F13 | Counts | Live counts per filter (e.g. "Overdue 2") |
| F14 | Dashboard TASKS | Replaces the Phase 3 placeholder with the real next-up list |
| F15 | Dashboard quick add | "+ Add task" opens the same dialog from Home |
| F16 | Subject integration | Subject detail shows that subject's open tasks |
| F17 | Subject deletion policy | Deleting a subject **unlinks** its tasks (see §5.4, decision D1) |
| F18 | Empty states | Distinct, honest copy for: no tasks at all, nothing in this filter, all done |

### 2.1 Explicit non-goals (NOT in Phase 3)

Recurring/repeating tasks · subtasks & checklists · reminders/notifications · attachments ·
drag-to-reorder · calendar month view · time tracking · linking a task to a specific
timetable class · exams, attendance, goals, focus, notes, AI · any change to Phase 1/2
visual language · service worker / offline install (still Phase 8).

---

## 3. Every user interaction

### 3.1 Tasks page (`#/tasks`)

| Interaction | Result |
|---|---|
| Tap **+ Add task** (page header) | Opens the create dialog, focus in the Title field |
| Tap a row's **checkbox** | Toggles complete; row shows strikethrough + moves to Completed; toast "Task completed" / "Task reopened"; counts update |
| Tap the row **title** | Opens Task detail dialog |
| Tap **✏️** on a row | Opens the edit dialog pre-filled |
| Tap **🗑** on a row | Opens "Delete this task?" confirmation |
| Choose a **filter** chip | Re-renders the list; selection persists while the app is open |
| Change **sort** select | Re-orders the list immediately |
| Type in **search** | Filters as you type (case-insensitive, title + notes); shows "No tasks match …" |
| Keyboard `Tab`/`Enter`/`Space` | Reaches and activates every control; checkbox toggles with Space |
| `Escape` in any dialog | Closes it without saving |

### 3.2 Create / Edit dialog

| Interaction | Result |
|---|---|
| Submit with empty title | Inline error "Task title is required."; dialog stays open; focus moves to the field |
| Enter a due date in the past | Allowed (back-dating is legitimate); the row will render as Overdue |
| Enter time without a date | Inline error "Add a due date to use a due time." |
| Pick a subject | Optional; defaults to "No subject" |
| Press `Enter` in a text field | Submits the form (same as Save) |
| Tap **Cancel** / backdrop / `Escape` | Closes with no write |
| Tap **Save task** | Validates → persists → closes → toast → list updates immediately |
| Tap **Delete** (edit mode only) | Closes, then opens the delete confirmation |

### 3.3 Dashboard (`#/dashboard`)

| Interaction | Result |
|---|---|
| View TASKS section | Up to 5 tasks: overdue first, then due today, then next upcoming |
| Tap a task checkbox | Completes it in place; the section and counts refresh |
| Tap **+ Add task** | Same create dialog; new task appears if it qualifies for the section |
| Tap **View all tasks** | Navigates to `#/tasks` |
| No tasks at all | "No tasks yet" + "Add task" |
| Tasks exist but none due | "Nothing due — you're clear." (honest, not celebratory noise) |

### 3.4 Subjects integration

| Interaction | Result |
|---|---|
| Open Subject detail | New "Open tasks" block listing that subject's incomplete tasks (max 5 + "N more") |
| Tap a task there | Opens the task detail dialog |
| Delete a subject | Confirmation states: "N tasks will be kept and unlinked from this subject." Timetable cascade wording is unchanged |

---

## 4. Data model

### 4.1 Task record

```js
{
  id:         string,   // newId() from core/collection.js
  title:      string,   // required, trimmed, 1–120 chars
  notes:      string,   // optional, ≤ 500 chars, line breaks preserved
  subjectId:  string,   // optional; '' = unassigned
  dueDate:    string,   // optional; 'YYYY-MM-DD' local calendar date, or ''
  dueTime:    string,   // optional; 'HH:MM' 24h; only valid when dueDate is set
  priority:   'low' | 'normal' | 'high',   // default 'normal'
  done:       boolean,  // default false
  completedAt:string,   // ISO timestamp or ''
  createdAt:  string,   // ISO
  updatedAt:  string,   // ISO
}
```

**Why `YYYY-MM-DD` and not a timestamp:** a due date is a calendar fact, not an instant.
Storing the plain date avoids every timezone/DST bug and keeps storage human-readable —
the same reasoning behind Phase 2's `"HH:MM"` times and `mon…sun` day keys.

### 4.2 Storage

- Key: **`studenthub.v1.tasks`** — a JSON array, created through
  `createCollection('tasks', sanitizeTask)` in `js/core/collection.js`. **No new storage
  mechanism, no second wrapper.**
- Same guarantees inherited from Phase 2: sanitize on read *and* write, malformed records
  dropped individually, non-array storage recovered, in-memory fallback when localStorage
  is blocked, synchronous subscriber notification.
- Settings → Storage counters gain a "Tasks saved" row (2 lines, additive).

### 4.3 Validation rules

| Field | Rule | Failure message |
|---|---|---|
| `title` | required, trimmed, ≥1 char, ≤120 | "Task title is required." |
| `dueDate` | optional; must be a real calendar date `YYYY-MM-DD` | "Enter a valid date." |
| `dueTime` | optional; `HH:MM`; requires `dueDate` | "Add a due date to use a due time." |
| `priority` | must be one of the three; anything else → `'normal'` | silent normalisation |
| `subjectId` | must exist; if it doesn't, stored as `''` (never blocks the save) | none |
| `notes` | ≤500 chars, truncated | none |

Duplicate titles are **allowed** (unlike subjects) — "Read chapter 4" recurring across
weeks is normal. Partial updates merge over the stored record (the Phase 2 fix).

### 4.4 Derived logic (no stored duplication)

| Derivation | Rule |
|---|---|
| `isOverdue` | `!done && dueDate && (dueDate < today \|\| (dueDate === today && dueTime && dueTime < now))` |
| `isDueToday` | `!done && dueDate === today` |
| `isUpcoming` | `!done && dueDate > today` |
| `bucket` | `overdue` → `today` → `tomorrow` → `this week` → `later` → `no date` |
| Default order | overdue first, then by `dueDate` asc, then `dueTime` asc, then priority desc, then `createdAt` desc |
| Completed order | most recently completed first |

---

## 5. UI / UX

### 5.1 Design constraints (unchanged from Phase 1)

Dark-first graphite surfaces, one accent, subtle borders, soft shadows, 44px touch
targets, no new colours, no new fonts, no gradients or glow. Priority is expressed with
a small chip and a 3px left spine — **never** a loud red card. Subject colour continues to
own the coloured spine, exactly as timetable class cards do.

### 5.2 Tasks page anatomy

```
Tasks                                        [ + Add task ]
Homework and assignments, stored on this device.

[ All 12 ] [ Today 3 ] [ Overdue 2 ] [ Upcoming 5 ] [ Done 4 ]     ← segmented, scrollable
[ Search tasks…                    ]  [ Sort: Due date ▾ ]

OVERDUE
☐  Physics notes                          ✏️ 🗑
   MAT · yesterday · High

TODAY
☐  Maths Exercise 5.2                     ✏️ 🗑
   MAT · 18:00

THIS WEEK
☐  Revise Geography                       ✏️ 🗑
   No subject · Fri
```

- Row = `.task-row`: checkbox (44px hit area), title, meta line (subject chip · due label ·
  priority when High), action buttons. Completed rows: muted text, strikethrough title.
- Group headings reuse the existing `.t-eyebrow` style — no new typography.
- Reuses `emptyState()`, `.chip`, `.segmented`, `.list`, `.card`, `.icon-btn` from Phase 1/2.

### 5.3 New CSS

A **new file `css/tasks.css`** (task rows, group headings, priority marker, filter bar).
`css/modules.css` (Phase 2) is **not** edited. One `<link>` line is added to `index.html`.

### 5.4 Decision D1 — subject deletion vs tasks

Timetable entries are cascade-deleted with their subject (Phase 2, locked). For tasks the
recommendation is **unlink, don't delete**: homework often still matters after a subject is
removed, and silently deleting a student's task list is unrecoverable. The delete dialog
will state exactly what happens to both. *Needs your approval — alternative is cascade.*

### 5.5 Motion & accessibility

Reuse `view-in`, `card-in`, modal and toast animations; a completed row fades its text over
`--dur-2`. All of it already dies under `prefers-reduced-motion` / `data-motion="reduced"`.
Every control is a real `<button>`/`<input>`; the checkbox is a labelled `<input
type="checkbox">` with an accessible name ("Mark 'Physics notes' complete"); filter chips
are a `role="group"` of `aria-pressed` buttons (matching the Settings segmented control);
live count changes are announced through the existing `#route-announcer` politely; focus
returns to a stable control after a row is deleted (the Phase 2 pattern).

---

## 6. Mobile and desktop behaviour

| Width | Behaviour |
|---|---|
| 320–479 | Single column; filter bar horizontally scrollable with snap; actions stay on the row (36px icon buttons); dialog opens as a bottom sheet; search full width |
| 480–767 | Same, wider gutters; meta line no longer wraps |
| 768–1023 | Two-column task grid **not** used — a single readable column max 760px wide; sort + search sit on one line |
| ≥1024 | Sidebar layout; filter bar, search and sort in a single toolbar row; list max-width `--content-max`; hover states active |
| Any | No horizontal overflow at any width; long titles truncate with ellipsis, never overlap the action buttons |

Android specifics: `inputmode` and native `<input type="date">` / `type="time"` pickers,
16px-equivalent font size in inputs to prevent focus zoom, safe-area padding inherited from
the shell.

---

## 7. Dependencies

**None.** No npm packages, no CDN, no fonts, no icons beyond 2–3 new inline SVG paths added
to `js/core/icons.js` (e.g. `flag`, `search`, `sort`). Zero runtime dependencies remains a
hard rule. Dev-only: the existing headless test harness (jsdom + playwright-core, installed
outside the repo, never committed).

---

## 8. Preview & isolation plan

| Port | Serves | Purpose |
|---|---|---|
| **8081** | `/home/user/studenthub-phase2-locked/` (a byte-copy of today's approved build, taken before any Phase 3 work) | Your untouched Phase 2 reference, for side-by-side comparison |
| **8082** | `/home/user/studenthub/` (live Phase 3 development) | **Dedicated Phase 3 preview** |
| 8080 | retired at Phase 3 kickoff | avoids stale-cache confusion |

Both servers send `Cache-Control: no-store` and never return `304`. The Phase 2 copy is the
rollback baseline: if anything in Phase 3 regresses the locked foundation, we diff against
it directly.

---

## 9. Files created / modified

### 9.1 Created (6)

| File | Contents |
|---|---|
| `js/data/tasks.js` | Schema, sanitize, validation, CRUD, queries, buckets, counts, `removeTasksForSubject` / `unlinkTasksFromSubject` |
| `js/features/task-dialog.js` | Create/edit dialog + delete confirmation (built on `ui/form.js` + `ui/modal.js`) |
| `js/features/task-detail.js` | Task detail dialog with Edit / Delete |
| `js/features/task-row.js` | The shared row component used by Tasks page, Dashboard and Subject detail |
| `css/tasks.css` | Task-specific styles only |
| `docs/PHASE-3-SPEC.md` | This document |

### 9.2 Modified — additive only (7)

| File | Exact change | Risk |
|---|---|---|
| `js/views/tasks.js` | Placeholder → real module (this is the point of the phase) | none |
| `js/views/dashboard.js` | TASKS section: placeholder → live list + quick add; subscribe to the tasks collection alongside `subscribeSchedule` | low — section is self-contained |
| `js/features/subject-detail.js` | Append an "Open tasks" block below "Scheduled classes" | low |
| `js/features/subject-dialog.js` | Delete confirmation copy gains one line about tasks; calls the unlink helper | low |
| `js/core/datetime.js` | **Append only:** `todayISO()`, `isValidDate()`, `compareDate()`, `formatDueLabel()`, `startOfWeekISO()`. No existing export touched | low |
| `js/core/icons.js` | Append 2–3 icon paths | none |
| `js/views/settings.js` | One extra counter row ("Tasks saved") | none |
| `index.html` | One `<link rel="stylesheet" href="css/tasks.css">` | none |

**Not touched at all:** `css/tokens.css`, `base.css`, `layout.css`, `components.css`,
`modules.css`, `animation.css`, `js/core/router.js`, `store.js`, `collection.js`,
`settings.js` (core), `dom.js`, `ui/modal.js`, `ui/form.js`, `ui/nav.js`, `ui/toast.js`,
`js/config/routes.js` (the `tasks` route already exists), `js/data/subjects.js`,
`js/data/timetable.js`, `js/data/schedule.js`, `js/views/subjects.js`,
`js/views/timetable.js`, and every remaining placeholder view.

---

## 10. How each feature will be tested

### 10.1 Automated — data layer (~45 assertions, jsdom harness)

Create/read/update/delete round-trip · title required and trimmed · 120/500-char clamping ·
invalid date rejected · time-without-date rejected · priority normalisation · unknown
`subjectId` stored as `''` · partial update preserves other fields · complete/reopen sets
and clears `completedAt` · overdue/today/upcoming/bucket classification across a date
matrix (yesterday, today, today+time past, today+time future, tomorrow, +6 days, +30 days,
no date) · default sort order · counts per filter · unlink-on-subject-delete leaves tasks
intact with `subjectId: ''` · malformed records dropped individually · non-array storage
recovered · persistence to `studenthub.v1.tasks` verified by reading raw localStorage.

### 10.2 Automated — UI flows (~35 assertions)

Tasks route renders with no placeholder text · empty state · create via dialog (validation
error path first, then success) · row appears · checkbox completes and moves the row ·
reopen restores it · edit pre-fills and persists · delete asks, Cancel keeps, Confirm
removes · each filter shows the right subset and count · search filters and shows the
"no match" state · sort changes order · dashboard TASKS shows overdue-first ordering ·
dashboard checkbox completes · dashboard quick-add works · subject detail lists that
subject's open tasks · deleting a subject unlinks rather than deletes.

### 10.3 Regression — the locked foundation (must stay green)

The **entire existing 111-assertion Phase 2 suite is re-run unchanged**. Any single failure
blocks the phase. Plus: all 12 routes still render, theme toggle, week-start setting,
timetable conflict dialog, cascade delete of classes, and dashboard Next class.

### 10.4 Browser verification (headless Chromium, real rendering)

Screenshots and DOM assertions at **320 / 375 / 430 / 768 / 1024 / 1440 px**, dark and
light: zero horizontal overflow, no clipped or overlapping text, dialogs usable and
scrollable at 320px, touch targets ≥44px (excluding the known stretched-title false
positive), zero console/page errors, tab-order dump for the Tasks page, and a
reload-persistence check.

### 10.5 Manual pass on your device

The checklist in §11, run by you on the 8082 preview.

---

## 11. Verification checklist

**Tasks**
- [ ] Create a task with only a title
- [ ] Create a task with subject + due date + due time + High priority + notes
- [ ] Empty title is rejected with an inline message
- [ ] Time without a date is rejected
- [ ] Edit a task; all fields pre-filled; changes persist
- [ ] Complete a task (one tap) and reopen it
- [ ] Delete a task: Cancel keeps it, Confirm removes it
- [ ] Task detail dialog shows every field and its Edit/Delete work
- [ ] Filters All / Today / Overdue / Upcoming / Completed each show the right tasks and counts
- [ ] Search finds by title and by notes; "no match" state appears
- [ ] Sort by due date / priority / recently added reorders correctly
- [ ] Refresh the page — everything is still there

**Integration**
- [ ] Dashboard TASKS shows overdue first, then today, max 5
- [ ] Completing from the Dashboard updates the Tasks page too
- [ ] "+ Add task" on the Dashboard works
- [ ] Subject detail lists that subject's open tasks
- [ ] Renaming a subject updates the subject chip on its tasks
- [ ] Deleting a subject keeps its tasks and unlinks them (per D1)

**Locked foundation still intact**
- [ ] Subjects: create / edit / detail / delete + cascade to classes
- [ ] Timetable: day selector, weekly grid, conflict dialog, class CRUD
- [ ] Dashboard: Next class + Today
- [ ] Settings: theme, reduce motion, week start, counters, clear data
- [ ] All 12 routes reachable from bottom nav, drawer and sidebar
- [ ] Dark and light themes, phone and desktop

---

## 12. Risks, edge cases, rollback

| Risk | Mitigation |
|---|---|
| Dashboard now subscribes to two collections | One combined subscribe + one unsubscribe in `onUnmount`; verified by a mount/unmount leak test |
| Date handling drifting across midnight | Everything derives from `todayISO()` at render time; the existing 60-second dashboard tick re-evaluates |
| Task list growing long on a phone | Grouped rendering + filters; virtualisation explicitly out of scope until it is measurably needed |
| Regressing Phase 2 | Byte-copy of Phase 2 preserved on port 8081; full 111-assertion suite re-run |
| Scope creep into Phase 4+ | Non-goals listed in §2.1 |

**Definition of done:** every §11 box ticked, 111 Phase 2 assertions still green, ~80 new
assertions green, zero console errors, no overflow at the six widths, and the Phase 3
report delivered in the same format as Phase 2.

---

## 13. Decisions I need from you before starting

| ID | Question | My recommendation |
|---|---|---|
| **D1** | Deleting a subject: delete its tasks, or keep and unlink them? | **Keep & unlink** — deleting a student's homework is unrecoverable |
| **D2** | Should completing a task offer an **Undo** in the toast? | **No** — one tap on the checkbox already reverses it; keeps the toast simple |
| **D3** | Should completed tasks stay in the main list (struck through) or move to the "Completed" filter only? | **Completed filter only** — keeps the working list clean |
| **D4** | Default filter when opening Tasks | **All**, with counts visible so Overdue is one tap away |
| **D5** | Anything from §2.1 you want pulled *into* Phase 3? | Keep the phase tight; recurring tasks and reminders fit better after Exams (Phase 5) and PWA (Phase 8) |

---

*Awaiting approval. No files will be created or modified until you say go.*
