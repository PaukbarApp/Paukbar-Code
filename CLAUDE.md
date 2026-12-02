# Paukbar – Anleitung für Claude

Paukbar ist eine kostenlose Lern-App fürs Fachabi (Fokus FOS Wirtschaft, Niedersachsen, Klasse 12), gebaut für eine Klasse und Freunde. Der Betreiber ist Schüler, nicht technisch, schreibt Deutsch, meist vom Handy, und hat ein begrenztes Nutzungslimit.

## Bei jeder neuen Session zuerst
1. `PROJECT_STATUS.md` (Stand, Bugs, nächste Schritte) und `SESSION_NOTES.md` (letzte Entscheidungen, offene Punkte beim Betreiber) lesen.
2. `git log --oneline -10` und `git status`; dann `npm test` (Unit, ~15 s). Rot? Erst klären.
3. Vor größeren Aufgaben: Umfang und Token-Kosten kurz nennen, bei viel Aufwand fragen (Limit des Betreibers wurde mehrfach erreicht).
4. Am Ende: `SESSION_NOTES.md` und bei Bedarf `PROJECT_STATUS.md` aktualisieren, committen, pushen.

## Befehle
- `npm test` – Unit-Tests (`tests/unit/**/*.test.js`, node --test, inkl. SQL-Tests mit pglite)
- `npm run e2e` – baut und startet Playwright-Tests (`tests/e2e/**/*.test.mjs`, ~3 min)
- `npm run build` – schreibt `dist/index.html` (Claude-Artifact), `dist/preview.html` (Tests), `dist/site/*` (Website)
- `node tools/validate-content.mjs src/content/<datei>.js <id1,id2,…>` – Inhaltsprüfung (muss `OK` ausgeben)

## Technik
Preact 10 + htm (kein JSX, kein Framework-Router), esbuild-Bundle inline in eine HTML-Datei, `@supabase/supabase-js` 2.119.0 (exakt gepinnt), Tests: node --test, Playwright (vorinstalliert), `@electric-sql/pglite` für SQL-Tests. Kein TypeScript, keine CSS-Frameworks.

## Architektur (src/)
- `main.js` – Start: wählt Server (`server/index.js#getServer`), zeigt bei Server zuerst `ui/Login.js#Gate`, sonst Claude-Capabilities (`ai/capabilities.js`).
- `app.js` – App-Kontext (`useApp()`), Tabs, Overlay-Stapel (Zurück-Geste schließt oberste Ebene), Lerntimer, Update-Prüfung (Website), Sync-Status/Konflikt-Dialog.
- `state/` – `schema.js` (Zustand + `migrate`), `actions.js` (reine Funktionen `(state, …) → state`), `store.js` (Speichern), `backup.js`.
- `server/` – eine Schnittstelle, drei Umsetzungen: `supabase.js` (echt), `fake.js` (Tests, Code immer `123456`), `index.js` (Auswahl). Neue Server-Funktion = in beiden + Tests.
- `content/` – Lerninhalte (siehe unten), `catalog.js` (Fächer, Tracks, `getTopic`), `formeln.js` (Formeln pro Thema).
- `logic/` – reine Logik (Karteikarten/Leitner, Klausur-Generator Mathe, Insights, Planer, Klasse-Codes alt, Bilder).
- `ui/` – Komponenten je Bereich (Tabs: Lernen, Planer, **Klasse**, Zettel, [KI nur in Claude], Profil).

**Zwei Auslieferungen aus einem Code:** Claude-Artifact (`dist/index.html`, ohne supabase-js: `build.mjs` ersetzt `server/supabase.js` durch einen Stub; kein Server, Speicher über Capability `db` bzw. localStorage) und Website (`dist/site/index.html` mit Server, Anmeldung, Börse, Klasse). `getServer` liefert `null` im Artifact (gerahmt) und auf `?test=1`-Seiten ohne `fakeServer`.

**Speichern (`store.js`):** Modi `cloud` (Website), `db` (Claude), `local`, `memory`. Cloud: lokale Kopie + `paukbar:v1:base`/`:dirty`; Hochladen nur über RPC `put_state(base, force)` – ein neuerer Stand eines anderen Geräts wird nie still überschrieben, sondern Status `conflict` → Dialog „Welchen Stand behalten?“. `store.forget()` vor Abmelden/Löschen.

**Datenbank (Supabase, Frankfurt):** `supabase/schema.sql` (Profile, Stand, Thumbs, Börse mit Stern/Speichern/Meldungen/Papierkorb/Moderation/Audit-Log, Admin-RPCs, `put_state`, `svc_*` nur für die Function), `supabase/storage.sql` (Bucket `zettel` = alte öffentliche Bilder, Bucket `materials` = privat, alles Neue), `supabase/klasse.sql` (Klassen, Mitglieder, geteilte Termine). Edge Function `supabase/functions/materials/*.js` (Upload prüfen, Aufräumen) → `npm run build` bündelt nach `dist/functions/materials/index.ts` (Betreiber fügt sie im Supabase-Editor ein). Alle idempotent; der Betreiber führt sie im SQL-Editor aus (Anleitung: `docs/server-setup.md`). Regeln stehen in RLS/Triggern; SQL-Änderungen immer mit pglite-Test (`tests/unit/*schema*.test.js`, Stub: `tests/unit/support/supabase-stub.sql`).

