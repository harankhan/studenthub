# StudentHub — Phase 5 Specification: Exams, Attendance & Goals

**Status:** implemented and verified (M1–M8).
**Version delivered:** v0.5.0 · Exams, Attendance & Goals.
**Supersedes nothing.** Phases 1–4 remain exactly as locked (v0.2.0 / v0.3.0 / v0.4.0 snapshots).

This document is the record of what was approved and built. It includes the two
specification amendments approved during M5 review, verbatim.

---

## 1. Objective

Add the three modules a student needs to see whether the term is actually going
to plan: **exams** (what is coming), **attendance** (whether they can afford to
miss a class), and **goals** (measurable progress they chose themselves).

Constraints unchanged from Phase 1: zero runtime dependencies, no CDN, no web
fonts, no build step, no backend. Everything is stored locally under the
`studenthub.v1.*` key prefix, and `js/core/store.js` remains the only module
that touches `localStorage`.

---

## 2. Decisions (D1–D8)

| # | Decision |
|---|---|
| **D1** | Deleting a subject **keeps its exams** and unlinks them (`subjectId: ''`). An exam is still a real event. |
| **D2** | Deleting a subject **keeps its goals** and unlinks them. "Read 20 books" survives its subject. |
| **D3** | Exam **results/grades are deferred to Phase 6**. Phase 5 records the event, not the outcome. |
| **D4** | **Excused** sessions are excluded from both the numerator and the denominator of the attendance percentage. |
| **D5** | Deleting a subject **deletes its attendance records**. A session with no subject silently distorts the overall percentage. This is the only destructive cascade in Phase 5. |
| **D6** | Goal progress is **manual only** in Phase 5. `source: 'manual'` is stored and reserved so a later phase can add derived progress without a migration. |
| **D7** | **No Goals section on the dashboard.** The dashboard shows attendance and the next exam only. |
| **D8** | **No quick-mark on the dashboard "Today" rows.** Attendance is marked on the Attendance page. |

---

## 3. Data models

All three collections are built on `core/collection.js` (`createCollection`),
so they share sanitisation-on-read/write, corrupt-record recovery, subscriber
notification and write-result reporting.

### 3.1 Exams — `studenthub.v1.exams`

```
{ id, subjectId, title, date, startTime, endTime, location, notes,
  cancelled, createdAt, updatedAt }
```

Limits: title ≤ 80, location ≤ 60, notes ≤ 500. `cancelled` is the only stored
status — "upcoming" and "past" are derived from the date and the clock so they
can never drift.

**Derived countdown label:** `Now` · `Started` · `Today` · `Tomorrow` ·
`in N days` (2–13) · `in N weeks` (≥ 14) · `N days ago`.
"Started" applies to an exam with a start time, no end time, that has begun —
it stays "Started" until midnight, because the app cannot know when it ended.

**Validation:** title and date required; an end time requires a start time and
must be after it; a past date is allowed.

### 3.2 Attendance — `studenthub.v1.attendance`

```
{ id, sessionKey, subjectId, date, entryId, status, note, createdAt, updatedAt }
```

`status` ∈ `present` · `absent` · `excused` · `cancelled`. Note ≤ 200.

**Session identity.** A timetable session is `${date}#e#${entryId}`; an ad-hoc
session is `${date}#a#${subjectId}#${ordinal}`. Ordinals are assigned once and
never renumbered — gaps are harmless. Duplicate keys are resolved after any
load by `reconcileSessions()`: newer `updatedAt` wins.

### 3.3 Goals — `studenthub.v1.goals`

```
{ id, title, description, subjectId, target, current, unit, deadline,
  status, source, completedAt, createdAt, updatedAt }
```

Limits: title ≤ 80 (required), description ≤ 300, unit ≤ 16.
`status` ∈ `active` · `completed` · `archived`. `source` is always `manual` (D6).

**State machine**

```
        complete                 archive
   active ────────► completed ──────────► archived
     ▲   ◄────────      │                    │
     │    reopen        └── archive ─────────┤
     └────────────── restore ────────────────┘
        (back to completed when completedAt exists, else active)
```

* `active → completed` stamps `completedAt`.
* `completed → active` clears `completedAt`.
* `active → archived` keeps `completedAt` empty.
* `completed → archived` preserves `completedAt` verbatim.
* `archived → restore` returns to **completed** when `completedAt` exists, else **active**.
* Deletion is permanent and is the only action that asks for confirmation.
* **Reaching the target never auto-completes a goal** — the UI offers "Mark complete".

---

## 4. Attendance arithmetic (authoritative)

