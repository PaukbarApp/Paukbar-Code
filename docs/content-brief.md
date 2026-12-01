# Paukbar – Auftrag für neue Lernthemen (Fachabi Wirtschaft, Niedersachsen, Klasse 12)

Du schreibst neue Lernthemen für die Lern-App Paukbar (FOS/Fachabi Wirtschaft, BBS in Niedersachsen, Klasse 12).
Die Inhalte sollen über das Material der Klasse hinausgehen: solides Schulbuch-/Fachabi-Wissen, typische
Prüfungsaufgaben, eigene Formulierungen. Nichts aus anderen Apps oder Büchern wörtlich abschreiben.

## Pflicht-Regeln
- Lies zuerst die vorhandene Datei deines Fachs (Stil, Länge, Tonfall) und `tools/validate-content.mjs`.
- Bearbeite NUR die Datei(en), die dein Auftrag nennt. Keine anderen Dateien ändern, kein `npm run build`, kein e2e.
- Öffne KEINE Schülerdateien oder Unterrichts-Ordner (Datenschutz). Keine echten Namen von Schülern/Lehrern.
- Deutsch, Du-Ansprache, kurze klare Sätze, Niveau Klasse 12 Fachabi. Fakten müssen stimmen und aktuell sein.
  Keine erfundenen "echten" Statistiken – Beispielzahlen klar als Beispiel (z. B. "Unternehmen A").
- Mathe-Schreibweise wie in mathe.js: Unicode (x², x³, xⁿ, √, ·, −, ÷, ≠, ≤, ≥, ₁ ₂ ₃, f′, f″), Dezimalkomma.
  VERBOTEN (Validator): `$`, `^`, Backslash, `\frac`, LaTeX.
- Fett mit **so**. Keine HTML-Tags.
- JEDE Rechnung (Beispiel, Quiz-Antworten, Erklärungen) mit `node -e` nachrechnen, bevor du fertig bist.

## Schema eines Themas (Objekt im exportierten Array `TOPICS`)
```js
{
  id: 'ma-kubisch',            // Präfix wie im Fach, nur a-z 0-9 -
  title: 'Kubische Funktionen', // kurz
  short: 'Ein Satz, worum es geht und wofür man es braucht.',
  // optional: formeln: ['**Name:** Formel', ...]  – NUR die Formeln, die DIESES Thema braucht
  //   (Wiederholungen aus anderen Themen sind erwünscht, z. B. pq-Formel). Nur bei Themen mit Formeln/Rechenwegen.
  sheet: {
    overview: { text: '2–4 Sätze Überblick', merksatz: 'Ein einprägsamer Merksatz' },
    mustKnow: ['**Begriff:** Erklärung …', ...],   // 6–9 Punkte, jeder beginnt mit **Fettem Stichwort**
    example: { task: 'Typische Prüfungsaufgabe', steps: ['Schritt 1 …', ...], result: 'Ergebnissatz' },
    traps: ['**Typischer Fehler:** warum + wie richtig', ...],  // 4–5
    checklist: ['Ich kann …', ...],                // 4–6
  },
  quiz: [ // GENAU 6 Fragen, mindestens je 1 mc, 1 tf, 1 order
    { type: 'mc', q: '…', options: ['A', 'B', 'C', 'D'], answer: 2, explain: 'Warum C richtig ist (und typische Falle)' },
    { type: 'tf', q: 'Aussage …', answer: false, explain: '…' },
    { type: 'order', q: 'Bring … in die richtige Reihenfolge.', items: ['erster', 'zweiter', 'dritter'], explain: '…' }, // items in RICHTIGER Reihenfolge, 3–6
  ],
}
```
- mc: 4 verschiedene Optionen, plausible Falschantworten (typische Fehler), richtige Position variieren (0–3).
- Fragen sollen prüfungsnah sein (rechnen, anwenden, unterscheiden) – nicht nur Definitionen abfragen.
- Karteikarten werden automatisch aus mustKnow erzeugt (src/logic/cards.js): daher jeder mustKnow-Punkt = "**Stichwort:** Erklärung",
  Doppelpunkt innerhalb der Fettung, fettes Stichwort unter 60 Zeichen – sonst entsteht keine Karte.

## Prüfen
`node tools/validate-content.mjs src/content/<datei>.js <alle-ids-der-datei-in-reihenfolge>` muss `OK` ausgeben.
Bestehende Themen der Datei NICHT verändern (außer wenn dein Auftrag es sagt), Reihenfolge wie im Auftrag.

## Abschlussbericht (kurz)
Liste der neuen ids + Titel, Validator-Ausgabe, was du nachgerechnet hast, offene Unsicherheiten.
