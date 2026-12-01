# Klasse über den Server (Phase A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Klassen über den Server (Code beitreten), 5. Reiter „Klasse" mit Rangliste und geteilten Terminen.

**Architecture:** Neue SQL-Datei mit Tabellen + RPCs (security definer, nur eigene Klasse), Server-Schnittstelle um Klassen-Methoden erweitert (Fake + Supabase), neuer Reiter `KlasseTab`; Planer-Haken schreibt in `class_entries`.

**Tech Stack:** wie bisher (Preact/htm, supabase-js 2.119.0, pglite, node --test, Playwright).

**Spec:** `docs/superpowers/specs/2026-12-01-paukbar-klasse-duelle-design.md` (Abschnitt „Umfang jetzt: Phase A")

## Global Constraints
- Eine Klasse pro Person. Code-Format `PREFIX-XXX` (PREFIX = bis 5 Großbuchstaben/Ziffern aus dem Namen, sonst `KLASSE`; XXX aus `ABCDEFGHJKMNPQRSTUVWXYZ23456789`). Eingabe ohne Groß-/Kleinschreibung und Leerzeichen.
- Sichtbar für Mitglieder NUR: Anzeigename (`state.profile.name`), XP der Woche (Mo–heute, Europe/Berlin, aus `state.log[datum].xp`), geteilte Termine.
- Website: Reiter-Reihenfolge Lernen · Planer · **Klasse** · Zettel · Profil (Claude: + KI vor Profil). Claude-Version: Reiter zeigt die alte Code-Klasse.
- Kein Realtime in Phase A.

## Review Focus
1. Falscher/unbekannter Code oder schon in einer anderen Klasse → klare Meldung, nichts ändert sich (Test Task 1 + 3).
2. Letztes Mitglied verlässt die Klasse → Klasse und ihre Termine verschwinden, keine Waisen (Test Task 1).
3. Nicht-Mitglied versucht Termine/Mitglieder zu lesen oder fremde Termine zu ändern → nichts (Test Task 1).
4. Offline im Klasse-Reiter → Hinweis statt Absturz, Planer funktioniert weiter (Test Task 3).
5. Geteilter Termin wird im Planer geändert/gelöscht → Klassen-Termin folgt (Test Task 4).

---

### Task 1: SQL `supabase/klasse.sql` mit pglite-Tests
**Files:** Create `supabase/klasse.sql`, `tests/unit/klasse-schema.test.js`
**Produces:** Tabellen `classes(id, code unique, name, created_by, created_at)`, `class_members(class_id, user_id unique, joined_at)`, `class_entries(id, class_id, author, ref, kind, subject_id, subject_name, subject_color, title, date, time, topic_ids text[], updated_at, unique(class_id, author, ref))`; Funktionen `my_class_id()`, RPCs `create_class(class_name text) returns jsonb {id, code, name}`, `join_class(class_code text) returns jsonb`, `leave_class()`, `class_overview() returns jsonb {class:{id,code,name}, members:[{user_id, name, week_xp, me}]}|null`; RLS für `class_entries` (lesen: Mitglieder; schreiben/löschen: Autor & Mitglied).
- [ ] Tests zuerst (pglite mit Stub + schema.sql + klasse.sql): gründen liefert Code im Format; zweites Gründen/Beitreten in andere Klasse → `already_in_class`; falscher Code → `bad_code`; Code klein/mit Leerzeichen geht; Übersicht zeigt Namen + Wochen-XP (Log-Einträge dieser Woche zählen, letzte Woche nicht) und keine fremden Daten; Nicht-Mitglied sieht keine `class_entries`; fremder Autor kann Eintrag nicht ändern/löschen; letzter Austritt löscht Klasse + Einträge; läuft zweimal ohne Fehler.
- [ ] RED → SQL schreiben → GREEN → `npm test` → Commit.

### Task 2: Server-Schnittstelle (Fake + Supabase)
**Files:** Modify `src/server/fake.js`, `src/server/supabase.js`; Tests `tests/unit/server-fake.test.js`, `tests/unit/server-supabase.test.js`
**Produces:** `createClass(name) -> {id, code, name}`, `joinClass(code) -> {id, code, name}` (Fehler `bad_code`, `already_in_class`), `leaveClass()`, `classOverview() -> {class, members:[{name, weekXp, me}]} | null`, `listClassEntries() -> [{id, ref, kind, subjectId, subjectName, subjectColor, title, date, time, topicIds, mine}]`, `shareEntry(entry, subject)` (upsert per ref), `unshareEntry(ref)`.
- [ ] Tests zuerst (Fake-Regeln wie SQL; Supabase-Mapping mit Mock-Client: RPC-Namen/Argumente, Fehler `bad_code`/`already_in_class`).
- [ ] RED → implementieren → GREEN → Commit.

### Task 3: Reiter „Klasse"
**Files:** Create `src/ui/KlasseTab.js`; Modify `src/ui/TabBar.js`, `src/ui/icons.js` (IconUsers), `src/app.js`, `src/ui/ProfileTab.js` (Eintrag „Meine Klasse" weg), `src/styles.css`; Test `tests/e2e/klasse-server.test.mjs` (+ bestehende Klassen-Tests auf den Reiter umstellen)
- [ ] e2e zuerst (Fake): Reiter „Klasse" in der Mitte; ohne Klasse: „Klasse gründen" (Name vorbelegt) und „Mit Code beitreten"; nach Gründen: Code sichtbar + „Einladung kopieren"; falscher Code → „Diesen Code gibt es nicht"; Rangliste zeigt mich mit „(du)" und Wochen-XP; „Quiz-Duelle kommen bald"; „Klasse verlassen" mit Bestätigung; offline → „Keine Verbindung – Klasse gerade nicht erreichbar". Ohne Server (Claude/preview): Reiter zeigt die Code-Klasse.
- [ ] RED → bauen → GREEN (alle e2e) → Commit.

### Task 4: Termine teilen über den Server
**Files:** Modify `src/ui/PlannerTab.js`, `src/ui/KlasseTab.js`; Test `tests/e2e/klasse-server.test.mjs`
- [ ] e2e zuerst: Klausur mit Haken „Mit der Klasse teilen" speichern → erscheint im Klasse-Reiter unter „Termine der Klasse"; Mitschüler (Fake `_as`) sieht ihn und kann „In meinen Planer" (danach „Im Planer ✓"); Titel im Planer ändern → Klassen-Termin geändert; löschen oder Haken weg → Klassen-Termin weg.
- [ ] RED → bauen → GREEN → Commit.

### Task 5: Auslieferung
- [ ] `docs/server-setup.md`: Abschnitt „Klasse einrichten" (klasse.sql ausführen). Build, `website/` aktualisieren, alle Tests, Commit + Push, Abschlussprüfung (frischer Prüfer).