`EPSILON = 1e-9`, `t = target / 100`, `held = present + absent`.
Excused and cancelled sessions are excluded from both sides (D4).

| Function | Rule |
|---|---|
| `percentDisplay(ratio)` | `null → null`; `ratio ≥ 1 → 100`; `ratio ≤ 0 → 0`; otherwise `clamp(round(ratio × 100), 1, 99)` |
| `meetsTarget(ratio, target)` | `ratio × 100 ≥ target − EPSILON` |
| `canStillMiss(present, held, target)` | `held = 0 → null`; `target ≤ 0 → Infinity`; `target ≥ 100 → 0`; otherwise `max(0, floor(present / t − held + EPSILON))` |
| `mustAttendNext(present, held, target)` | `held = 0 → null`; `target ≤ 0 → 0`; already meeting → `0`; `target ≥ 100` with any absence → `null` (unreachable); otherwise `max(0, ceil((t × held − present) / (1 − t) − EPSILON))` |

Display cap: `999+` only when a guidance number exceeds 999.

### 4.1 Guidance strings (exact)

* `No classes recorded yet.`
* `No classes counted yet — {cancelled} cancelled, {excused} excused.`
* `No attendance target set. Tracking only.`
* `Any missed class will drop you below your 100% target.`
* `A 100% target can no longer be reached — you have missed {n} classes.`
* `At your target — missing one more class drops you below {target}%.`
* `You can miss {n} more {class|classes} and stay at {target}%.`
* `Attend {n} classes in a row to reach {target}%.`
* `Reaching {target}% would take more than 999 classes.`

### 4.2 Verified boundary rows

| # | Present | Absent | Target | Display | canStillMiss | mustAttendNext |
|---|---|---|---|---|---|---|
| 11 | 299 | 1 | 75 | **99%** | **98** | 0 |
| 12 | 1 | 299 | 75 | **1%** | 0 | **896** (not capped: 896 ≤ 999) |

---

## 5. Goal progress — Amendment 1 (approved during M5 review)

### 5.1 Logical percent

```
progressPercent(goal) = min(100, round(current / target × 100))
```

### 5.2 Display percent (the never-lie clamp)

With `target > 0` and `EPSILON = 1e-9`:

```
percentDisplay(goal):
  target invalid (≤ 0)        -> 0
  current <= 0                -> 0
  current >= target - EPSILON -> 100
  otherwise                   -> clamp(round(ratio × 100), 1, 99)
```

* **0** only for exact zero progress.
* **1–99** for all measurable progress below the target.
* **100** only when `current >= target`.

### 5.3 Required examples

| current / target | Display | Logical | State |
|---|---|---|---|
| 1 / 100000 | **1%** | 0% | active, below target |
| 99999 / 100000 | **99%** | 100% | active, below target |
| 100000 / 100000 | **100%** | 100% | target reached, **not** auto-completed |
| 100001 / 100000 | **100%** | 100% | **Exceeded** |

Every printed percentage in the UI comes from `percentDisplay()`. Bar geometry
may use the raw ratio, because a pixel width is not a claim about progress; a
sub-1% bar is given a 3px minimum so the bar cannot contradict the label.

---

## 6. Numeric input and sanitization — Amendment 2 (approved during M5 review)

Two distinct paths. §6.1 governs **user input** (it rejects and explains);
§6.2 governs **corrupt stored data** (it repairs or drops, never throws).

### 6.1 User input (validation)

| Input | Outcome | Message |
|---|---|---|
| target blank or missing | rejected | `Target must be greater than zero.` |
| target non-numeric | rejected | `Enter a valid number.` |
| target ≤ 0 | rejected | `Target must be greater than zero.` |
| target > 100000 | rejected | `Target must be 100000 or less.` |
| target 1 … 100000 (fractions allowed) | accepted | — |
| current non-numeric | rejected | `Enter a valid number.` |
| current negative | **accepted, clamped to 0** | — |
| current above target | accepted verbatim → `Exceeded` | — |

Rejected input creates or modifies nothing and reports `persisted: true`
(nothing was attempted).

### 6.2 Corrupt stored data (sanitization on load)

| Stored value | Outcome |
|---|---|
| target > 100000 | **clamped to 100000, record retained** |
| target ≤ 0, non-numeric or missing | **record dropped** |
| title missing/blank, or entry not an object | record dropped |
| current < 0, or non-numeric | set to 0 |
| status / source unknown | reset to `active` / `manual` |
| deadline not a real date | cleared |
| over-long strings | truncated to 80 / 300 / 16 |
| `active` with a `completedAt` | `completedAt` cleared |
| `completed` without a `completedAt` | filled from `updatedAt` |
| `archived` | `completedAt` preserved exactly |
| value not an array / unparseable JSON | collection resets to empty, no throw |

