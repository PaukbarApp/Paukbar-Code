# Klasse über den Server & Live-Quiz-Duelle – Design

Stand: 2026-12-01 · Entscheidungen des Betreibers (Schüler, FOW12) im Gespräch; Rest als Vorschlag markiert.

## Warum
- Die Klassen-Funktion steckt im Profil und läuft über Text-Codes, die man hin- und herkopieren muss – Mitschüler finden und verstehen sie nicht.
- Der Betreiber will **Quiz-Duelle gegen Mitschüler, live** – Spaß + Lernen, besonders vor Klausuren.
- Seit heute gibt es einen Server (Supabase, Anmeldung, Börse). Die Klasse soll ihn nutzen.

## Ziele (vom Betreiber)
1. **5. Reiter „Klasse" in der Mitte** der unteren Leiste (Lernen · Planer · **Klasse** · Zettel · Profil), alles Klassenbezogene geordnet an einem Ort.
2. **Klasse über den Server:** einmal mit kurzem Code beitreten (z. B. `FOW12-7KQ`), danach läuft alles automatisch – keine Codes mehr kopieren.
3. **Live-Duell (Wahl b):** zwei Personen gleichzeitig, dieselbe Frage zur selben Zeit.
4. **Einstellbar:** Länge **5 / 10 / 15 Fragen**; **Schwierigkeit Leicht / Mittel / Schwer**; Inhalt: **ein Thema**, **ein Fach** oder **„Für die nächste Arbeit"** (Themen der nächsten Klausur).
5. **Herausfordern auf beide Arten:** Duell-**Link** (z. B. per WhatsApp) **und** in der App Mitschüler antippen, die **gerade online** sind.

