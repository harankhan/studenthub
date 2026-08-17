# StudentHub — Phase 4 Specification: Notes

**Status:** Draft for approval. **No Phase 4 code has been written.**
**Baseline:** Phase 1 (foundation), Phase 2 (Subjects & Timetable) and Phase 3 (Tasks) are
LOCKED. Every change to an existing file listed in §10 is strictly additive.

| Locked reference | Port | Directory | Permissions |
| --- | --- | --- | --- |
| Phase 2 | 8081 | `studenthub-phase2-locked/` | `r--r--r--` |
| Phase 3 | 8083 | `studenthub-phase3-locked/` | `r--r--r--` |

---

## 1. Objective

Give the student a place to **write and find study notes offline** — lightweight, fast on a
phone, linked to subjects, and never lost. Notes complete the "capture" half of StudentHub:
subjects define the courses, the timetable says when, tasks say what is due, notes hold what
was actually learned.

**Success statement:** on a phone, a student can start a note in one tap, type for ten
minutes with no save button, navigate away mid-sentence, come back and find every character
intact — and locate that note weeks later by typing two words.

---

## 2. Scope — features

| # | Feature | Description |
|---|---|---|
| F1 | Notes list | All notes, newest-edited first, as cards with title, snippet, subject and "edited" label |
| F2 | Create note | One tap; opens straight into the editor with focus in the title |
| F3 | Editor | Title + body, subject selector, pin toggle, delete — no Save button |
| F4 | Autosave | Debounced 600 ms, plus on blur, on navigation, on unmount and on `pagehide` |
| F5 | Save indicator | "Saving…" → "Saved" → relative "Edited 2 min ago"; explicit error state if storage fails |
| F6 | Delete note | Behind a confirmation dialog, consistent with Phases 2–3 |
| F7 | Search | Client-side, over title and body, with match count |
| F8 | Subject filter | "All subjects" + one chip per subject that has notes |
| F9 | Sort | Recently edited (default) · Recently created · Title A–Z |
| F10 | Pin | Pinned notes sort to the top of the list under a "Pinned" heading |
| F11 | Deep link | `#/notes?note=<id>` opens that note directly; refresh- and back-safe |
| F12 | Formatted preview | Read-only rendering of a small, safe Markdown subset (decision D1) |
| F13 | Subject integration | Subject detail gains a "Notes" block (up to 5 + "N more") |
| F14 | Subject deletion policy | Notes are **kept and unlinked** — identical to Phase 3 decision D1 |
| F15 | Word/character count | Shown in the editor footer; helps with word-count assignments |
| F16 | Storage safety | Quota/failed-write detection with a visible warning; per-note size cap |
| F17 | Settings counter | "Notes saved" row plus an approximate storage-used figure |
| F18 | Empty states | Distinct copy for: no notes at all, none in this filter, no search matches |

### 2.1 Explicit non-goals (NOT Phase 4)

Rich-text/WYSIWYG editing · images or attachments · file import/export (Phase 8) ·
note-to-task or note-to-exam conversion · sharing or sync · version history · folders ·
free-form tags (decision D2) · full-text highlighting inside the body · AI summarisation
(Phase 7) · any change to Phase 1–3 visual language or behaviour.

---

## 3. Data model

```js
note = {
  id:         string,   // newId()
  title:      string,   // trimmed, ≤ 120 chars; '' allowed → shown as "Untitled note"
  body:       string,   // ≤ 20 000 chars, line breaks preserved
  subjectId:  string,   // optional; '' = unassigned
  pinned:     boolean,  // default false
  createdAt:  string,   // ISO
  updatedAt:  string,   // ISO — drives "Edited …" and the default sort
}
```

**Why a title may be empty:** a student taps "New note" and starts typing the body. Forcing
a title first is friction; the list shows "Untitled note" and the first body line as the
snippet. A note that ends up with *neither* title nor body is discarded on close (§4.4).

### 3.1 Storage

- Key **`studenthub.v1.notes`** via the existing `createCollection('notes', sanitizeNote)`.
  No new persistence mechanism.
- Same guarantees as Phases 2–3: sanitize on read and write, malformed records dropped
  individually, non-array storage recovered, in-memory fallback, synchronous subscribers.

### 3.2 Validation and limits

