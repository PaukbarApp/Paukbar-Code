# Paukbar

Paukbar ist eine kostenlose Lern-App fürs Fachabi, gebaut von einem Schüler der FOW12 an der BBS Friesoythe für seine Klasse und alle, die mitlernen wollen. Lila und Neongelb, ein Blitz mit Gesicht und Lernzettel, die aussehen wie aus einem guten Notizbuch: Die Marke soll sich anfühlen wie eine hilfsbereite Mitschülerin, nicht wie eine Behörde.

## Kern

- **Versprechen:** Prüfungsstoff kurz, klar und kostenlos, mit Lernzetteln, Quiz, Karteikarten, Probeklausuren und Planer an einem Ort.
- **Für wen:** Schüler der Klassen 9–13, vor allem Fachabi Wirtschaft in Niedersachsen.
- **Haltung:** ehrlich (keine falschen Versprechen, keine Werbung), motivierend (kleine Erfolge zählen), privat (Noten und Fortschritt gehören dir).

## Stimme und Ton

Paukbar duzt, redet kurz und konkret und klingt wie jemand aus der Klasse, der den Stoff schon kann.

| Wir sind | Wir sind nicht |
| --- | --- |
| locker, aber genau | albern oder voller Jugendsprache |
| ermutigend („Stark! Thema geschafft.") | übertrieben („MEGA!!! 🔥🔥") |
| ehrlich („Nur zur Orientierung") | angeberisch oder absolut („Garantiert eine 1") |
| kurz: ein Gedanke pro Satz | Fachchinesisch ohne Erklärung |

Regeln:
- Du-Ansprache, kurze Sätze, aktive Verben auf Knöpfen („Quiz starten", „Zettel teilen").
- Fachbegriffe immer mit kurzer Erklärung; Merksätze fett.
- Fehler und Lücken freundlich benennen: „Noch keine Lücken erkannt" statt „Keine Daten".
- Keine Emojis in Überschriften; höchstens eins in Hinweisen (🚨 nur im Notfall-Banner).
- Zahlen mit Komma (2,5), Daten als „Di, 1. Dez.".

### Botschaften

- **Claim:** Lern-App fürs Fachabi – kostenlos.
- **Kurz:** Lernzettel, Quizze, Karteikarten, Probeklausuren und Planer an einem Ort.
- **Für die Klasse:** Teile deine Lernzettel in der Materialbörse und lern mit dem, was die anderen hochladen.
- **Unterstützung:** Paukbar ist gratis. Wer mag, kann mit 1–2 € helfen – freiwillig.

## Visuelle Grundlagen

**Farben.** `primary` (Lila) ist die Markenfarbe für alles, was man drücken kann. `marker` (Neongelb) ist der Textmarker: sparsam für das Eine, das gerade wichtig ist („Als Nächstes", aktiver Tab, Hervorhebung im Lernzettel), immer mit `marker-ink` als Text. `ink` und `bg` tragen das Lesen. `ok` und `bad` sind nur für Richtig/Falsch und den Notfall, nie Deko. Dunkles Theme: dieselben Namen, eigene Werte (siehe Tokens).

**Schrift.** Überschriften in **Unbounded** 700 (`hero`, `title`, `section`), eng gesetzt (−0,02 em). Alles andere in **Figtree** (`body` 16 px, Knöpfe und Labels fett). Beide von Google Fonts. Nie Unbounded für Fließtext.

**Formen.** Weich und rund: Karten `radius-md`, Felder `radius-sm`, Knöpfe und Chips `radius-pill`. Flache Flächen statt Verläufe; Schatten nur der zarte Karten-Schatten der App.

**Papier.** Lernzettel, Karteikarten und Formelsammlung liegen auf `paper` mit Karo-Raster im Abstand `space-6`, mit Klebestreifen in `marker` und Handschrift-Überschriften. Das ist der zweite Wiedererkennungsfaktor nach Blitzi.

**Raster.** Seitenrand `space-4`, Kartenabstand `space-3`, Abschnitte `space-6`. Alles muss auf 360 px Breite funktionieren.

## Logo und Maskottchen

- **Logo:** der Blitz (`Logos/paukbar-blitz.svg`) – Lila mit gelbem Versatz – plus das Wort „Paukbar" in Unbounded 700 in `ink`. Mindestens 24 px hoch, Schutzraum ringsum eine halbe Blitzbreite. Nicht drehen, nicht umfärben, keine Schatten, nicht auf `marker` setzen.
- **Blitzi** ist der Blitz mit Gesicht (`Maskottchen/`). Drei Stimmungen:
  - `happy` bei Erfolgen,
  - `neutral` bei Hinweisen,
  - `encourage` bei Fehlern und vor Klausuren.

  Blitzi spricht nie selbst in Sprechblasen und steht nie neben Fehlermeldungen des Servers. Pro Bildschirm höchstens ein Blitzi.
- **Vorschaubild** für Links (WhatsApp, Instagram): `Banner/paukbar-vorschau-1200x630.png` im Lernzettel-Look.

## Was die Marke nicht macht

Keine lila-blauen Verläufe, keine Emoji-Kacheln, keine Stockfotos, keine Lehrkraft-Arbeitsblätter als Bildmaterial, keine Fotos von Personen.
