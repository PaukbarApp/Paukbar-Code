# Paukbar – Projektstatus

Stand: 2026-12-02 (Börse Phase 1: Mitschriften, PDFs, Klassen, Stern, Papierkorb, Moderation) · Tests: 265 Unit, 84 e2e, alle grün.

## Fertig
**Mathe-Probeklausur** (Klausur-Training → „Ganze Probeklausur“, `src/logic/probeklausur.js`): wie Vorlage Probeklausur Nr. 2 (FOW 12, 90 min, 54 P.), jedes Mal neue Zahlen, Lösung aufdecken, eigene Punkte, Note (IHK, exakter Anteil). **Lernzettel als 4 Bilder** (`renderSheetPages`, `SheetBundleView`): in der Börse pro Thema des gewählten Fachs; jeder Lernzettel ist nur noch das Bündel. **Abwechslung:** Fragen + Antworten jedes Mal gemischt, „Mehr üben“ (8 gemischte Fragen, `src/logic/practice.js`: automatisch aus `mustKnow` – Begriff↔Erklärung, Mehrfachauswahl mit Ablenkern aus anderen Fächern, Überschriften und lange Erklärungen ausgeschlossen), Zufallsprüfung ⅓ automatische Fragen (Leicht ohne Mehrfachauswahl), Karteikarten nur Begriffe, ~35 % rückwärts. **Lernen:** Fach → Themen → Lernphasen (Lernzettel, Karteikarten, Quiz; bestanden ab 2/3 richtig) · Fehler-Training · Karteikarten (Leitner 0/1/2/4/7/14 Tage) · Lernzettel nur als 4 Bilder zum Wischen (Notizbuch-Look, teilen/speichern) · Formeln pro Thema · Probeklausur (Fach/Klausur, Themen und Länge 10/15/20 wählbar, Note nach IHK-Schlüssel) · Zufallsprüfung (5/10/20, Leicht/Mittel/Schwer) · Klausur-Notfallmodus (≤ 2 Tage vor Klausur, 5 Schritte) · Mathe-Klausurtraining (3 Aufgabentypen, Generator) · Tagesziel und Lernplan · Lerntimer (läuft im Hintergrund) · App-Tour.
**Planer:** Hausaufgaben, Klausuren (mit Themen), Termine, eigene Fächer, Woche/Monat.
**Profil (Unterreiter):** **Dashboard** (Kennzahlen, Pauk-Pass, Countdown, Noten-Schnitt + Notenrechner mit Verlauf, Diese Woche, Lernkalender, Fortschritt, Abzeichen) · **Profil** (Aussehen, bearbeiten, Tour, Konto, Als App, Sichern) · **Support** (Unterstützen-Text, Link erst mit `SUPPORT_URL`; Nachricht schreiben → Mail/kopieren) · **Admin** (nur Admin: Kacheln, beliebteste Fächer, Freigaben, Newsletter). **Blitzi-Avatare** (13), **Ränder** (10), **Titel** (11) über den **Pauk-Pass** (Stufen 1–30 aus XP, `src/logic/pass.js`) oder Abzeichen; Klasse sieht Avatar/Rand/Titel.
**Börse (Phase 1, eine zentrale Börse für alle Angemeldeten):** Kategorien Lernzettel/Mitschrift · PDF (bis 10 MB, 40 Seiten; Seiten + Vorschau im Gerät per pdf.js, Prüfung in der Edge Function `materials` mit pdf-lib) oder bis zu 6 Fotos · 0–3 Klassen pro Eintrag (nur Einordnung/Filter, **kein** Zugriffsrecht; `zettel.cohorts`) · Filter Klasse/Kategorie/Fach, Sortierung Neu/Hilfreich, „Mehr laden“ · Stern „hilfreich“ + Lesezeichen (getrennt, `zettel_votes`/`zettel_saves`), Gespeichertes unter Zettel → Gespeichert · Melden mit Grund (3 → erneut prüfen) · „Meine“: Status mit Ablehnungsgrund, bearbeiten, Papierkorb + wiederherstellen (alte öffentliche Einträge: sofort endgültig) · Admin: Reiter Ausstehend/Erneut prüfen/Abgelehnt/Papierkorb, Gründe Pflicht, Klassen korrigieren, Moderation aus/erste N/alle (Standard erste 2), Speicher, Papierkorb leeren, Aufräumen, Audit-Log, Punkt am Profil-Reiter · alte Einträge bleiben im öffentlichen Bucket `zettel`, sichtbar wie vorher; neue Dateien privat (Bucket `materials`, 60-s-Links). Plan: `IMPLEMENTATION_PLAN.md` (Phasen 2–5 offen).
**Website/Server:** Anmeldung mit E-Mail-Code, Cloud-Sync mit Konfliktfrage, Offline-Start aus Handy-Kopie, Datenschutz-Hinweis, Konto (Newsletter-Haken, Abmelden, Konto löschen), Admin-Bereich (Summen, Börsen-Moderation, Sperren, Newsletter-Liste), Update-Hinweis, WhatsApp-Vorschaubild, installierbar (Home-Bildschirm).
**Klasse (Reiter in der Mitte, Unterreiter Duelle · Rangliste · Stundenplan · Kalender):** **Stundenplan** der ganzen Klasse (alle dürfen ändern, „normal“ oder A/B-Wochen, Wochenende zeigt kommende Woche, A/B tauschen, alter Bildschirm überschreibt nichts: `save_timetable(…, base)`), **Kalender** (Monat + nächste geteilte Termine). gründen / mit Code beitreten (`FOW12-XXXXX`, Ratenbegrenzung), Wochen-Rangliste (Name + XP), geteilte Termine (Planer-Haken, „In meinen Planer“, „Aktualisieren“, automatischer Abgleich beim Öffnen). **Live-Quiz-Duelle** (nur in der Klasse): Thema/Fach/nächste Arbeit, 5/10/15 Fragen, Leicht/Mittel/Schwer, 20 s pro Frage, Punkte vom Server, „Online jetzt“ + Einladung (Banner), Duell-Link `#duel=<id>`, offene Duelle, letzte Ergebnisse, Siege in der Rangliste, Zurück-Geste fragt „Aufgeben?“. Ablauf: `src/logic/duelGame.js` (Host steuert, DB ist die Wahrheit). Claude-Version: alte Code-Klasse, keine Duelle.
**Marke:** Design-System-Artifact, Folien „Paukbar vorstellen“ (8 Folien, https://claude.ai/artifact/CiRsZDyF8tv6DKwYR2NMnq).

## Inhalte (Track Wirtschaft)
| Fach | Themen | Bemerkung |
|---|---|---|
| Mathe | 11 | fehlt: Integral, Konsumenten-/Produzentenrente, Exponential, Stochastik |
| Wirtschaftspolitik (LG 4) | 14 | inkl. 4 Markt-Themen aus den Notizen des Betreibers (`markt.js`) |
| Marketing (LG 2) | 9 | |
| Biologie | 7 | |
| Deutsch | 6 | |
| Informationsverarbeitung (LG 5) | 3 | geplant: VBA-Schleifen, Datenbankentwurf, Abfragen & SQL |
| Politik | 3 | geplant: Grundgesetz, Gesetzgebung, EU |
| Religion | 3 | |
| Englisch | 0 | geplant: 6 Themen (siehe SESSION_NOTES) |
| Projekte (LG 1) | 0 | |
Summe: 56 Themen, 336 Quizfragen, 776 Karteikarten. Andere Tracks (Technik, Soziales, Allgemein): Fächer angelegt, ohne Inhalte. Aktuelle Zahlen: Befehl in `SESSION_NOTES.md`.

## Unfertig / geplant
- **Großes Update, Phasen 2–5** (`IMPLEMENTATION_PLAN.md`): In-App-Benachrichtigungen + Erinnerungen, Admin-Ereignisse/Benutzerliste, Push, Erweiterungen.
- **Betreiber-Wünsche (offen):** 1. Erinnerungen per Push (Hausaufgaben, Klausuren, „wieder lernen“; iPhone nur als Home-App; braucht Edge Function + Zeitplan) · GuS-Inhalte (Betreiber fügt bald hinzu).
- **Inhalte:** siehe Tabelle; Brief: `docs/content-brief.md`.
- Roadmap Phase 3 (Betreiber): automatische Tagesempfehlungen, personalisierte Klausurvorbereitung.
- Unterstützen-Link (`SUPPORT_URL`) fehlt; Impressum-Frage offen (Betreiber).

## Bekannte Probleme / technische Schulden
- Gratis-Supabase pausiert nach 7 Tagen ohne Nutzung (App läuft offline weiter, Login evtl. neu).
- Codes-Mails über Gmail (Zustellbarkeit eingeschränkt, ~500/Tag).
- Punkte/XP werden im Client berechnet (Schummeln möglich, bewusst akzeptiert).
- Server-Review, aufgeschoben: „JWT expired“ wird als `bad_code` gemeldet · gleichzeitige 3. Meldung kann Auto-Verstecken verpassen · gesperrte Nutzer können noch melden · `user_state` ohne Größenlimit · Trigger in `schema.sql` ohne festen `search_path` (Advisor-Warnung) · Admin-Nutzerzahl zählt unbestätigte Anmeldungen.
- Klasse-Review, aufgeschoben: zwei Letzte verlassen gleichzeitig / letztes Mitglied löscht Konto → leere Klasse bleibt · keine Höchstzahl geteilter Termine · eigene Fächernamen > 60 Zeichen lassen Teilen scheitern.
- Duell-Review, aufgeschoben: Gast schließt App im Wartezimmer → Platz bis 15 min belegt (Host kann neu erstellen) · Update-Hinweis nennt evtl. die falsche Seite · fehlgeschlagener Start ohne Meldung · Gast merkt nicht, wenn Host ohne Abschied weg ist · Härtung: Realtime „Allow public access“ aus.
- Klasse-2-Review, aufgeschoben: offline beim Unterreiter-Wechsel → ganze Seite „Keine Verbindung“ · `noSideScroll`-Helfer misst evtl. zu großzügig · alte Antworten beim schnellen Wechseln können neuere überschreiben · Kleinkram (`--rows`, Import-Reihenfolge).
- `thumb.png` im Projektwurzelordner wird nirgends verwendet (Altlast).

## Nächste Schritte (priorisiert)
1. Betreiber-Aufgaben abschließen (siehe SESSION_NOTES: `klasse.sql` mit Duellen, Admin-SQL, neue `index.html`).
2. Erinnerungen per Push (Design nötig).
3. Inhalte nach Klausurterminen: LG 5 (+3) und Politik (+3), dann Mathe II, Englisch, LG 1, Deutsch/Religion.
4. Aufgeschobene Review-Punkte, vor allem Sicherheit (`search_path`, gesperrt melden).