| Field | Rule | Behaviour on violation |
|---|---|---|
| `title` | ≤ 120 chars, trimmed | truncated silently |
| `body` | ≤ 20 000 chars | truncated at the cap; editor shows "Limit reached" once |
| `subjectId` | may reference a missing subject | rendered as "No subject", never throws |
| record | must be an object with an id | dropped by sanitize |
| empty note | no title AND no body | not persisted; discarded on close |

Duplicate titles are allowed.

### 3.3 Storage-pressure handling (F16)

`core/store.js:write()` already returns `false` when localStorage throws (quota,
private mode). Today that result is ignored by `core/collection.js`. Phase 4 adds — additively —
a return value/`onError` hook so a failed autosave can:

1. keep the text in memory (nothing is lost in the session),
2. switch the save indicator to a red "Not saved — storage full",
3. raise one toast (not one per keystroke),
4. surface approximate usage in Settings.

This is the single riskiest change to a locked file and is covered by explicit regression
tests (§11.3).

---

## 4. Interactions

### 4.1 Notes list (`#/notes`)

| Interaction | Result |
|---|---|
| Tap **+ New note** | Creates an empty draft and opens the editor, focus in Title |
| Tap a note card | Opens it in the editor (`#/notes?note=<id>`) |
| Tap **📌** on a card | Toggles pin; the card moves under/out of "Pinned"; toast-free (visual move is the feedback) |
| Tap **🗑** on a card | Confirmation dialog → deletes → focus returns to "+ New note" |
| Choose a **subject chip** | Filters the list; selection persists while the app is open |
| Type in **search** | Filters as you type; announces the count politely (Phase 3 pattern) |
| Change **sort** | Reorders immediately |
| Keyboard | Every control reachable; `Enter`/`Space` activate; visible focus rings |

### 4.2 Editor

| Interaction | Result |
|---|---|
| Type in Title or Body | Autosave after 600 ms idle; indicator "Saving…" → "Saved" |
| Blur a field | Immediate save (no waiting for the debounce) |
| Navigate away / close tab | Flush pending save synchronously (`pagehide`, router `onUnmount`) |
| Tap **Preview** | Toggles read-only formatted view of the body (D1) |
| Change **Subject** | Saves immediately |
| Tap **📌 Pin** | Saves immediately |
| Tap **Delete** | Confirmation → deletes → returns to the list |
| Tap **← Back** (mobile) | Flushes the save and returns to the list |
| `Escape` (mobile editor) | Same as Back |
| Storage failure | Indicator turns red, one toast, text kept in memory |

### 4.3 Subject detail

| Interaction | Result |
|---|---|
| Open Subject detail | New "Notes" block listing that subject's notes (max 5 + "N more") |
| Tap a note there | Closes the dialog and opens that note (`#/notes?note=<id>`) |
| Delete a subject | Dialog states: "N classes deleted · N tasks kept and unlinked · N notes kept and unlinked" |

### 4.4 Draft rules

- A new note is only persisted once it has a non-empty title **or** body.
- Closing an untouched draft leaves nothing behind (no empty rows in the list).
- Deleting all text from an existing note does **not** auto-delete it — that requires the
  explicit Delete action.

---

## 5. UI / UX

### 5.1 List

```
Notes                                          [ + New note ]
Your study notes, stored on this device.

[ All ] [ MAT ] [ SCI ] [ ENG ]          [ Search… ]  Sort [ Recently edited ▾ ]

PINNED
┌────────────────────────────────────────────┐
│ 📌 Trigonometry identities            ✏️ 🗑 │
│ sin²θ + cos²θ = 1 · derivations for…       │
│ MAT · Edited 2 min ago · 412 words         │
└────────────────────────────────────────────┘

ALL NOTES
┌────────────────────────────────────────────┐
│ Photosynthesis summary                     │
│ Light-dependent reactions occur in…        │
│ SCI · Edited yesterday · 180 words         │
└────────────────────────────────────────────┘
```

Cards reuse the Phase 2 subject-colour spine, `.chip`, `.icon-btn` and the empty-state
component. Snippet = first ~110 characters of the body, single-line-collapsed.

### 5.2 Editor

- **Mobile:** full-screen within the Notes route — a back button replaces the page header,
  title as a borderless large input, body as an auto-growing textarea filling the viewport,
  and a compact footer bar (subject · pin · preview · word count · save state).
- **Desktop (≥1024px):** two-pane — list on the left (fixed 340px, scrolls independently),
  editor on the right. Selecting a note never loses list scroll position.
- Typography inside the body uses the existing type scale at `--fs-body` with a comfortable
  `65ch` max measure.

