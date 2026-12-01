# Klasse-Reiter 2 (Unterreiter, Stundenplan, Kalender) & Börse nach Klasse – Design

Stand: 2026-12-01 · Betreiber-Wünsche im Chat; Rest „Claude“.

## Warum
Klasse-Reiter ist zu lang (wie vorher das Profil). Betreiber will Unterreiter **Duelle · Rangliste · Stundenplan · Kalender**, keinen Börsen-Link mehr dort. Die Börse soll nach **Klasse** filtern, nicht nur nach Fach – bald kommen GuS-Schüler (und eine Freundin aus dem BG) dazu.

## Entscheidungen (Betreiber)
- Stundenplan gilt für die ganze Klasse; **alle Mitglieder dürfen ändern** (unten steht, wer zuletzt geändert hat).
- Vor dem ersten Eintragen wählt man **„Normal“ oder „A/B-Wochen“**; bei A/B zeigt die App automatisch die richtige Woche.
- Börse: „Klasse“ = **Bildungsgang + Jahrgang** (z. B. „Fachabi Wirtschaft 12“), automatisch aus dem Profil; alle sehen alles, Filter zeigt zuerst die eigene.

## Entscheidungen (Claude)
- Kopf: Klassenname, Mitgliederzahl, Code + „Einladen“. Unterreiter-Start: Duelle. „Klasse verlassen“ unten in Rangliste.
- Kalender: Monatsansicht mit Punkten an Tagen mit geteilten Terminen + Liste (wie bisher: „In meinen Planer“/„Aktualisieren“).
- Stundenplan-Daten: eine Zeile pro Klasse `class_timetable(class_id, mode normal|ab, anchor = Montag einer A-Woche, periods [{from,to}] ≤ 12, cells {A:{'tag-stunde':{s,r,c}}, B:{…}}, updated_by, updated_at)`; Zelle: Fach ≤ 30 Zeichen, Raum ≤ 12, Farbe `#hex`. Letzter Stand gewinnt. RPCs `get_timetable()`, `save_timetable(...)` nur für Mitglieder; Name des letzten Bearbeiters (kein User-ID).
- Standard-Zeiten (8 Stunden): 07:45, 08:30, 09:35, 10:20, 11:25, 12:10, 13:15, 14:00 (je 45 min), änderbar; Stunden +/−.
- Ansicht Mo–Fr als Raster (360 px: kurze Fachnamen), heute hervorgehoben; „Bearbeiten“-Schalter; Zelle antippen → Fach (aus Fächern + eigener Text), Raum.
- Börse: Spalte `zettel.cohort` (`^(fachabi|abi)-[a-z]+-1[0-3]$`, alte Zettel ohne = überall sichtbar). Filter „Klasse“ (Auswahl, Standard = eigene) + Fach-Chips passend zur Klasse (`TRACK_SUBJECTS`). Beim Hochladen ist die eigene Klasse vorausgewählt, änderbar. Track-Name „Soziales“ → „Gesundheit & Soziales“.
- Betreiber führt `schema.sql` und `klasse.sql` erneut aus.

## Nicht-Ziele
Stundenplan pro Person, Vertretungsplan, Ferien/Feiertage, Push (kommt später).
