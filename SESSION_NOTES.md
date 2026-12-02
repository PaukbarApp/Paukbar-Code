# Session-Notizen

Neueste Session oben. Pro Session: was geändert, warum, was offen ist. Alte Einträge kürzen statt anhäufen.

## 2026-12-02 (6) – Großes Update, Phase 1: Börse erweitert
**Ablauf:** Plan `IMPLEMENTATION_PLAN.md` V1→V4 (Betreiber: eine zentrale Börse, Klassen nur Einordnung, alte Börse unverändert), dann „Fang einfach an“ → Bauplan `docs/superpowers/plans/2026-12-02-boerse-phase1.md`, inline umgesetzt. E13 (Mitglied = Profil-Klasse) und E14 (max. 3 Klassen) wie vorgeschlagen.
**Gebaut:** SQL in `schema.sql`/`storage.sql` (statt eigener `boerse.sql`, siehe Plan §16) · Edge Function `supabase/functions/materials` (gebaut nach `dist/functions/materials/index.ts`) · Server-Schnittstelle (`listBoerse`, `uploadEntry`, `entryFiles`, Stern/Speichern/Melden/Papierkorb, `admin*`) · UI `Boerse.js`, `BoerseUpload.js`, `BoerseViewer.js`, `AdminBoerse.js`, `logic/pdf.js` (pdf.js 6.4.299 legacy, Dateien `pdf/*.js`) · Claude-Version: Börsen-Screens als leere Platzhalter (bleibt < 800 KB).
**Prüfung:** Selbst-Review (ohne Sub-Agent), 2 Funde behoben: CORS-Vorabprüfung erlaubt angefragte Header · pdf.js als `.js` (GitHub-Pages-MIME).
**Beim Betreiber offen (Reihenfolge!):** 1. `schema.sql` + `storage.sql` ausführen · 2. Function `materials` anlegen (Editor, JWT-Schalter aus) · 3. `index.html` + Ordner `pdf` hochladen. Anleitung: `docs/server-setup.md` §10.
**Zu prüfen beim Einrichten [PRÜFEN]:** Name des JWT-Schalters, Service-Key-Variable (`SUPABASE_SERVICE_ROLE_KEY` oder `SUPABASE_SECRET_KEYS`), Upload per signiertem Link aus dem Browser.

## 2026-12-02 (5) – Lernzettel nur noch als Bilder-Bündel
Betreiber: „Pflicht, nur als Bündel“. `SheetView` zeigt direkt 4 Bilder zum Wischen (`PageSwiper` aus `Boerse.js`, Seitentitel als Überschrift), darunter Quiz / Karteikarten / Bilder teilen; lange Zettel-Seite und A4-PNG-Download entfernt (`renderSheetPng` weg). Börse-Bundles öffnen denselben Lernzettel.

## 2026-12-02 (4) – Mathe-Probeklausuren + Lernzettel-Bilder
**Anlass:** Betreiber schickte Probeklausur Nr. 2 + Lösungen (Mathe, FOW 12; Arbeit laut Notizen 7.12.) – „verschiedene Probeklausuren“ + „für jedes Thema ein Bundle in der Börse“ + in der App wischen. Vorlage nachgerechnet: fehlerfrei (Teil c nutzt bewusst ein anderes G).
**Gebaut:** Generator (keine Textkopie der Vorlage) mit Lösungsweg; Prüfer hat 20 000 Seeds nachgerechnet – keine Fehler; Review-Fixes: Firma macht immer irgendwo Gewinn, Gewinnmaximum mit G″ und Gmax, Note live + exakte Grenze, kein „+ 0x“, keine Steigungsfrage am Extrempunkt. Lernzettel-Bilder werden im Gerät gezeichnet (kein Upload, kein Speicher).
**Aufgeschoben:** XP aus Selbstbewertung (bis 54 je Klausur, wiederholbar) · Lösungen/Punkte gehen beim Schließen verloren · `renderSheetPng` doppelt `paint`-Code.

## 2026-12-02 (3) – Quiz-Abwechslung
**Geändert:** Mischen (Fragen, MC-Antworten, Reihenfolge-Aufgaben) pro Versuch · Fragetyp `multi` · „Mehr üben“ im Thema · Zufallsprüfung mit ⅓ automatischen Fragen · Karteikarten nur Begriffe, teils rückwärts · kurzes SQL-Update `supabase/update-2026-12-02.sql` (Betreiber hat es ausgeführt, Server geprüft: `cohort` + `more_paths` da).
**Review-Fixes:** Mehrfachauswahl-Ablenker nur aus anderen Fächern (vorher falsch-negativ), Überschriften raus, lange Erklärungen raus, Begriff nicht doppelt.
**Als Nächstes:** Push-Erinnerungen (Design mit Betreiber) oder GuS-Inhalte (Betreiber liefert Material).

