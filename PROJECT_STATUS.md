# Paukbar – Projektstatus

Stand: 2026-12-01 (Commit `10ffa1a`) · Tests: 156 Unit, 64 e2e, alle grün.

## Fertig
**Lernen:** Fach → Themen → Lernphasen (Lernzettel, Karteikarten, Quiz; bestanden ab 2/3 richtig) · Fehler-Training · Karteikarten (Leitner 0/1/2/4/7/14 Tage) · Lernzettel im Notizbuch-Look + Download als A4-PNG · Formeln pro Thema · Probeklausur (Fach/Klausur, Themen und Länge 10/15/20 wählbar, Note nach IHK-Schlüssel) · Zufallsprüfung (5/10/20, Leicht/Mittel/Schwer) · Klausur-Notfallmodus (≤ 2 Tage vor Klausur, 5 Schritte) · Mathe-Klausurtraining (3 Aufgabentypen, Generator) · Tagesziel und Lernplan · Lerntimer (läuft im Hintergrund) · App-Tour.
**Planer:** Hausaufgaben, Klausuren (mit Themen), Termine, eigene Fächer, Woche/Monat.
**Profil:** Lernkalender (Heatmap), Wochenrückblick, Abzeichen, Notenrechner mit Notenverlauf (schriftlich 60 %/mündlich 40 %), Feedback per Mail, Unterstützen-Karte (ausgeblendet bis `SUPPORT_URL` gesetzt).
**Website/Server:** Anmeldung mit E-Mail-Code, Cloud-Sync mit Konfliktfrage, Offline-Start aus Handy-Kopie, Datenschutz-Hinweis, Konto (Newsletter-Haken, Abmelden, Konto löschen), Materialbörse (bis 6 Fotos auf einmal, Melden, Freigabe der ersten 3 Zettel), Admin-Bereich (Summen, Freigeben/Verstecken/Löschen/Sperren, Newsletter-Liste), Update-Hinweis, WhatsApp-Vorschaubild, installierbar (Home-Bildschirm).
**Klasse (Reiter in der Mitte):** gründen / mit Code beitreten (`FOW12-XXXXX`, Ratenbegrenzung), Wochen-Rangliste (Name + XP), geteilte Termine (Planer-Haken, „In meinen Planer“, „Aktualisieren“, automatischer Abgleich beim Öffnen). Claude-Version: alte Code-Klasse.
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
- **Live-Quiz-Duelle (Phase B):** Design fertig (`docs/superpowers/specs/2026-12-01-paukbar-klasse-duelle-design.md`), nicht gebaut. Betreiber will: live, 5/10/15 Fragen, Leicht/Mittel/Schwer, Thema/Fach/„nächste Arbeit“, Einladung per Link + „online jetzt“, nur innerhalb der Klasse.
- **Inhalte:** siehe Tabelle; Brief: `docs/content-brief.md`.
- Roadmap Phase 3 (Betreiber): automatische Tagesempfehlungen, personalisierte Klausurvorbereitung.
- Unterstützen-Link (`SUPPORT_URL`) fehlt; Impressum-Frage offen (Betreiber).

## Bekannte Probleme / technische Schulden
- Gratis-Supabase pausiert nach 7 Tagen ohne Nutzung (App läuft offline weiter, Login evtl. neu).
- Codes-Mails über Gmail (Zustellbarkeit eingeschränkt, ~500/Tag).
- Punkte/XP werden im Client berechnet (Schummeln möglich, bewusst akzeptiert).
- Server-Review, aufgeschoben: „JWT expired“ wird als `bad_code` gemeldet · gleichzeitige 3. Meldung kann Auto-Verstecken verpassen · gesperrte Nutzer können noch melden · `user_state` ohne Größenlimit · Trigger in `schema.sql` ohne festen `search_path` (Advisor-Warnung) · Börse lädt max. 200 Zettel, kein Blättern · Admin-Nutzerzahl zählt unbestätigte Anmeldungen.
- Klasse-Review, aufgeschoben: zwei Letzte verlassen gleichzeitig / letztes Mitglied löscht Konto → leere Klasse bleibt · keine Höchstzahl geteilter Termine · eigene Fächernamen > 60 Zeichen lassen Teilen scheitern.
- `thumb.png` im Projektwurzelordner wird nirgends verwendet (Altlast).

## Nächste Schritte (priorisiert)
1. Betreiber-Aufgaben abschließen (siehe SESSION_NOTES: `klasse.sql`, Admin-SQL, neue `index.html`).
2. Inhalte nach Klausurterminen: LG 5 (+3) und Politik (+3), dann Mathe II, Englisch, LG 1, Deutsch/Religion.
3. Live-Quiz-Duelle (Phase B) nach dem vorhandenen Design.
4. Aufgeschobene Review-Punkte, vor allem Sicherheit (`search_path`, gesperrt melden).