## Vorschläge (Claude, vom Betreiber bestätigt „passt")
- 20 Sekunden pro Frage; Punkte: richtig = 100 + bis zu 50 Tempo-Bonus (linear: volle 50 bei 0 s, 0 bei 20 s); falsch/keine Antwort = 0.
- Nach jeder Frage kurz auflösen (wer lag richtig, richtige Antwort), am Ende Sieger, Punkte, alle Fragen mit Erklärung.
- Wochen-Rangliste der Klasse: **XP der Woche** und **Duell-Siege der Woche**.
- Klasse-Reiter enthält: Kopf (Klassenname, Code, Einladungslink, Mitgliederzahl), **Online jetzt** (mit „Duell"-Knopf), **Duelle** (neues Duell, offene Einladungen, letzte Ergebnisse), **Rangliste der Woche**, **Termine der Klasse** (geteilte Klausuren/Hausaufgaben/Termine), Link zur **Materialbörse**.
- Die alte Code-Klasse fällt auf der Website weg; Klassenname aus `state.klasse.name` wird beim Gründen vorgeschlagen.

## Nicht-Ziele (jetzt)
- Chat, Push-Benachrichtigungen, mehrere Klassen pro Person, asynchrone (zeitversetzte) Duelle, Duelle zu dritt, Anti-Cheat über das Übliche hinaus.
- Claude-Version (Artifact): bekommt den Reiter mit der bisherigen Code-Klasse (kein Server dort), ohne Duelle.

## Anti-Ziele
- Noten, Fehler oder Lernstände einzelner Personen werden in der Klasse sichtbar. Sichtbar sind NUR: Anzeigename, XP der Woche, Duell-Ergebnisse, geteilte Termine.
- Ein Duell bleibt hängen (Gegner weg) und blockiert die App – es muss immer ein „Aufgeben/Beenden" und Timeouts geben.
- Jemand Fremdes sieht Klassen-Mitglieder oder -Termine ohne Code.

## Rahmen
- Website: Preact + htm, esbuild; Supabase Free (Postgres, Auth, Realtime: 200 gleichzeitige Verbindungen, 2 Mio. Nachrichten/Monat); Tests: node --test + Playwright, Fake-Server.
- Fragen und Antworten liegen im App-Code (Inhalte sind öffentlich) – der Client prüft „richtig/falsch"; Punkte rechnet der Server aus Richtig + Zeit.
- Der Betreiber führt neues SQL im Supabase-Editor aus (wie bei der Anmeldung).

## Ansätze
| Ansatz | Pro | Contra |
|---|---|---|
| **Supabase Realtime** (Broadcast + Presence) + Tabellen (gewählt) | gleicher Server, gratis, < 1 s Verzögerung, Presence liefert „online jetzt" | Lösungen stehen im Client → Schummeln möglich (für Klassenspiel akzeptiert) |
| Abfragen im Sekundentakt (Polling) | einfacher | ruckelig, belastet das Gratis-Limit |
| Eigener Live-Server (Cloudflare Durable Objects o. ä.) | sehr schnell, Server-autoritativ | zweiter Dienst, zweites Konto, mehr Fehlerquellen |
Gewählt: Supabase Realtime (Betreiber hat das Wie übergeben).

## Bauweise
**Datenbank (neu, `supabase/klasse.sql`):**
- `classes(id, code unique, name, created_by, created_at)` – Code: Kurzname + 3 Zeichen aus `A–Z2–9` ohne Verwechsler (z. B. `FOW12-7KQ`).
- `class_members(class_id, user_id, display_name, joined_at)` – **eine Klasse pro Person** (unique user_id).
- `class_entries(id, class_id, author, kind exam|homework|event, subject_id, title, date, time, topic_ids, created_at)` – geteilte Termine; lesen: Mitglieder; anlegen/löschen: Autor.
- `duels(id, class_id, host, guest null, status lobby|running|done|cancelled, settings jsonb, questions jsonb [{topicId, qi}], created_at, started_at, ended_at)`.
- `duel_answers(duel_id, user_id, idx, correct, ms, points, primary key(duel_id,user_id,idx))` – `points` rechnet die RPC `submit_answer` (ms auf 0–20000 begrenzt).
- RPCs: `create_class(name)`, `join_class(code)`, `leave_class()`, `class_overview()` (Mitglieder + Rangliste: XP der laufenden Woche aus `user_state.state.log` + Siege), `create_duel(settings, questions, guest?)`, `join_duel(id)`, `start_duel(id)`, `submit_answer(id, idx, correct, ms)`, `finish_duel(id)`, `cancel_duel(id)`.
- RLS: alles nur für Mitglieder/Beteiligte; Duell per Link: wer angemeldet ist und den Link hat, darf als Gast beitreten, solange `guest` leer ist und Status `lobby`.

**Live-Ablauf:** Kanal `duel:<id>` (Broadcast). Der **Host steuert**: `start` → pro Frage `q {idx, endsIn: 20000}` → beide antworten (RPC) → nach beiden Antworten oder 20 s `reveal {idx}` → nächste Frage; am Ende `finish_duel`. Verbindungsabbruch: 30 s ohne Lebenszeichen → Gegner gewinnt/Duell beendet. Kanal `class:<id>` (Presence) für „online jetzt" und Einladungen (`invite {duelId, from}` an eine Person).

**Fragen:** Host erstellt die Liste beim Anlegen (vorhandene Logik `pickRandomQuestions` mit Stufe, Quelle Thema/Fach/nächste Klausur), gespeichert in `duels.questions` → beide spielen dieselben Fragen in derselben Reihenfolge.

**Client:** Server-Schnittstelle erweitert (Klasse, Termine, Duelle, `channel(name)` mit `on/send/track/leave`); Fake-Server mit Kanälen im Speicher und einem **Test-Gegner (Bot)**, damit Duelle ohne zweites Gerät getestet werden. UI: `KlasseTab` (Reiter), `DuelSetup`, `DuelLobby`, `DuelPlay`, `DuelResult`; Link `#duel=<id>` öffnet das Duell nach dem Start.

## Dem Bauenden überlassen
Feinlayout, Animationen, Texte, Code-Alphabet-Details, Umgang mit Reihenfolge-Fragen im Duell (ziehen statt tippen ok).

## Offen beim Betreiber
- `supabase/klasse.sql` im SQL-Editor ausführen; Realtime ist bei Supabase standardmäßig an.

## Entscheidungen nach der Prüfung (Claudes Calls, technische Details)
1. **Wochen-XP:** `class_overview()` ist `security definer`, nur für Mitglieder der eigenen Klasse, und gibt je Person NUR `display_name`, `week_xp` (Summe von `state.log[datum].xp` von Montag bis heute, Zeitzone Europe/Berlin) und `week_wins` zurück. Grundlage ist der zuletzt synchronisierte Stand (nie synchronisiert = 0).
2. **Autorität & hängende Duelle:** `submit_answer` begrenzt `ms` auf 0–20000 und nimmt pro Frage und Person nur die erste Antwort; der Server speichert zusätzlich die Ankunftszeit. Schummeln über die Client-Zeit ist für ein Klassenspiel akzeptiert (siehe Rahmen). `finish_duel` darf jede beteiligte Person aufrufen; Sieger = mehr Punkte, Gleichstand = Unentschieden. Fällt der Gegner 30 s lang aus der Presence des Duell-Kanals, beendet die verbleibende Person das Duell (fehlende Antworten = 0). Der Server räumt auf: Duelle, die länger als 15 min in `lobby` oder `running` sind, gelten beim nächsten Lesen als `cancelled`. Beim App-Start gibt es kein „wieder einsteigen" – offene Duelle erscheinen nur als beendet/abgebrochen.
3. **Ablauf je Frage:** `reveal` kommt, sobald beide geantwortet haben oder 20 s um sind (Host-Uhr). Quelle der Wahrheit sind die Antworten in der Datenbank: `submit_answer` gibt den aktuellen Stand der Frage zurück, und `duel_state(id)` liefert alles neu, falls eine Nachricht verloren ging oder die Verbindung kurz weg war.
4. **Link-Regeln (Betreiber: „erstmal nur in einer Klasse"):** Duelle gibt es NUR innerhalb einer Klasse. Jedes Duell gehört zu einer Klasse (`class_id` Pflicht). Der Link funktioniert nur für angemeldete Mitglieder derselben Klasse, solange `guest` frei und Status `lobby` ist. Wer nicht Mitglied ist, sieht „Dieses Duell ist nur für die Klasse – tritt erst mit dem Klassen-Code bei". Nicht angemeldet → erst Anmeldung, danach öffnet sich das Duell. Später ggf. für andere öffnen.
5. **Fragen & Version:** `duels.settings` speichert die Build-Kennung der App; weicht sie beim Gast ab, kommt der Hinweis „Bitte erst aktualisieren". Schwierigkeit nutzt die vorhandenen Stufen von `pickRandomQuestions` (leicht/mittel/schwer). „Für die nächste Arbeit" nutzt den Planer des Hosts (eigene + Klassen-Termine); gibt es keine Klausur mit Themen, ist die Option ausgegraut.
6. **Alte Code-Klasse:** Auf der Website entfällt der Code-Tausch. `state.klasse.name` wird beim Gründen vorgeschlagen; alte `scores` werden nicht übernommen. Der Haken „Mit der Klasse teilen" im Planer schreibt in einer Server-Klasse nach `class_entries` (eigene Fächer `c-…` mit Name und Farbe). Bereits aus Codes übernommene Einträge (`fromClass`) bleiben als eigene Einträge.
7. **Anzeigename:** `profile.name`; ändert sich der Name im Profil, wird `class_members.display_name` mit aktualisiert. Doppelte Namen sind erlaubt.
8. **Private Kanäle:** `class:<id>` und `duel:<id>` sind private Realtime-Kanäle mit Policies auf `realtime.messages` (nur Mitglieder bzw. Host/Gast) – Fremde können nicht mithören. Das kommt mit in `supabase/klasse.sql`.

## Umfang jetzt: Phase A (Betreiber: „erstmal nur das Klassen-System mit neuem Reiter, die Quizze erstmal weg")
- Gebaut wird jetzt: Klasse über den Server (gründen, mit Code beitreten, verlassen), **5. Reiter „Klasse"**, Mitglieder mit **XP der Woche** (Rangliste), **geteilte Termine** über den Server (Planer-Haken „Mit der Klasse teilen", im Klasse-Reiter „In meinen Planer"), Link zur Materialbörse, Hinweis „Quiz-Duelle kommen bald".
- **Später (Phase B):** Live-Duelle, „Online jetzt" (Presence), Realtime-Kanäle, Duell-Siege in der Rangliste. Phase A braucht kein Realtime.
- Anzeigename = `user_state.state.profile.name` (zur Laufzeit gelesen, kein eigenes Feld nötig).
- Claude-Version: Der Reiter zeigt die bisherige Code-Klasse. Profil verliert den Eintrag „Meine Klasse" (jetzt Reiter).