## 2026-12-02 (2) – Börse-Fix, Seiten-Bündel, „Eigene“ weg
**Problem:** Börse lud nicht – Betreiber hatte neue `index.html` ohne neues `schema.sql` (Spalte `cohort` fehlte; per Server-Abfrage bestätigt, `klasse.sql` war schon drin). **Fix:** App fällt bei fehlender Spalte auf alte Abfrage zurück.
**Neu:** mehrere Fotos = ein Börsen-Zettel mit Wischen (`more_paths`, Trigger prüft jede Seite, `admin_pending`/`admin_delete` neu – ältere DB: App lädt pro Seite einzeln hoch) · Website ohne „Eigene“ (Betreiber: „genauso wie die Börse“); alte private Zettel bleiben im Konto, auf der Website aber unsichtbar.
**Umgebung:** Cloud-Umgebung „Paukbar-Code“ angelegt (darf `phxotatzywstsgokadou.supabase.co`), damit Claude den Server direkt prüfen kann.
**Beim Betreiber offen:** `schema.sql` ausführen (Spalten `cohort`, `more_paths`), DANN `index.html`.

## 2026-12-02 – Klasse-Unterreiter, Stundenplan, Börse nach Klasse
**Geändert:** Klasse-Reiter mit Kopf + Unterreitern (Duelle/Rangliste/Stundenplan/Kalender), Börsen-Link raus · Klassen-Stundenplan (`src/logic/timetable.js`, `src/ui/Timetable.js`, `class_timetable` + RPCs in `klasse.sql`) · Monatskalender der geteilten Termine · Börse: `zettel.cohort` (schema.sql), Filter Klasse → Fach, Klasse beim Teilen wählbar · Track „Soziales“ heißt jetzt „Gesundheit & Soziales“ · Planer-Test-Datumsfehler behoben.
**Entscheidungen (Betreiber):** alle dürfen den Stundenplan ändern · vor dem Eintragen „normal“ oder A/B wählen (Freundin aus dem BG hat A/B) · Börse-Klasse = Bildungsgang + Jahrgang. **Claude:** Kalender-Liste zeigt alle kommenden Termine · Daten laden beim Unterreiter-Wechsel neu · Wochenende = kommende Woche · Konfliktschutz wie `put_state`.
**Beim Betreiber offen:** `schema.sql` UND `klasse.sql` ausführen, DANN `index.html` hochladen (Börse lädt sonst nicht).
**Als Nächstes:** Quiz-Abwechslung → Push-Erinnerungen. GuS-Inhalte kommen vom Betreiber.

## 2026-12-01 (3) – Profil-Umbau, Avatare, Pauk-Pass
**Geändert:** Profil mit Unterreitern (Dashboard/Profil/Support/Admin), Admin jetzt im Unterreiter (vorher Overlay), Nachricht-Formular direkt im Support, Blitzi-Avatare + Ränder + Titel + Pauk-Pass (`src/logic/pass.js`, `src/ui/Avatar.js`), Klasse/Duell zeigen Avatare (`class_overview` liefert `look`, Präsenz-Meta `{name, look}`).
**Entscheidungen:** Betreiber: kein Foto, „Blitzmojis“, Ränder durch Abzeichen/XP, Battlepass nur mit XP. Claude: Stufenkosten min(100+50·(k−1), 500), Belohnungen Avatare/Ränder/Titel, dauerhaft, Klasse sieht Look.
**Beim Betreiber offen:** `klasse.sql` erneut ausführen (jetzt auch mit Avataren), DANN `website/index.html` hochladen.
**Neue Wünsche (Reihenfolge):** Quiz-Abwechslung → Stundenplan im Klasse-Reiter → Push-Erinnerungen. Betreiber sorgt sich um Server-Last: Gratis-Grenzen reichen locker (gesagt).

