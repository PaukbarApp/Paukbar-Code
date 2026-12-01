# Klasse-Reiter 2 & Börse nach Klasse – Plan

> REQUIRED SUB-SKILL: superpowers:executing-plans. Spec: `docs/superpowers/specs/2026-12-01-paukbar-klasse2-design.md`

**Global:** German UI, 360 px, light/dark; class data only for members; no user ids to clients.
**Review Focus:** 1. A/B week near year change / anchor in the future → correct week. 2. Two members save at once → no crash, last wins. 3. Old Börse notes without class → still visible. 4. Timetable with long subject names at 360 px → no side scroll. 5. Leaving the class / no class → Stundenplan tab says so.

### Task 1: `src/logic/timetable.js`
`DEFAULT_PERIODS`, `emptyTimetable(mode)`, `weekType(anchorMonday, date) → 'A'|'B'`, `normalizeTimetable(tt) → tt` (limits), `cellKey(day 0–4, period)`. Tests first.
### Task 2: Server – timetable + cohort
`klasse.sql`: `class_timetable`, `get_timetable()`, `save_timetable(tt_mode, tt_anchor, tt_periods, tt_cells)`; `schema.sql`: `zettel.cohort` + `alter … add column if not exists`. Fake + Supabase: `getTimetable() → {mode, anchor, periods, cells, updatedBy, updatedAt} | null`, `saveTimetable(tt)`, `listZettel({ subjectId, cohort })`, `uploadZettel({ …, cohort })`. pglite + unit tests first.
### Task 3: UI – Klasse sub-tabs, Stundenplan, Kalender
`KlasseTab` → head + segment; `src/ui/Timetable.js`; Kalender month grid. e2e first (sub-tabs, setup normal/AB, edit cell, A/B switch, no Börse link).
### Task 4: UI – Börse class filter + upload class
`Boerse.js`, `ZettelTab.js` upload sheet. e2e first.
### Task 5: Review, docs, delivery (schema.sql + klasse.sql + index.html).