## Inhalte
- Jedes Thema: `{id, title, short, formeln?, sheet:{overview{text,merksatz}, mustKnow[], example{task,steps[],result}, traps[], checklist[]}, quiz[6]}`; Quiz-Typen `mc` (4 Optionen), `tf`, `order` (je mind. 1).
- Karteikarten entstehen automatisch aus `mustKnow`: jeder Punkt `**Stichwort:** Erklärung`, Stichwort < 60 Zeichen.
- Schreibweise: Deutsch, Du-Ansprache, Unicode-Mathe (x², √, ·, −, f′ in Formeln), Dezimalkomma. Verboten (Validator): `$`, `^`, Backslash, LaTeX. Jede Rechnung mit `node -e` nachrechnen.
- Anleitung für neue Themen: `docs/content-brief.md`. Neue Datei in `catalog.js` bzw. `extra.js` einhängen; ID-Präfixe: `ma-`, `de-`, `en-`, `bv-` (LG 4), `lg2-`, `in-` (LG 5), `lg1-`, `po-`, `re-`, `bi-`.
- Unterrichtsmaterial des Betreibers hat Vorrang; Fehler darin dem Betreiber nennen und in der App richtig machen.

## Arbeitsweise
- TDD: Test zuerst, rot sehen, dann Code. Nach jeder Änderung `npm test`, vor Auslieferung `npm run e2e`.
- e2e mit Server: `?test=1&fakeServer=1` (+ `fakeUser=`, `fakeOffline`, `fakeRemoteXp=`), Helfer `loginFake`, `until` aus `tests/e2e/helpers.mjs`. **Nie** `page.waitForFunction(async …)` (ein Promise gilt sofort als wahr).
- Größere Features: superpowers-Ablauf (brainstorming → Design in `docs/superpowers/specs/` → Plan in `docs/superpowers/plans/` → umsetzen → frischer Prüfer am Ende). Entscheidungen im Design festhalten.
- Commits: `git -c user.name="Paukbar" -c user.email="paukbar@localhost" commit …` mit den Trailern aus dem System-Hinweis; **keine Modell-IDs** in Commits/Code. Push: `git push origin paukbar-phase1:main` (Repo PaukbarApp/Paukbar-Code, privat).

## Auslieferung
1. `npm run build`, Tests grün.
2. Claude-Artifact: `dist/index.html` veröffentlichen → https://claude.ai/artifact/4XKACWmfBwuWpaVoLXFgUe (gleicher Pfad = gleiche URL).
3. Website: `cp -r dist/site/* website/` und dem Betreiber `website/index.html` schicken (+ geänderte Bilder, + Ordner `pdf/` wenn pdf.js neu ist). Er lädt sie selbst bei GitHub `PaukbarApp/PaukbarApp.github.io` hoch – Dateiname muss exakt `index.html` sein. Nutzer bekommen „Neue Version – Aktualisieren“.
4. Neues SQL? Erst SQL ausführen lassen, dann `index.html` hochladen (Reihenfolge sagen!).

## Design
Marke und Stimme: `docs/brand-guidelines.md` (Design-System-Artifact: https://claude.ai/artifact/HEPjDVyrCADAr6wA5iHwZ4). Kurz: Lila `#5527d8` (Aktionen), Neongelb `#e4ff3a` (Textmarker, sparsam, Text darauf `#1b1533`), Papier `#fffdf6` mit Karo für Lernzettel; Unbounded (Überschriften) + Figtree (Text); Radien 12/18/999 px; Maskottchen Blitzi (happy/neutral/encourage, max. 1 pro Bildschirm). Tokens in `src/styles.css` (`:root` + Dark-Theme). Alles muss auf 360 px Breite funktionieren; Hell- und Dunkelmodus prüfen (Screenshot mit Playwright).

## Feste Regeln
- **Geheimnisse:** Nur Supabase-URL und *publishable* Key stehen in `src/config.js` (öffentlich gedacht). Niemals Secret-/Service-Key, Passwörter oder App-Passwörter in Code, Chat oder Commits.
- **Datenschutz:** Noten, Fehler und Lernstand einzelner Personen sind privat; Admin sieht nur Summen; Klasse sieht nur Name, Avatar/Rand/Titel, Wochen-XP, Duell-Siege/-Ergebnisse, „online“ und geteilte Termine. Keine persönlichen Daten an externe Dienste. Dateien von Mitschülern (z. B. LG-1-Projektordner, Religion-Ergebnisse) nicht öffnen oder verwenden.
- **Börse:** eine zentrale Börse; freigegebene Einträge sehen alle Angemeldeten. Klassen an Einträgen ordnen nur ein (Filter, später Benachrichtigung) – **nie** Zugriff (`can_read_zettel` ohne Klasse). Alte Einträge (Bucket `zettel`) bleiben öffentlich wie vorher; das ändern nur mit Zustimmung des Betreibers. Nur selbst erstelltes Material; keine Lehrer-Arbeitsblätter, keine Namen/Gesichter. Admin sieht Kontodaten und Moderationsinhalte, nie Lernstände.
- Alles bleibt gratis (`PREMIUM_ENABLED = false`); KI nur in der Claude-Version.
- Antworten an den Betreiber: Deutsch, einfach, Schritt für Schritt, mit genauen Klick-Wegen. **Immer Caveman-Stil** (Skill `caveman:caveman`: kurze Sätze, kleine Wörter, max. 3 Punkte), bis der Betreiber es ausstellt.
