# Profil-Umbau, Blitzi-Avatare & Pauk-Pass – Design

Stand: 2026-12-01 · Wünsche des Betreibers im Chat; Rest als „Claude“ markiert.

## Warum
Profil ist unübersichtlich (≈12 Karten untereinander). Betreiber will Unterreiter, ein schöneres Admin-Panel, Support mit Nachricht, und statt Profilfoto „coole Blitzmojis-Avatare, die zur App passen“, Avatar-Ränder durch Abzeichen/XP, „wie ein Battlepass, nur mit XP und Belohnungen“.

## Ziele
1. Profil-Reiter mit Unterreitern (Segment oben): **Dashboard** · **Profil** · **Support** · **Admin** (nur Admin).
   - Dashboard: Kopf (Avatar, Name, Titel, Stufe), Kennzahlen (Serie, XP, Stationen), Pauk-Pass-Karte, Countdown, Diese Woche, Lernkalender, Noten (Schnitt + Notenrechner), Fortschritt pro Fach, Abzeichen.
   - Profil: Avatar/Rand/Titel wählen, Profil bearbeiten, Konto, Als App, Speichern/Wiederherstellen, App-Tour, Zurücksetzen, Datenschutz.
   - Support: „Paukbar unterstützen“ + „Nachricht schreiben“ direkt darunter (Fehler/Idee/Sonstiges).
   - Admin: große Zahl-Kacheln (inkl. Wartend/Gemeldet), Balken „Beliebteste Fächer“, Freigaben, Newsletter.
2. **Blitzi-Avatare** (kein Foto): Blitzi-Varianten (Farbe + Accessoire). 3 sofort frei, Rest über Stufen.
3. **Ränder** um den Avatar: über Stufen und über Abzeichen.
4. **Pauk-Pass**: dauerhafte Stufen 1–30 aus gesamten XP; jede Belohnung hat eine Stufe oder ein Abzeichen. Belohnungen: Avatare, Ränder, Titel (Claude: Betreiber fragte nicht weiter nach).
5. Klasse sieht Avatar, Rand und Titel (Rangliste, Online jetzt, Duell) – sicher, weil keine Fotos (Claude, Betreiber widersprach nicht).

## Nicht-Ziele / Anti-Ziele
- Keine Fotos, keine Käufe, kein Pass-Neustart. Nichts davon macht Lernen schwerer.
- Klasse sieht weiterhin keine Noten/Fehler.

## Entscheidungen (Claude)
- Stufen: Kosten von Stufe k nach k+1 = min(100 + 50·(k−1), 500) XP (Stufe 2 bei 100, 10 bei 2700, 30 bei 12 700).
- Speicherort: `state.profile.look = { avatar, frame, title }` (synct mit dem Stand). Gesperrtes wird beim Anzeigen auf Standard zurückgesetzt.
- Server: `class_overview()` gibt `look` mit (nur Kennungen `^[a-z0-9-]{1,20}$`); Präsenz-Meta enthält `look`. Betreiber führt `klasse.sql` erneut aus.
- Avatare als SVG im Code (kein Bild-Download), Ränder als CSS.
- Unterreiter-Wahl merkt sich nichts (startet bei Dashboard).

## Ansätze
| Ansatz | Pro | Contra |
|---|---|---|
| SVG-Avatare + CSS-Ränder im Code (gewählt) | klein, scharf, Hell/Dunkel | Zeichnen per Hand |
| PNG-Avatare | detailreicher | Bundle wächst stark |
| Fotos | persönlich | Datenschutz, Gesichter (Betreiber lehnte ab) |
