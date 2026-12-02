# Quiz-Abwechslung – Plan
> superpowers:executing-plans · Spec: `docs/superpowers/specs/2026-12-02-paukbar-quiz-abwechslung-design.md`
**Review Focus:** 1. Thema mit < 4 Begriffen → keine kaputten Fragen (weniger Optionen ist ok, nie doppelte). 2. Gleiche Erklärung bei zwei Begriffen → nicht zweimal richtig. 3. Mehrfachauswahl: Ablenker, der auch im Thema vorkommt → raus. 4. Alte Karteikarten-Fortschritte (Quizkarten) stören nicht. 5. Duell zeigt gemischte Antworten, Ergebnis bleibt richtig.
### Task 1: `src/logic/practice.js` – `termsOf(topic)`, `generatedQuestions(topicId, rnd)`, `practiceSet(topicId, n, rnd)`, `optionOrder(n, seed)`, `isRight` für `multi` (in `ui/Quiz.js`). Tests zuerst.
### Task 2: UI – QuestionView (gemischte MC-Optionen, `multi`), Quiz (Reihenfolge + Seed pro Versuch, Inline-Fragen), ThemaView „Mehr üben“, Zufallsprüfung mischt. e2e zuerst.
### Task 3: Karteikarten nur Begriffe, zufällige Richtung. Tests zuerst.
### Task 4: Review, Doku, Auslieferung.
