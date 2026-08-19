# Phase 4 — Preview & Implementation Plan

*Companion to `PHASE-4-SPEC.md`. This document covers **how** Phase 4 will be built,
previewed and verified — not what it does. No code has been written.*

---

## 1. Preview ports

| Port | Serves | Directory | State |
| --- | --- | --- | --- |
| 8081 | **Phase 2 locked** | `studenthub-phase2-locked/` (`r--r--r--`) | frozen, v0.2.0 |
| 8083 | **Phase 3 locked** | `studenthub-phase3-locked/` (`r--r--r--`) | frozen, v0.3.0 — created today |
| 8082 | Live tree, *your existing test data* | `studenthub/` | becomes Phase 4 as work lands |
| **8084** | **Dedicated Phase 4 preview** | `studenthub/` | **new — clean-slate origin** |

Why both 8082 and 8084 serve the same folder: browser storage is per-origin, so the
subjects, classes and tasks you already entered live on **8082** only. Keeping 8082 lets you
test Phase 4 against your real data; **8084** gives a first-run experience with empty
storage — the state a new user sees. Both send `Cache-Control: no-store` and never answer
`304`.

**The Phase 4 preview URL will be:** `https://8084-<sandbox>.e2b.app/#/notes`

Ports 8081 and 8083 stay untouched for the entire phase and are the rollback baselines.

---

## 2. Work order

| # | Milestone | Deliverable | Gate before moving on |
|---|---|---|---|
| M1 | Data layer | `js/data/notes.js` + collection write-result plumbing | ~50 data assertions green; **265 regression assertions green** |
| M2 | Markdown renderer | `js/core/markdown.js` | ~15 assertions incl. the full XSS suite |
| M3 | List view | `js/views/notes.js` (list), `note-card.js`, `css/notes.css` | List renders, filters/search/sort work, empty states correct |
| M4 | Editor + autosave | `note-editor.js`, deep link `?note=`, save indicator | Autosave contract §7 proven in a real browser |
| M5 | Integrations | Subject detail block, subject-delete unlink, Settings counters | Cross-module assertions green |
| M6 | Hardening | Responsive matrix, a11y, storage-failure path, polish | Definition of Done §11 fully met |

Regression suites are run at **every** milestone, not only at the end — that is how the two
Phase 3 CSS bugs were caught early.

---

## 3. Verification runbook (identical to Phase 3)

```bash
node tests/phase2-regression.mjs                              # 117 — must stay green
node tests/phase2-regression.mjs /home/user/studenthub-phase2-locked
node tests/phase3-tasks.mjs                                   # 148 — must stay green
node tests/phase4-notes.mjs                                   # new, ~100
node tests/browser-phase4.mjs                                 # matrix + console + a11y
```

Plus the lock check: md5 of all Phase-2/3-owned files against `studenthub-phase2-locked/`
and `studenthub-phase3-locked/`, and confirmation that 8081/8083 still report v0.2.0/v0.3.0.

---

## 4. Rollback

Any regression that cannot be fixed quickly is resolved by diffing the working tree against
`studenthub-phase3-locked/` and reverting the offending file — the locked copy is a complete,
approved, read-only build, so recovery never depends on memory or history.

---

## 5. Reporting

At the end you receive the same report format you approved for Phase 3:

1. Completion report · 2. Exact preview URL · 3. Phase 4 test results · 4. Phase 2 + Phase 3
regression results · 5. Browser/responsive results · 6. Console errors and known issues ·
7. Concise list of everything implemented · 8. Lock verification for Phases 2 and 3.

Phase 4 will **not** be marked complete until you have manually tested it.

---

## 6. Estimated footprint

~1 400 new lines across 6 new files, ~90 added lines across 7 existing files, one new
stylesheet, **zero new dependencies**. Expected build after Phase 4: ~64 files, ~560 KB.

---

## 7. What I need from you to start

1. Approval of `PHASE-4-SPEC.md`.
2. Answers to decisions **D1–D5** in §13 of the spec (my recommendations are marked).
