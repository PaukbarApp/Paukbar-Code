# Paukbar – Design für den Prototyp

Stand: 30.11.2026

## 1. Worum es geht und warum

Eine Lern-App fürs Handy, im Genre von Knowunity (Schüler teilen Lernzettel, KI-Hilfe), aber mit **komplett eigener Marke** und einem klaren Schwerpunkt: **Prüfungsvorbereitung auf Fachabi und Abi**, mit kurzen, spielerischen Quizzen im Stil eines Lernpfads (Mechanik wie bei Sprachlern-Apps: Stationen, XP, Lernserie).

Daneben dient die App als **Hausaufgabenheft und Kalender** für den Schulalltag (Hausaufgaben, Klausuren, Termine), damit Schüler sie täglich öffnen und nicht nur in der Prüfungsphase.

Ziel jetzt ist ein **klickbarer Prototyp**, der sich auf dem Handy wie eine echte App anfühlt. Der Auftraggeber will damit die Idee zeigen und selbst ausprobieren, z. B. wirklich Polynomdivision damit lernen. Es ist **kein** echter Start im App Store.

## 2. Zielgruppe

**Der Auftraggeber selbst** besucht die **Fachoberschule Wirtschaft, Klasse 12, an der BBS Friesoythe (Niedersachsen)** und macht demnächst das **Fachabi in Wirtschaft** und hat viele Prüfungen in nächster Zeit. Er will die App selbst zum Lernen nutzen. Die Inhalte für **Fachabi Wirtschaft** (Mathe, Deutsch, Englisch, BWL & Rechnungswesen, VWL) werden deshalb an **seinen Unterrichtsmaterialien aus IServ** ausgerichtet: Themen, Niveau, Schreibweisen (z. B. Kontennummern im Rechnungswesen), Aufgabenstil.
- Die Materialien dienen nur als **Vorlage zur Ausrichtung**. Lernzettel und Fragen werden **selbst geschrieben**; nichts wird 1:1 aus Lehrermaterial übernommen (Urheberrecht, vor allem bei kostenpflichtigen Inhalten).
- Die App soll **für alle Fächer funktionieren, zu denen er Unterlagen geschickt hat** (Mathe, Deutsch, Politik, Betriebs- und Volkswirtschaft, Informationsverarbeitung, Religion), nicht nur für Mathe.
- Er will die App **mit Freunden teilen**, die sie ebenfalls nutzen (siehe Abschnitt 12a).
- **Er trägt Termine, Klausuren und Hausaufgaben selbst in die App ein** – nichts wird vorab eingetragen.
- Eine Freundin könnte später Unterlagen fürs **Abitur Wirtschaft** (Berufliches Gymnasium) beisteuern; damit wird später das Abi Wirtschaft ausgerichtet.

- Schüler der Klassen 9–13, Schwerpunkt auf allen, die auf **Fachabi** oder **Abi** lernen.
- Bildungswege: Fachabi und Abi, jeweils mit Fachrichtung **Wirtschaft**, **Technik** oder **Soziales**.
- Zusätzlich das **allgemeine Abi** (Gymnasium, ohne Fachrichtung). *(Meine Entscheidung: Der Auftraggeber hat Wirtschaft/Technik/Soziales „auch“ einbezogen, das allgemeine Abi bleibt also drin.)*

## 3. Ziele

1. Lernen fühlt sich an wie ein Spiel: Lernpfad pro Fach, kurze Quizze, XP, Lernserie, Countdown bis zur Prüfung.
2. Inhalte sind **fachlich korrekt** und decken nur die **prüfungsrelevantesten Themen** ab.
3. Die **KI-Hilfe antwortet wirklich** (Claude, direkt in der App) und erklärt Schritt für Schritt.
4. Das Geschäftsmodell ist sichtbar und durchklickbar: Premium, Paywall, Marktplatz, Kaufen, Verkaufen – alles **simuliert, ohne echtes Geld**.
5. Eigene Marke „Paukbar“ mit eigenem Maskottchen.
6. Ein **Planer** ersetzt das Hausaufgabenheft: Hausaufgaben und Termine eintragen, abhaken, im Kalender sehen – und Klausuren sind mit dem passenden Lernstoff verknüpft.

## 4. Nicht-Ziele (im Prototyp bewusst weggelassen)