### 6.3 Numeric normalisation (both paths)

Accepted numeric values are rounded to **2 decimal places** before storage.

---

## 7. Subject deletion (§4.2 / §4.3)

### 7.1 What happens

| Record type | Behaviour |
|---|---|
| Timetable classes | **deleted** |
| Attendance records | **deleted** (D5) |
| Tasks | kept + unlinked |
| Notes | kept + unlinked |
| Exams | kept + unlinked (D1) |
| Goals | kept + unlinked (D2) |

### 7.2 Confirmation wording (exact, values dynamic)

> **48 attendance records for this subject will be permanently deleted (12 Aug – 3 Nov). This cannot be undone.**

* Single date: `(12 Aug)`.
* No records: no danger line; the dialog says `No attendance records are linked to this subject.`
* Dates are absolute (`12 Aug`), with the year appended when it is not the current year.

### 7.3 Success toast (exact, values dynamic)

> **Deleted Mathematics — 3 classes deleted, 48 attendance records deleted, 2 tasks unlinked, 4 notes unlinked, 1 exam unlinked, 2 goals unlinked.**

Segments are omitted when their count is zero and are singularised at 1.

### 7.4 Cascade regression (seven parts + two guards)

1. Cancel keeps attendance.
2. Confirm deletes only that subject's attendance.
3. Other subjects' attendance survives.
4. Exams survive and unlink.
5. Goals survive and unlink.
6. Notes and tasks survive and unlink.
7. Timetable classes still cascade.

*Guard 1:* overall attendance recomputes immediately.
*Guard 2:* overall attendance recomputes after a reload.

---

## 8. Settings

* **Attendance target**: integer, min 0, max 100, step 1, default 75.
  `0` means "no target — tracking only".
  Invalid input is rejected with `Enter a target between 0 and 100.` and the
  stored value is left unchanged.
* **Three Phase 5 counters** in the Storage card: Exams saved, Attendance
  records saved, Goals saved.
* Changing the target immediately updates the dashboard stat, the attendance
  page guidance, the per-subject breakdown and the subject-detail summary.

---

## 9. Milestones as delivered

| # | Milestone | Files | Suite |
|---|---|---|---|
| M1 | Exams data layer | `js/data/exams.js` | 141 |
| M2 | Exams UI + integrations | `views/exams.js`, `exam-{card,dialog,detail}.js`, `css/exams.css` | 98 + 13 browser |
| M3 | Attendance data layer | `js/data/attendance.js`, `datetime.js` month helpers | 162 |
| M4 | Attendance UI | `views/attendance.js`, `attendance-{marker,dialog}.js`, `css/attendance.css` | 96 + 18 browser |
| M5 | Goals data layer | `js/data/goals.js` | 297 |
| M6 | Goals UI + subject integration | `views/goals.js`, `goal-{card,dialog}.js`, `css/goals.css` | 210 + 37 browser |
| M7 | Cross-feature integration + Settings | `views/dashboard.js`, `views/settings.js`, `subject-detail.js`, `subject-dialog.js` | 159 + 45 browser |
| M8 | Hardening + final verification | `core/collection.js`, `core/router.js`, docs, version | 107 + 38 browser |

---

## 10. Definition of Done

- [x] Exams, Attendance and Goals are real routed features, not placeholders.
- [x] Focus and AI remain honest placeholders for later phases.
- [x] All arithmetic lives in the data layer; views never recompute it.
- [x] `core/store.js` is the only module that touches `localStorage`
      (the pre-paint theme script in `index.html` is the one documented exception).
- [x] Eight storage keys, no strays: settings, subjects, timetable, tasks, notes, exams, attendance, goals.
- [x] Every write reports whether it reached storage; failures surface in the UI and recover.
- [x] Corrupt storage never throws: records are repaired or dropped, and the app boots.
- [x] Responsive 320 → 1280 in both themes, no overflow, 36px effective touch targets.
- [x] Keyboard accessible: one h1 per route, named controls, labelled fields, dialog focus trap, working skip link.
- [x] 2 500 records: every route renders in under 1.6 s in Chromium.
- [x] Zero console errors; zero `alert()`/`confirm()`.
- [x] Zero dependencies, no CDN, no web fonts, no build step; GitHub Pages deployable as-is.
- [x] Phase 2/3/4 locked snapshots byte-identical.
- [x] Version bumped to v0.5.0 as the last product-code change of the phase.
