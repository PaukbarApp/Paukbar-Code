# Quiz-Abwechslung – Design (2026-12-02, vom Betreiber bestätigt: „ja“)

**Warum:** Quiz fühlt sich immer gleich an (gleiche Reihenfolge der Fragen und Antworten), Karteikarten wiederholen die Quizfragen, alles hat nur eine richtige Antwort.

**Bauen:**
1. Mischen bei jedem Versuch: Fragen-Reihenfolge im Stations-Quiz, MC-Antworten, Reihenfolge-Aufgaben (Zufalls-Seed pro Versuch). Station bleibt 6 Fragen, ab 4 geschafft.
2. Automatische Fragen aus `mustKnow` (`**Begriff:** Erklärung`): „Welcher Begriff passt?“ (Erklärung → 4 Begriffe), „Was bedeutet …?“ (Begriff → 4 Erklärungen), **Mehrfachauswahl** „Welche Begriffe gehören zu <Thema>?“ (2 aus dem Thema + 2 aus anderen Themen des Fachs, die im Thema-Text nicht vorkommen; alle richtigen wählen). Ablenker zuerst aus demselben Thema, dann aus dem Fach.
3. Im Thema neuer Knopf **„Mehr üben“**: 8 Fragen (handgeschriebene + automatische gemischt), gibt XP wie die Zufallsprüfung, ändert den Stationsstand nicht. Zufallsprüfung mischt ca. ⅓ automatische Fragen dazu. Falsche automatische Fragen landen nicht im Fehler-Training (keine feste Kennung).
4. Karteikarten: nur Begriffe (keine Quizfragen mehr), jede Karte zufällig vorwärts (Begriff → Erklärung) oder rückwärts.

**Nicht:** neue handgeschriebene Fragen, Duelle mit automatischen Fragen (Duelle brauchen feste Kennungen).
**Claude-Entscheidungen:** Fragetyp `multi` = `{type:'multi', q, options, answers:[…]}`, richtig nur bei exakt gleicher Auswahl; Mehr üben = 8 Fragen.