### 5.3 Formatted preview (D1)

A ~70-line in-house renderer supporting `# / ## / ###`, `**bold**`, `*italic*`, `` `code` ``,
`- ` and `1. ` lists, `> quote`, `---`, and bare URLs. **Every input is HTML-escaped before
any tag is emitted** — no `innerHTML` of user text, no dependency, no `dangerouslySetInnerHTML`
equivalent. Unknown syntax renders literally. Preview is read-only; editing stays in the
textarea.

### 5.4 New CSS

New file **`css/notes.css`** only. `tokens/base/layout/components/modules/tasks.css` are
untouched; one `<link>` line is added to `index.html`.

### 5.5 Motion & accessibility

Reuses existing view/card/modal animations; the editor slides in on mobile using the
existing `view-in` keyframes. Save-state changes are announced politely at most once every
5 seconds through `#route-announcer` (never per keystroke). Editor fields have real labels
(visually hidden where the design is borderless), the back button is a real `<button>`,
focus moves to the Title on open and back to the originating card on close, and everything
honours `prefers-reduced-motion` / `data-motion="reduced"`.

---

## 6. Responsive behaviour

| Width | List | Editor |
|---|---|---|
| 320–479 | 1 column cards; filter chips scroll horizontally | Full-screen, footer bar sticky above the bottom nav, safe-area aware |
| 480–767 | 1 column, wider gutters | Full-screen |
| 768–1023 | 1 column capped at 760px (Phase 3 precedent) | Full-screen |
| ≥1024 | Left pane 340px, independent scroll | Right pane, body measure capped at 65ch |
| Any | No horizontal overflow; long unbroken words wrap; textarea never traps page scroll |

Android specifics: `inputmode="text"`, no focus-zoom (16px-equivalent inputs), on-screen
keyboard must not cover the save indicator (footer uses `position: sticky`, not `fixed`).

---

## 7. Persistence contract

1. Keystroke → in-memory draft updated immediately.
2. 600 ms idle → write through `data/notes.js` → `core/collection.js` → `core/store.js`.
3. Blur, subject change, pin, preview toggle, Back, route change, `pagehide` → immediate flush.
4. Every write returns success/failure; failure never discards the in-memory text.
5. Maximum possible loss: the last 600 ms of typing, and only if the tab is killed
   ungracefully (`pagehide` does not fire).

---

## 8. Testing strategy

### 8.1 Data layer (~50 assertions)

Create/read/update/delete · title and body clamping · empty-note discard rule · pin toggle ·
`updatedAt` advances on edit but `createdAt` never changes · partial-update merge · sort
orders (edited/created/title, pinned first) · search over title and body, case-insensitive,
with no-match · subject filter · unlink on subject delete · missing-subject rendering ·
malformed records dropped individually · non-array storage recovered · persistence verified
by reading raw `studenthub.v1.notes` · simulated quota failure returns `false` and keeps the
in-memory value.

### 8.2 Markdown renderer (~15 assertions)

Each supported construct renders correctly; **XSS suite**: `<script>`, `<img onerror>`,
`javascript:` URLs, HTML entities and attribute-breaking quotes must all render as inert
text. Unknown syntax passes through literally.

### 8.3 UI flows (~35 assertions)

New note → type → autosave fires → indicator reaches "Saved" · navigate away and back, text
intact · deep link `#/notes?note=<id>` opens the right note · refresh keeps it open · pin
moves the card · delete asks then removes · search and subject filter subset + counts · sort
reorders · empty states (no notes / none in filter / no matches) · subject detail Notes block ·
subject deletion keeps and unlinks notes · storage-failure path shows the error state.

### 8.4 Browser verification

2 themes × 6 widths (320/375/430/768/1024/1440) × 6 routes: zero horizontal overflow, zero
unlabelled inputs, zero clipped text, zero console errors; two-pane layout verified at
≥1024; a 5 000-character note renders and scrolls without jank; tab-order dump for the list
and the editor; reload persistence check.

---

## 9. Regression requirements (non-negotiable)

| Suite | Assertions | Requirement |
|---|---|---|
| Phase 2 regression | 117 | 100% pass, on the Phase 4 tree **and** the 8081 locked copy |
| Phase 3 tasks | 148 | 100% pass |
| **Total existing** | **265** | **Any single failure blocks Phase 4** |

Plus: all 30 Phase-2-owned files remain byte-identical (md5) except those explicitly listed
in §10.2; `studenthub-phase3-locked/` remains byte-identical to itself; both locked previews
keep serving v0.2.0 and v0.3.0.