- Keine echten Konten, kein eigener Server, keine echte Bezahlung, keine Auszahlung.
- Kein Build für App Store oder Google Play.
- Keine Inhalte je Bundesland: Das Bundesland wird abgefragt und gespeichert, filtert aber nichts.
- Keine Moderation, keine Zustimmung der Eltern, keine Prüfung hochgeladener Zettel.
- Keine Klassen 1–8.
- Keine Ranglisten oder Freunde (es gibt keine anderen echten Nutzer).
- Keine Erinnerungen per Push-Benachrichtigung (eine Seite in der Claude-App kann auf dem Handy keine senden).
- Keine Anbindung an Schulsysteme (z. B. Stundenplan-Apps der Schule), kein Teilen von Hausaufgaben mit der Klasse.

## 5. Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- **Fachliche Fehler** in Quizfragen oder Lernzetteln – Schüler lernen dann Falsches.
- Die App **sieht aus wie Knowunity oder Duolingo** (Name, Farben, Eule, Layout, Schriften übernommen).
- Sie fühlt sich auf dem Handy **wie eine Webseite** an: winzige Tippflächen, Zoomen, seitliches Scrollen, Tastatur verdeckt Eingaben.
- Die KI liefert nur Endergebnisse ohne Erklärung.

## 6. Rahmenbedingungen

- Läuft als **Claude-Artifact** (private Seite auf claude.ai), geöffnet in der Claude-App auf dem Handy. Der Auftraggeber nutzt sehr wahrscheinlich ein iPhone.
- Technische Vorgaben für Artifacts: externe Skripte nur von cdnjs.cloudflare.com, cdn.jsdelivr.net/npm, unpkg.com (mit fester Version); Stylesheets nur von Google Fonts; alles andere inline oder als mitveröffentlichte Datei; Seite höchstens 16 MB. Vor dem Bau den Skill `artifact-design` laden.
- **KI über die Artifact-Capability `sample`** (`capabilities: {sample: {images: true}}`, Fotos erlaubt). Beim ersten Aufruf wird um Zustimmung gefragt. `claude.use("sample")` kann `null` liefern → KI-Bereich zeigt dann einen freundlichen Hinweis statt Fehler.
- **Daten pro Nutzer über die Capability `db`**, privat unter `data/users/<id>/` (die `id` liefert die Capability `user`). So bleiben Planer, Lernserie, Käufe und Premium auch nach dem Schließen der Claude-App erhalten. Ist `db` nicht verfügbar (z. B. nicht angemeldet), dient localStorage als Ersatz (jeder Zugriff in try/catch); geht beides nicht, läuft die App nur für die Sitzung. *(Meine Entscheidung nach Prüfung: Browser-Speicher allein ist in der Claude-App nicht zuverlässig genug.)*
- Hell- und Dunkelmodus.
- Sprache der App: Deutsch, Du-Form.

## 7. Ansätze

| | A. Web-App als Artifact | B. Expo / React Native |
|---|---|---|
| Ausprobieren am Handy | sofort in der Claude-App, Link teilbar | nur als Web-Vorschau, weniger flüssig |
| KI-Hilfe | echt, über `sample` | bräuchte eigenen Server + API-Schlüssel |
| Weg in den App Store | Bildschirme müssen neu gebaut werden; Inhalte, Design übertragbar | Code direkt weiterverwendbar |
| Aufwand | gering bis mittel | deutlich höher, Code muss extern gesichert werden |

Verworfen: Flutter (Nachteile wie B, noch schwerer), komplettes Produkt mit Server und Bezahlung (widerspricht dem Prototyp-Ziel).

**Gewählt: A** (vom Auftraggeber). Grund: Ziel ist, die Idee schnell auf dem Handy zu zeigen und zu testen; Konten, Bezahlung und Elternfreigabe müssen für einen echten Start ohnehin neu gebaut werden.

## 8. Marke

- **Name: Paukbar** (von „pauken“; „Pauk-Bar“ und „paukbar = schaffbar“).
- **Farben:** kräftiges Lila als Hauptfarbe, Neongelb als Akzent (z. B. für XP, Lernserie, Erfolg). Genaue Töne legt der Builder fest; Lesbarkeit (Kontrast) in Hell und Dunkel muss stimmen.
- **Maskottchen:** ein kleiner **Blitz mit Gesicht** (inline-SVG), mit mindestens drei Stimmungen: neutral, freut sich (richtige Antwort, Station geschafft), ermutigt (falsche Antwort).
- **Ton:** locker, motivierend, nicht kindisch – Zielgruppe ist 14–19.

## 9. Aufbau der App