## 2026-12-01 (2) – Live-Duelle
**Geändert:** Live-Quiz-Duelle gebaut (Plan `docs/superpowers/plans/2026-12-01-paukbar-duelle.md`): SQL in `supabase/klasse.sql` (Tabellen `duels`, `duel_answers`, RPCs, Realtime-Policies), Fake-Server mit Kanälen + `_view` + `_bot`, `src/logic/duel.js`, `src/logic/duelGame.js`, `src/ui/Duel.js`, `src/ui/classLive.js`, Klasse-Reiter mit Duell-Karte, Datenschutz-Text ergänzt. Frischer Prüfer: 3 wichtige Punkte behoben (Wartezimmer, Zurück-Geste, Kanal neu verbinden), Rest in PROJECT_STATUS.
**Entscheidungen (Claude):** „Gegner weg“ = Ende nach Punkten (Design-Entscheidung 2) · Duell-SQL in `klasse.sql` (ein Schritt für den Betreiber) · Größengrenze Claude-Seite 700 → 800 KB · Test-Timing über `&duelFast=1`.
**Beim Betreiber offen:** `klasse.sql` (neu, mit Duellen) ausführen, DANN `website/index.html` hochladen · Admin-SQL · Markt-Zettel korrigieren/teilen.
**Als Nächstes:** Profil-Umbau besprechen/bauen (Wunsch: Unterreiter Dashboard/Profil/Support, schöneres Admin, Blitzi-Avatare mit Rändern, „Pauk-Pass“ mit XP-Belohnungen). Antwortstil: Caveman (kurz, einfach) – Betreiber will das „viel intensiver“.

## 2026-12-01 (lange Session, mehrfach kompaktiert)

**Geändert (Reihenfolge):** Phase 1 (Notenverlauf, Lernkalender, Zufallsprüfung, Notfallmodus) → Formeln pro Thema statt pro Fach, Fächer umbenannt („Marketing (LG 2)“ usw.) → Probeklausur mit Themenwahl → 18 neue Themen (Mathe 4, LG 4 5, Bio 3, LG 2 3; Mathe II/LG 5/Politik/Englisch abgebrochen durch Nutzungslimit, nichts davon geschrieben) → Website: Update-Hinweis, Sichern-Knopf, Vorschaubild → Server (Supabase): Anmeldung, Sync, Börse, Admin → Review-Fixes (Bild-Löschen, Konflikt-Schutz `put_state`, Offline-Start) → Marke + Folien → LG 4 Markt-Themen aus Notizen (`src/content/markt.js`) → mehrere Fotos pro Upload → Klasse über Server + Reiter + Review-Fixes.

**Entscheidungen (Betreiber):** alles gratis · Anmeldung Pflicht auf der Website (E-Mail + 6-stelliger Code, kein Passwort, kein Magic-Link wegen iPhone-Home-App) · Newsletter nur mit eigenem Haken · Admin sieht nur Summen · Börse öffentlich lesbar, Hochladen nur angemeldet · Klasse über Server, eigener Reiter in der Mitte · Duelle live (b), erst später, nur innerhalb der Klasse.
**Entscheidungen (Claude, bestätigt oder unwidersprochen):** Supabase (Frankfurt) statt Firebase/eigenem Server · Gmail-SMTP für Codes · erste 3 Zettel neuer Nutzer brauchen Freigabe, 3 Meldungen verstecken · Bilder ≤ 1600 px / 300 KB · Klassen-Code 5 Zufallszeichen, 10 Fehlversuche/10 min · Claude-Version bleibt ohne Server.

**Beim Betreiber – Stand laut Chat:**
- Erledigt: `schema.sql` + `storage.sql` ausgeführt, Gmail-App-Passwort + SMTP, Mail-Vorlagen auf `{{ .Token }}`, Anmeldung mit eigener Mail klappt.
- Nicht bestätigt: Secret Key gelöscht (Dialog war offen) · OTP-Länge 6 / Site-URL / Rate-Limit 100 · neueste `index.html` hochgeladen.
- Offen: **`supabase/klasse.sql` ausführen** (vor dem Hochladen der neuen `index.html`!) · sich zum Admin machen (SQL in `docs/server-setup.md` §7) · eigene Markt-Zettel teilen und freigeben (vorher 2 Fehler in den Notizen korrigieren: Nachfrageüberhang = Preis *unter* GP; Bedürfnispyramide Stufe 1 *physiologisch*).
- Klausuren: LG 4 am 2.12., Bio 3.12., Mathe 7.12., LG 2 10.12., LG 5 11.12.

**Als Nächstes (damals):** Betreiber-Punkte → Inhalte LG 5 + Politik → Duelle (erledigt, siehe oben).

**Zu untersuchen:** Live-Verhalten von `delete_my_account` und Trigger auf `auth.users` in echtem Supabase (nur im pglite-Stub getestet) · ob iPhone-Home-App den Update-Hinweis zuverlässig zeigt.

**Nützlich:** Inhaltszahlen neu ermitteln:
`node -e "import('./src/content/catalog.js').then(c=>c.SUBJECTS.forEach(s=>console.log(s.id,s.topics.length)))"`
Geplante Englisch-Themen (Auftrag lag vor): `en-tenses, en-grammar, en-analysis, en-comment, en-mediation, en-business` in `src/content/englisch.js` (Datei existiert, leer, eingehängt).