---

## 10. Files

### 10.1 Created (6)

| File | Purpose |
|---|---|
| `js/data/notes.js` | Schema, sanitize, validation, CRUD, queries, sorts, unlink helper |
| `js/features/note-editor.js` | Editor component (title, body, footer, autosave engine) |
| `js/features/note-card.js` | Shared list card (list + subject detail) |
| `js/features/note-dialog.js` | Delete confirmation (and any future note dialogs) |
| `js/core/markdown.js` | ~70-line escaping renderer for the preview |
| `css/notes.css` | Notes-only styles |

### 10.2 Modified — additive only (7)

| File | Change | Risk |
|---|---|---|
| `js/views/notes.js` | Placeholder → real module (list + editor routing) | none |
| `js/core/collection.js` | `create/update` surface write success; optional `onError` hook | **medium** — locked Phase 2 file; covered by §9 |
| `js/features/subject-detail.js` | Append a "Notes" block | low |
| `js/features/subject-dialog.js` | Delete copy gains the notes line; calls the unlink helper | low |
| `js/core/icons.js` | +3 icons (pin, back, preview) | none |
| `js/views/settings.js` | "Notes saved" + approximate storage used | none |
| `index.html` | One `<link>` for `css/notes.css` | none |

**Untouched:** all Phase 1 CSS, `modules.css`, `tasks.css`, `router.js`, `store.js`, `dom.js`,
`datetime.js`, `settings.js` (core), `ui/*`, `config/routes.js` (the `notes` route already
exists), `data/subjects.js`, `data/timetable.js`, `data/schedule.js`, `data/tasks.js`, and
the Subjects / Timetable / Tasks / Dashboard views.

> Note: the Dashboard is deliberately **not** modified — see decision D4.

---

## 11. Definition of Done

Phase 4 is complete only when **all** of the following hold:

1. Every §2 feature works on the dedicated Phase 4 preview, with no placeholder UI.
2. ~100 new Phase 4 assertions pass, 0 failures.
3. The 265 existing assertions still pass, on both the working tree and the locked copies.
4. 0 console/page errors across the full 2 × 6 × 6 browser matrix.
5. 0 horizontal overflow, 0 unlabelled inputs, 0 real undersized tap targets at all six widths.
6. Autosave contract (§7) demonstrated in a real browser, including navigate-away-and-return
   and a simulated storage failure.
7. Markdown XSS suite passes with zero escapes.
8. Phase 2 and Phase 3 locked references verified byte-identical and still serving.
9. Completion report delivered in the Phase 3 format, with exact numbers.
10. You have manually tested and approved.

---

## 12. Risks & edge cases

| Risk | Mitigation |
|---|---|
| Touching `collection.js` (locked file) | Additive only; 265-assertion regression gate; locked copies untouched for diffing |
| localStorage quota (~5 MB) with long notes | 20 000-char cap per note, usage figure in Settings, explicit failure state |
| Losing text on navigation | Flush on blur, route change, `onUnmount` and `pagehide`; ≤600 ms worst case |
| XSS through the preview renderer | Escape-first renderer + dedicated XSS test suite |
| Editor scroll/keyboard issues on Android | Sticky (not fixed) footer, safe-area padding, tested at 320px |
| Deep-link `?note=` colliding with router behaviour | Router already parses query strings and passes `ctx.query`; no router change needed |
| Scope creep | §2.1 non-goals |

---

## 13. Decisions needed before implementation

| ID | Question | Recommendation |
|---|---|---|
| **D1** | Markdown-lite preview, or plain text with preserved line breaks only? | **Markdown-lite** — high value for study notes, ~70 lines, no dependency, XSS-tested |
| **D2** | Free-form tags in addition to subject linking? | **No** — subject + search + pin covers it; tags add a second taxonomy to maintain |
| **D3** | Per-note "Copy to clipboard" / download `.md`? | **Defer to Phase 8** (data portability), keeping Phase 4 tight |
| **D4** | A "Recent notes" section on the Dashboard? | **No** — the Dashboard already carries Next class, Today, stats and Tasks; notes are reached from the nav and Subject detail |
| **D5** | Deleting a subject: keep & unlink notes (as with tasks), or delete them? | **Keep & unlink**, consistent with Phase 3 D1 |

---

*Awaiting approval. No Phase 4 file will be created or modified until you say go.*