Untere Leiste mit **5 Tabs: Lernen · Planer · Zettel · KI · Profil.**
Kopfzeile auf „Lernen“: 🔥 Lernserie · ⭐ XP · Countdown („Abi in 87 Tagen“).

### 9.1 Erstes Öffnen (Anmeldung / Onboarding)

Wirkt wie eine Anmeldung, legt aber kein echtes Konto an (alles bleibt auf dem Gerät).

1. Willkommen mit Maskottchen.
2. **Über dich:** Vorname oder Spitzname, **Schule** (Freitext, mit Vorschlägen aus einer kleinen Beispielliste), **Schulform** (z. B. Gymnasium, Gesamtschule, Berufliches Gymnasium, Fachoberschule, Berufsoberschule) und **Klasse/Jahrgangsstufe** (9–13).
3. Abschluss wählen: **Fachabi** oder **Abi**.
4. Fachrichtung: **Wirtschaft**, **Technik**, **Soziales**; beim Abi zusätzlich **Allgemein (Gymnasium)**.
5. Bundesland (alle 16; wird nur gespeichert).
6. Prüfungsdatum (mit sinnvollem Vorschlag im Frühjahr 2027, änderbar).
7. Fächer: nach Fachrichtung vorausgewählt (siehe 9.2), an- und abwählbar. Diese Fächer gelten auch im Planer.

Alles später im Profil änderbar. Das Onboarding lässt sich in unter einer Minute durchklicken. Schule und Klasse erscheinen im Profil.

### 9.2 Fächer und Themen

Fächer je Bildungsweg:

| Für | Fächer |
|---|---|
| alle | Mathe, Deutsch, Englisch |
| Wirtschaft | Betriebs- und Volkswirtschaft (BVW), Politik, Informationsverarbeitung, Religion |
| Technik | Physik, Technik |
| Soziales | Pädagogik & Psychologie, Gesundheit & Soziales |
| Allgemein (nur Abi) | Biologie, Physik |

Themen (die prüfungsrelevantesten), jeweils eine **Station** im Lernpfad, in dieser Reihenfolge:

- **Mathe (Fachabi Wirtschaft, an den Unterlagen des Auftraggebers ausgerichtet – höchste Priorität, Klausur nächste Woche):**
  1. Wiederholung: lineare & quadratische Funktionen (pq-Formel, Scheitelpunkt, Scheitelpunkt- ↔ Polynomform, Schnittpunkte Parabel/Gerade)
  2. Ganzrationale Funktionen: Globalverhalten (x → ±∞), Symmetrie (gerade/ungerade/gemischte Exponenten), Schnittpunkt mit der y-Achse
  3. Polynomdivision & Nullstellen (Raten über Teiler des Absolutglieds, Division, pq-Formel) – *Klausur-Aufgabentyp 2*
  4. Ableitungen, Steigung & Tangente
  5. Extrempunkte (notwendige Bedingung, Ausklammern bei Funktionen 4. Grades, Nachweis mit 2. Ableitung) – *Klausur-Aufgabentyp 1*
  6. Wendepunkte (f'' = 0, Nachweis f''' ≠ 0) – *Klausur-Aufgabentyp 3*
  7. Ökonomische Anwendungen: Kosten-, Erlös-, Gewinnfunktion; Gewinnschwelle/-grenze; Gewinnmaximum; degressiver/progressiver Kostenverlauf (Wendepunkt der Kostenfunktion); Polypolist & Monopolist (Preis-Absatz-Funktion, Höchstpreis, Sättigungsmenge)
  - Rechenwege folgen **genau dem Schema aus dem Unterricht**: „Schritt 1: Ableitungen bilden – Schritt 2: Nullstellen … – Schritt 3: Überprüfung … – Schritt 4: y-Koordinate“, Ansatz wird dokumentiert, Nullstellen per pq-Formel, Komma als Dezimaltrennzeichen, Punkte als T(0|1).
  - **Klausur-Training:** eigener Knopf über dem Mathe-Pfad. Die KI erzeugt jeweils neue Aufgaben genau der drei angekündigten Klausurtypen (Extrempunkte 4. Grades, Polynomdivision 3. Grades, Wendepunkt 3. Grades), mit „glatten“ Lösungen, nimmt die Lösung entgegen (Text oder Foto) und korrigiert Schritt für Schritt. Ohne KI: feste Übungssätze mit Musterlösung.
  - Später (Fachabi-Stoff, der noch kommt): Integralrechnung u. a. – erst wenn die Unterlagen dazu da sind.
- **Mathe (andere Bildungswege):** zusätzlich Integralrechnung · Exponentialfunktionen & Wachstum · Stochastik · Vektoren & Geraden *(nur Abi)*
- **Deutsch** *(an den Materialien des Auftraggebers ausgerichtet)*: Gedichtanalyse nach Schema (Einleitung mit Deutungshypothese, Sprechsituation, Inhalt/Aufbau, Form und Wirkung, Sprache und Wirkung, Schluss) · Lyrik-Epochen (Sturm und Drang, Klassik, Romantik – z. B. „Willkommen und Abschied“, „Mondnacht“) · Sachtextanalyse & Lesestrategien · Dramenanalyse am Beispiel „Die Physiker“ · Erörterung · Sprachrichtigkeit & Zitieren (das/dass, Zitierregeln)
- **Englisch:** Tenses & if-clauses · Text analysis & stylistic devices · Comment & mediation
- **Betriebs- und Volkswirtschaft (BVW)** *(nach den Lerngebieten des Auftraggebers)*: Projektmanagement (LG 1: Merkmale eines Projekts nach DIN 69901, Phasen) · Schaubilder auswerten · Wirtschaftskreislauf (einfach, erweitert, mit Staat) · Bruttoinlandsprodukt (Entstehung, Verwendung, Verteilung) · Angebot, Nachfrage & Preisbildung
- **Informationsverarbeitung** *(LG 5)*: Access-Formulare & Steuerelemente (Kombinationsfeld, Textfeld, Schaltfläche, Kontrollkästchen) · VBA-Grundlagen (Variablen, Konstanten, Datentypen, MsgBox/InputBox) · VBA-Verzweigungen (If … Then … Else, Rabattberechnungen)
- **Religion**: Werte & Normen (Begriffe, Funktionen von Normen, Grundlagen christlicher Ethik) · Gerechtigkeit (Arten, Gerechtigkeitsgrundsätze) · Zukunftsvorstellungen & Hoffnung (ohne Liedtexte zu zitieren)
- Weitere Lerngebiete (z. B. Rechnungswesen) und **Englisch** kommen dazu, sobald Unterlagen vorliegen; bis dahin „Kommt bald“.
- **Politik** *(an den Materialien ausgerichtet)*: Meinungsfreiheit und ihre Grenzen (Art. 5 GG, Beleidigung, Volksverhetzung, Satire) · Karikaturinterpretation (Beschreiben – Deuten – Beurteilen, Anforderungsbereiche I–III) · Demokratie & Wahlen (inkl. Kommunalwahl in Niedersachsen)
- **Physik:** Bewegungen (Kinematik) · Kräfte & Newtonsche Gesetze · Energie & Arbeit
- **Technik:** Statik (Kräfte, Momente, Gleichgewicht) · Elektrotechnik (Ohmsches Gesetz, Reihen-/Parallelschaltung, Leistung) · Werkstoffe (Eigenschaften, Zugversuch)
- **Pädagogik & Psychologie:** Entwicklung (Piaget, Erikson) · Lerntheorien (klassische/operante Konditionierung, Modelllernen) · Kommunikation (Watzlawick, Schulz von Thun)
- **Gesundheit & Soziales:** Gesundheitsmodelle (WHO, Salutogenese) · Sozialisation & Rollen · Sozialstaat & Sozialversicherung
- **Biologie:** Genetik & Proteinbiosynthese · Ökologie · Neurobiologie

Insgesamt rund **40 Themen**. Die **Operatoren und Anforderungsbereiche I–III** (beschreiben, erläutern, beurteilen …) werden in Deutsch und Politik durchgängig so verwendet wie im Unterricht des Auftraggebers. *(Fächer- und Themenauswahl ist meine Entscheidung; Polynomdivision vom Auftraggeber gewünscht.)*

### 9.3 Tab „Lernen“ – Lernpfad

- Oben ein Fach-Umschalter (nur die gewählten Fächer).
- Darunter der Pfad: Stationen als runde Knöpfe in einer leicht geschwungenen Linie. Zustände: geschafft ✓, aktuell ▶, gesperrt 🔒.
- Stationen werden nacheinander freigeschaltet. Tippt man auf eine gesperrte Station, darf man nach kurzer Rückfrage („Springen?“) trotzdem rein – damit man gezielt z. B. Integrale üben kann.
- Tippen auf eine Station öffnet ein Blatt von unten mit: Titel, ein Satz worum es geht, **Quiz starten** (immer kostenlos), **Lernzettel** (Vorschau gratis, Rest Premium), **KI fragen** (öffnet KI-Tab mit dem Thema als Kontext).

### 9.4 Quiz

- **6 Fragen pro Thema**, jede mit kurzer **Erklärung** nach dem Antworten.
- Fragetypen: **Multiple Choice** (eine richtige Antwort), **Wahr/Falsch**, **Reihenfolge** (Schritte in die richtige Reihenfolge tippen – z. B. die Schritte der Polynomdivision). Mischung je Thema legt der Builder fest.
- Fortschrittsbalken oben, Schließen-Kreuz, „Prüfen“-Knopf unten in Daumenreichweite.
- Rückmeldung sofort: richtig/falsch farblich, Maskottchen reagiert, Erklärung erscheint, dann „Weiter“.
- Am Ende: Ergebnis, verdiente XP, Station **bestanden ab 4 von 6**. Bei Bestehen kleine Feier (Konfetti o. Ä.) und nächste Station frei.
- **Keine Leben/Herzen** (meine Entscheidung: weniger Frust, und es ist kein Kopieren von Duolingo-Eigenheiten nötig).
- Formeln sauber gesetzt (z. B. KaTeX von cdnjs).

### 9.5 Offizielle Paukbar-Lernzettel

- **Pro Thema ein Lernzettel**, sehr übersichtlich, für den Handybildschirm gebaut (keine PDF-Seite). Gleicher Aufbau überall:
  1. **Auf einen Blick** – worum es geht, 2–3 Sätze, plus Merksatz
  2. **Das musst du können** – Kernwissen bzw. Schema Schritt für Schritt
  3. **Beispiel mit Lösung** – vollständig vorgerechnet/vorgemacht
  4. **Prüfungsfallen** – typische Fehler
  5. **Check vor der Prüfung** – 3–5 Punkte zum Abhaken
- **Kostenlos:** Abschnitt 1 sichtbar, der Rest verschwommen mit Knopf „Mit Premium freischalten“.
- **Premium:** alles sichtbar, Lernzettel speichern.

### 9.6 Tab „Planer“ – Hausaufgabenheft und Kalender

- **Oben ein Wochenstreifen** (Mo–So, heute markiert, Punkte an Tagen mit Einträgen); Wischen wechselt die Woche. Umschalter auf **Monatsansicht**.
- Darunter die **Liste für den gewählten Tag**, gruppiert: Hausaufgaben · Klausuren & Tests · Termine.
- Oberhalb davon, wenn vorhanden: **„Als Nächstes“** – überfällige und morgen fällige Hausaufgaben, nächste Klausur mit Countdown.
- **Fächer im Planer:** alle üblichen Schulfächer (z. B. auch Geschichte, Sport, Religion, Chemie …) plus eigene Fächer mit selbst gewählter Farbe. Die Lernfächer aus 9.2 sind darin enthalten; nur bei ihnen gibt es Lernstoff zum Verknüpfen. *(Meine Entscheidung: Ein Hausaufgabenheft muss alle Fächer können.)*
- **Eintrag anlegen** (runder Plus-Knopf): Art (Hausaufgabe / Klausur oder Test / Termin), Fach (Farbe pro Fach), Titel, Datum (und optional Uhrzeit), Notiz.
- **Hausaufgaben abhaken** mit einem Tipp; erledigte werden ausgegraut. Bearbeiten und Löschen per Tippen auf den Eintrag.
- **Klausuren mit Lernstoff verknüpft:** Bei einer Klausur kann man Themen des Fachs anhaken. Der Eintrag zeigt dann „Jetzt üben“ und führt direkt zu diesen Stationen bzw. Lernzetteln.
- Das **Prüfungsdatum** aus dem Onboarding steht automatisch im Kalender.
- Der Planer **startet leer** mit einer kurzen, freundlichen Anleitung („Tippe auf +, um deine erste Hausaufgabe einzutragen“). Es werden keine Beispieleinträge angelegt (Wunsch des Auftraggebers).
- Der Planer ist **komplett kostenlos** (meine Entscheidung: er soll Nutzer täglich in die App holen).

### 9.7 Tab „Zettel“ – Marktplatz

- Zwei Bereiche: **Paukbar-Lernzettel** (die offiziellen) und **Von Schülern**.
- Suche und Filter nach Fach.
- **Von Schülern:** 15–20 ausgedachte Beispiel-Zettel mit ausgedachten Nutzernamen, Bewertung, Anzahl Käufe, Preis 0,99–2,99 €. Jeder hat eine Vorschau und kurzen Inhalt, den man nach dem Kauf komplett sieht.
- **Kaufen:** Bestätigungsblatt („Kauf bestätigen – 1,49 €“) mit deutlichem Hinweis *„Prototyp – es wird kein echtes Geld abgebucht“*. Danach ist der Zettel freigeschaltet und unter „Gekauft“ im Profil.
- Kaufen geht ohne Premium. **Verkaufen nur mit Premium.**
- **Verkaufen** (Knopf „Zettel verkaufen“): ohne Premium → Paywall. Mit Premium: Foto oder PDF wählen, Titel, Fach, Thema, Preis (0,99–2,99 €), Hinweis „Du bekommst 70 %“. Nach dem Einreichen Status **„In Prüfung“**, nach einigen Sekunden simuliert **„Live“**, mit Verkäufen 0 und Einnahmen 0,00 €.
- Hochgeladene Zettel sind **nur für den Nutzer selbst sichtbar** (privat in seinen Daten, meine Entscheidung: keine fremden Inhalte für andere Betrachter des Links, keine Moderation nötig). Bilder werden verkleinert gespeichert; PDFs nur mit Name und Platzhalter-Vorschau. Passt etwas nicht in den Speicher, bleibt es nur für die Sitzung.

### 9.8 Tab „KI“ – KI-Hilfe

- Chat mit der Paukbar-KI (Maskottchen als Avatar), Antworten erscheinen fortlaufend (Streaming).
- Die KI kennt Abschluss, Fachrichtung und – wenn über „KI fragen“ gekommen – das aktuelle Thema (sichtbar als Chip oben, abwählbar).
- Schnellknöpfe: **„Erklär mir das einfach“**, **„Gib mir eine Übungsaufgabe“**, **„Prüf meinen Rechenweg“**.
- **Foto-Knopf** im Eingabefeld: Foto von Aufgabe oder handschriftlichem Rechenweg aufnehmen/auswählen, wird verkleinert und mitgeschickt. Nur sichtbar, wenn `sample` Bilder unterstützt. *(Meine Entscheidung: Eine Polynomdivision auf dem Handy abzutippen ist mühsam.)*
- Verhalten: erklärt Schritt für Schritt auf Fachabi/Abi-Niveau, kurz, auf Deutsch; bei Übungsaufgaben erst nur die Aufgabe, Lösung auf Nachfrage; beim Rechenweg zeigt sie den ersten Fehler und warum. Formeln werden gesetzt dargestellt.
- **Kostenlos 5 Fragen pro Tag, Premium unbegrenzt** (meine Entscheidung; Zähler in den Nutzerdaten). Bei Limit → Paywall.
- Ist `sample` nicht verfügbar oder abgelehnt: KI-Tab erklärt das freundlich, Rest der App läuft normal.

### 9.9 Tab „Profil“

- Name, **Schule, Klasse**, Maskottchen-Avatar, Premium-Abzeichen.
- XP, Lernserie, Countdown, Fortschritt pro Fach (geschaffte Stationen).
- **Meine Zettel:** gespeichert · gekauft · verkauft (mit Status, Verkäufen, simulierten Einnahmen).
- Einstellungen: Name, Schule, Schulform, Klasse, Abschluss, Fachrichtung, Bundesland, Prüfungsdatum, Fächer; Premium holen/kündigen (simuliert); Fortschritt zurücksetzen.
- Kleiner Hinweis „Prototyp“ mit Erklärung, was simuliert ist.

### 9.10 Premium und Paywall

- **Paukbar Premium: 4,99 € pro Monat.** Vorteile: alle offiziellen Lernzettel, unbegrenzte KI-Hilfe, eigene Zettel verkaufen.
- Paywall erscheint bei: gesperrtem Lernzettel-Inhalt, „Zettel verkaufen“, erreichtem KI-Limit, „Premium holen“ im Profil.
- Simulierter Abschluss mit Hinweis „Prototyp – kein echtes Geld“. Danach Premium sofort aktiv.

### 9.11 XP und Lernserie

- XP für jede richtige Antwort, Bonus für ein fehlerfreies Quiz (Zahlen legt der Builder fest).
- Lernserie: Ein Tag zählt, wenn mindestens ein Quiz beendet wurde. Wird ein Tag ausgelassen, beginnt sie neu.
- Countdown bis zum gewählten Prüfungsdatum.

## 10. Was gespeichert wird (privat pro Nutzer, siehe 6)

Onboarding-Auswahl inkl. Name, Schule, Schulform, Klasse; Planer-Einträge (Art, Fach, Titel, Datum, Uhrzeit, Notiz, erledigt, verknüpfte Themen); pro Station bestes Ergebnis und bestanden ja/nein, XP, Tage mit Lernaktivität, Premium ja/nein, gekaufte und gespeicherte Zettel, eigene hochgeladene Zettel (Metadaten + verkleinertes Bild), KI-Zähler pro Tag. Ein Schlüssel, versioniert (z. B. `paukbar:v1`).

## 11. Bedienung am Handy

- Mobile-first; auf großen Bildschirmen eine zentrierte Spalte in Handybreite.
- Sichere Bereiche (Notch, Home-Balken) berücksichtigt; feste Tableiste unten.
- Tippflächen mindestens 44 px; Eingabefelder mindestens 16 px Schrift (kein Auto-Zoom auf iOS); kein seitliches Scrollen.
- Kleine, flotte Animationen (Station öffnen, richtige Antwort, Station geschafft); respektiert „Bewegung reduzieren“.

## 12. Inhaltsqualität

- Alle Lernzettel (einer pro Thema) und rund 240 Quizfragen auf Deutsch (Englisch-Themen mit englischen Beispielen), auf Fachabi/Abi-Niveau, jede Frage mit Erklärung.
- Rechenbeispiele und Lösungen nachgerechnet.
- **Vor der Veröffentlichung liest ein zweiter, unabhängiger KI-Durchgang alle Inhalte auf fachliche Fehler**; gefundene Fehler werden korrigiert, dann wird veröffentlicht. *(Meine Entscheidung.)* Vor einem echten Start sollte zusätzlich eine Lehrkraft je Fach drüberschauen.
- In der App steht beim Lernzettel klein: „Prototyp – Inhalte ohne Gewähr“.

## 12a. Teilen mit Freunden

Der Auftraggeber teilt den Link über das Teilen-Menü des Artifacts. Was das bedeutet:
- **Jeder hat seine eigene App:** eigene Anmeldung (Name, Schule, Klasse, Fachrichtung), eigener Planer, eigener Fortschritt, eigene Käufe. Niemand sieht die Daten eines anderen, auch der Auftraggeber nicht.
- **Speichern bei Freunden:** Personen außerhalb der eigenen Claude-Organisation dürfen nach den Plattformregeln keine Daten auf dem Server ablegen. Bei ihnen speichert die App **auf dem Gerät** (Browser-Speicher). Das funktioniert normalerweise, kann aber verloren gehen (Daten löschen, anderes Handy). Deshalb:
  - Hinweis in der App, wenn nur auf dem Gerät gespeichert wird.
  - **„Fortschritt sichern“ / „Wiederherstellen“** im Profil: Sicherungsdatei herunterladen (Capability `downloads`) und wieder einlesen.
- **KI-Hilfe bei Freunden:** läuft über das **eigene Claude-Konto** des Freundes (und dessen Nutzungslimit). Ohne Claude-Konto bzw. ohne Anmeldung ist die KI aus; alles andere funktioniert.
- **Marktplatz:** hochgeladene Zettel sieht nur die Person selbst – Freunde können sich gegenseitig nichts verkaufen. Ein echter gemeinsamer Marktplatz braucht Server, Moderation und Bezahlung (späterer echter Start).
- **Inhalte** passen genau zur FOW 12 an der BBS Friesoythe – ideal für Klassenkameraden. Freunde aus anderen Fachrichtungen sehen „Kommt bald“.
- Wenn viele Freunde die App dauerhaft nutzen sollen, ist der nächste Schritt eine echte App mit eigenem Server und Konten (siehe 17).

## 13. Reihenfolge

1. **Version 1 (Ziel: in 1–2 Tagen, Klausur nächste Woche):** die komplette App (alle Tabs, Planer, Marktplatz, KI) mit den **7 Mathe-Stationen** und dem **Klausur-Training**. Veröffentlichen.
2. **Version 2 (wenige Tage danach, gleicher Link):** Deutsch, Politik, BVW, Informationsverarbeitung, Religion. Danach Englisch, sobald Unterlagen da sind.
3. **Danach:** Abi Wirtschaft (mit Unterlagen der Freundin), dann Inhalte für Technik, Soziales und allgemeines Abi (Physik, Technik, Pädagogik & Psychologie, Gesundheit & Soziales, Biologie, Vektoren). Bis dahin zeigen diese Fächer „Kommt bald“.

## 14. Auslieferung

- Veröffentlicht als **privates Artifact** mit Link; Capabilities `sample` (mit Bildern), `db`, `user` und `downloads`. Der Auftraggeber kann es über das Teilen-Menü an Freunde weitergeben.
- Quellen liegen in `/home/user/paukbar/`. Der Container ist vergänglich, das veröffentlichte Artifact bleibt auf claude.ai erhalten.

## 15. Entscheidungen im Überblick

**Vom Auftraggeber:** Klassen 9–13 · Prototyp mit Beispielinhalten · Schwerpunkt Fachabi/Abi · Quizze im Lernpfad-Stil zu den relevantesten Themen · offizielle, übersichtliche, kostenpflichtige Lernzettel · Premium-Mitglieder laden eigene Zettel hoch und verkaufen sie · Aufteilung kostenlos / Premium 4,99 € / Marktplatz 0,99–2,99 € mit 70 % für Verkäufer · Name Paukbar mit Lila/Neongelb und Blitz-Maskottchen · Weg A · Fachrichtungen Wirtschaft, Technik, Soziales · bei der Anmeldung Schule usw. angeben · App auch als Kalender/Hausaufgabenheft nutzbar.

**Von mir (bitte prüfen):** allgemeines Abi bleibt drin · Anmeldung fragt Name, Schule, Schulform, Klasse (kein echtes Konto) · Planer kostenlos, mit Wochen-/Monatsansicht, Klausuren mit Lernstoff verknüpft · keine Push-Erinnerungen · Fächer- und Themenliste (9.2) · 5 Tabs · gesperrte Stationen überspringbar · bestanden ab 4/6 · keine Leben/Herzen · KI 5 Fragen/Tag kostenlos · Uploads nur für einen selbst sichtbar · Bundesland filtert noch nichts · Daten pro Nutzer über `db` statt nur Browser-Speicher · Foto-Knopf in der KI-Hilfe · Planer mit allen Schulfächern · Inhalte vor Veröffentlichung durch zweiten KI-Durchgang geprüft.

## 16. Dem Builder überlassen

Framework (z. B. ohne Build-Schritt mit Bibliotheken vom CDN) und Aufteilung in Dateien · genaue Farbtöne, Schrift, Maskottchen-Zeichnung, Animationen · Mischung der Fragetypen und genaue Formulierungen · Beispiel-Zettel im Marktplatz · XP-Zahlen · Vorschlag fürs Prüfungsdatum.

## 17. Für einen echten Start später (nicht Teil dieses Prototyps)

Konten mit Elternzustimmung unter 16 · Schule und Klasse sind personenbezogene Daten Minderjähriger (Datenschutz) · Push-Erinnerungen für Hausaufgaben · Teilen von Hausaufgaben in der Klasse · Bezahlung über Apple/Google (15–30 % Gebühr) · Verkäufer unter 18: Elternzustimmung, Auszahlung, Steuern · Prüfung hochgeladener Zettel (Urheberrecht, Qualität) · Markenprüfung „Paukbar“ · Inhalte je Bundesland · native App.

## 18. Änderungen vom 30.11. (abends, vom Auftraggeber)

- **KI optional:** Der KI-Tab erscheint nur, wo `sample` verfügbar ist; sonst 4 Tabs. Station-Sheet zeigt „KI fragen“ nur dann.
- **Alles gratis (vorerst nur für die eigene Schule):** Premium-Sperre aus – alle Lernzettel frei, kein KI-Tageslimit. Premium-Code bleibt für später im Hintergrund (Schalter `PREMIUM_ENABLED = false`).
- **Grafische Lernzettel zum Herunterladen:** pro Thema eine gestaltete A4-Seite (PNG, 1240 × 1754 px) mit Kopfband, Merksatz, Kernwissen, Beispiel, Prüfungsfallen, Checkliste; Download über Capability `downloads`, außerhalb von Claude über einen normalen Download-Link.
- **Feedback & Unterstützung im Profil:** Formular „Fehler melden / Idee“ (gespeichert in `db` wo möglich, sonst E-Mail/Kopieren an den Kontakt des Auftraggebers) und Karte „Paukbar unterstützen (1–2 €, freiwillig)“ mit Link des Auftraggebers. Kontakt und Zahlungslink liefert der Auftraggeber; ohne sie bleiben die Knöpfe ausgeblendet.
- Reihenfolge: 1) KI optional + gratis, 2) Mathe + Klausur-Training (Klausur 7.12.), 3) grafische Lernzettel, 4) Feedback & Unterstützung.
