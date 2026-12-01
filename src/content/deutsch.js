// Deutsch – Fachoberschule Wirtschaft Klasse 12 (Niedersachsen)
// Ausgerichtet an den Unterrichtsmaterialien (Gedichtanalyse-Schema FOW 2026, Musterinterpretationen
// „Willkommen und Abschied“ und „Mondnacht“, „Das zerbrochene Ringlein“, Formanalyse „Wandrers Nachtlied“,
// Lesestrategien für Sachtexte, Leitfaden zum Zitieren, das/dass, Figurenübersicht „Die Physiker“).
// Alle Texte selbst formuliert; gemeinfreie Gedichte nur in kurzen Versauszügen zitiert.

export const TOPICS = [
  // ───────────────────────────── 1 ─────────────────────────────
  {
    id: 'de-gedicht',
    title: 'Gedichtanalyse nach Schema',
    short: 'Du lernst, eine Gedichtanalyse von der Einleitung mit Deutungshypothese bis zur abschließenden Deutung sauber aufzubauen.',
    sheet: {
      overview: {
        text: 'Eine Gedichtanalyse folgt einem festen Dreischritt: In der **Einleitung** nennst du die Grundangaben und eine Deutungshypothese, im **Hauptteil** untersuchst du Sprechsituation, Inhalt, Form und Sprache, im **Schluss** führst du die Ergebnisse zusammen. Jede Beobachtung wird am Text belegt und mit ihrer Wirkung auf die Deutung verknüpft.',
        merksatz: 'Nicht nur benennen, sondern **beschreiben, belegen und die Wirkung** im Zusammenhang mit der Deutung erklären.',
      },
      mustKnow: [
        '**Einleitung – formale Angaben:** Textsorte (z. B. Liebesgedicht, Naturgedicht, Sonett, Ballade), Autor, Titel, Entstehungs- bzw. Veröffentlichungszeit und Epoche – knapp in ein bis zwei Sätzen.',
        '**Thema und Deutungshypothese:** Zuerst sagst du, worum es geht (Thema), dann, wie das Gedicht dieses Thema deutet oder bewertet. Die Hypothese ist eine begründete Vermutung, die du im Hauptteil am Text überprüfst.',
        '**Sprechsituation:** Wer spricht (lyrisches Ich oder unpersönlicher Sprecher)? Zu wem (ein Du, ein Adressat oder niemand)? In welcher Situation, Haltung und Stimmung? Auch das Tempus verrät etwas, z. B. Präteritum = Rückblick auf ein Erlebnis.',
        '**Inhalt und gedanklicher Aufbau:** Strophe für Strophe vorgehen, jede Strophe knapp zusammenfassen und die Verbindungen zeigen (Steigerung, Wendepunkt, Gegensatz). Am Ende die Gesamtbewegung benennen, z. B. „vom Abend über die Nacht zum Morgen“.',
        '**Formaler Aufbau und Wirkung:** Strophen- und Versanzahl, Zeilenstil oder **Enjambement** (Satz läuft über das Versende hinaus), Reimschema (Paarreim aabb, Kreuzreim abab, umarmender Reim abba), Metrum (Jambus, Trochäus, Daktylus, Anapäst) und Kadenzen (männlich = betont, weiblich = unbetont) – immer mit Funktion.',
        '**Sprachlich-stilistische Gestaltung:** Stilmittel und rhetorische Figuren, Wortwahl, Wortfelder, Satzbau, Sprachebene und Bildlichkeit untersuchen und erklären, wie sie Inhalt, Stimmung und Aussage unterstützen.',
        '**Schluss – abschließende Deutung:** Die wichtigsten Ergebnisse bündeln, die Deutungshypothese aus der Einleitung ausdrücklich überprüfen (bestätigen, ergänzen oder korrigieren) und eine Gesamtdeutung formulieren.',
        '**Dreischritt für jeden Befund:** Merkmal beschreiben → mit Zitat und Versangabe belegen, z. B. (V. 12) → Wirkung bzw. Funktion für die Deutung erklären.',
      ],
      example: {
        task: 'Formuliere für Eichendorffs „Mondnacht“ eine Einleitung nach Schema und einen Hauptteil-Abschnitt zur Form.',
        steps: [
          'Schritt 1 – Grundangaben sammeln: Naturgedicht „Mondnacht“, Joseph von Eichendorff, entstanden um 1835, veröffentlicht 1837, Epoche der Romantik.',
          'Schritt 2 – Thema bestimmen: die Sehnsucht des Menschen nach Einheit mit der Natur und dem Göttlichen in einer stillen Frühlingsnacht.',
          'Schritt 3 – Deutungshypothese formulieren: Die Nacht erscheint als Ort, an dem sich Himmel und Erde berühren; die Seele ahnt ihre himmlische Heimat, aber nur im Vergleich, nicht als Gewissheit.',
          'Schritt 4 – Form beschreiben: drei Strophen mit je vier Versen, Kreuzreim, dreihebiger Jambus, regelmäßiger Wechsel von weiblichen und männlichen Kadenzen.',
          'Schritt 5 – Wirkung erklären und belegen: Die gleichmäßige, liedhafte Form erzeugt Ruhe und Harmonie; der Konjunktiv in „Als flöge sie nach Haus“ (V. 12) lässt die Heimkehr in der Schwebe.',
        ],
        result: 'Beispiel-Einleitung: Das Naturgedicht „Mondnacht“ von Joseph von Eichendorff wurde 1837 veröffentlicht und gehört zur Romantik. Es thematisiert die Sehnsucht nach Einheit mit Natur und Göttlichem. Vermutlich zeigt das Gedicht die Nacht als Ort, an dem die Seele ihre himmlische Heimat ahnt, ohne sie sicher zu erreichen.',
      },
      traps: [
        '**Stilmittel nur aufzählen:** „In V. 3 steht eine Metapher.“ bringt kaum Punkte – erkläre immer, was das Mittel für Stimmung und Aussage leistet.',
        '**Nacherzählen statt untersuchen:** Der Inhaltsteil fasst zusammen und zeigt Zusammenhänge zwischen den Strophen, er erzählt nicht Vers für Vers nach.',
        '**Lyrisches Ich gleich Autor setzen:** Schreibe „das lyrische Ich“ oder „der Sprecher“, nicht „Goethe fühlt …“.',
        '**Hypothese vergessen:** Im Schluss musst du die Deutungshypothese aus der Einleitung wieder aufgreifen und überprüfen.',
        '**Metrum erzwingen:** Hat ein Gedicht kein regelmäßiges Metrum (wie „Wandrers Nachtlied“), stellst du das fest und deutest den freien Rhythmus.',
      ],
      checklist: [
        'Einleitung nennt Textsorte, Autor, Titel, Zeit, Epoche, Thema und eine Deutungshypothese.',
        'Sprechsituation geklärt: Wer spricht zu wem, in welcher Haltung und Stimmung?',
        'Jede formale und sprachliche Beobachtung ist belegt (V. …) und mit ihrer Wirkung verknüpft.',
        'Analyse im Präsens, sachlich formuliert, Zitate grammatisch korrekt eingebaut.',
        'Schluss bündelt die Ergebnisse und überprüft die Deutungshypothese.',
      ],
    },
    quiz: [
      {
        type: 'order',
        q: 'Bringe die Teile einer Gedichtanalyse in die Reihenfolge des Schemas.',
        items: ['Grundangaben, Thema und Deutungshypothese', 'Sprechsituation', 'Inhalt und gedanklicher Aufbau', 'Formaler Aufbau und Wirkung', 'Sprachlich-stilistische Gestaltung', 'Abschließende Deutung'],
        explain: 'Die Einleitung enthält Grundangaben und Hypothese, der Hauptteil geht von der Sprechsituation über Inhalt und Form zur Sprache, der Schluss bündelt alles in der abschließenden Deutung.',
      },
      {
        type: 'mc',
        q: 'Die Reimwörter einer Strophe lauten: Herz – Nacht – Schmerz – gewacht. Welches Reimschema liegt vor?',
        options: ['Paarreim (aabb)', 'Kreuzreim (abab)', 'Umarmender Reim (abba)', 'Schweifreim (aabccb)'],
        answer: 1,
        explain: 'Herz reimt auf Schmerz (Vers 1 und 3), Nacht auf gewacht (Vers 2 und 4). Die Reime kreuzen sich also: abab.',
      },
      {
        type: 'tf',
        q: 'Eine Kadenz heißt männlich, wenn der Vers auf einer unbetonten Silbe endet.',
        answer: false,
        explain: 'Umgekehrt: Eine männliche Kadenz endet betont (z. B. „Ruh“), eine weibliche unbetont (z. B. „Gipfeln“).',
      },
      {
        type: 'mc',
        q: 'Welcher Satz erfüllt den Merksatz „beschreiben, belegen, Wirkung erklären“ am besten?',
        options: [
          'In Vers 13 steht eine Hyperbel.',
          'Das Gedicht enthält viele Stilmittel, die sehr schön wirken.',
          'Goethe hatte beim Schreiben bestimmt selbst Angst vor der Nacht.',
          'Die Hyperbel „tausend Ungeheuer“ (V. 13) steigert die Bedrohung durch die Nacht und lässt den Mut des Ichs umso größer erscheinen.',
        ],
        answer: 3,
        explain: 'Nur dieser Satz benennt das Mittel, belegt es mit Zitat und Versangabe und erklärt seine Wirkung. Die anderen benennen nur, bleiben vage oder verwechseln Autor und lyrisches Ich.',
      },
      {
        type: 'tf',
        q: 'Die Deutungshypothese wird im Schluss überprüft und kann dabei auch ergänzt oder korrigiert werden.',
        answer: true,
        explain: 'Die Hypothese ist eine Vermutung. Der Schluss zeigt, ob sie sich am Text bestätigt hat, und formuliert daraus die Gesamtdeutung.',
      },
      {
        type: 'mc',
        q: 'Welche Frage gehört NICHT zur Untersuchung der Sprechsituation?',
        options: ['Welches Reimschema hat das Gedicht?', 'Wer spricht im Gedicht?', 'An wen richtet sich der Sprecher?', 'In welcher Haltung und Stimmung spricht er?'],
        answer: 0,
        explain: 'Das Reimschema gehört zum formalen Aufbau. Bei der Sprechsituation geht es um Sprecher, Adressat, Situation, Haltung und Stimmung.',
      },
    ],
  },

  // ───────────────────────────── 2 ─────────────────────────────
  {
    id: 'de-epochen',
    title: 'Lyrik-Epochen: Sturm und Drang, Klassik, Romantik',
    short: 'Du lernst, Gedichte anhand typischer Merkmale und Motive begründet einer der drei Epochen um 1800 zuzuordnen.',
    sheet: {
      overview: {
        text: 'Zwischen etwa 1770 und 1835 folgen drei Epochen dicht aufeinander und antworten jeweils auf die vorherige: Der **Sturm und Drang** setzt das leidenschaftliche Gefühl gegen die Vernunft der Aufklärung, die **Klassik** sucht Harmonie und Maß, die **Romantik** die Sehnsucht nach dem Unendlichen. Wer die Merkmale kennt, kann ein Gedicht in der Einleitung begründet einordnen.',
        merksatz: '**Sturm und Drang** = Gefühl und Genie, **Klassik** = Harmonie und Maß, **Romantik** = Sehnsucht und Unendlichkeit.',
      },
      mustKnow: [
        '**Sturm und Drang (ca. 1767–1785):** junge Autoren wie der junge Goethe und Schiller; Gefühl, Leidenschaft und das schöpferische **Genie** stehen über Regeln und Vernunft; Auflehnung gegen Ständeordnung und Bevormundung.',
        '**Sprache und Natur im Sturm und Drang:** Ausrufe, Ellipsen, Gedankenstriche, kraftvolle Verben und Personifikationen; die Natur ist eine lebendige, oft übermächtige Kraft, die das Innere des Ichs spiegelt (**Erlebnislyrik**).',
        '**Beispiel Sturm und Drang:** Goethes „Willkommen und Abschied“ (entstanden 1771, überarbeitete Fassung 1789) – stürmischer Ritt durch eine bedrohliche Nacht, Liebe als überwältigendes Gefühl. „Es war getan fast eh gedacht“ (V. 2) zeigt: Das Handeln kommt vor dem Nachdenken.',
        '**Weimarer Klassik (ca. 1786–1805):** Goethe und Schiller in Weimar; Vorbild ist die Antike; Ideal des harmonischen, sittlich guten Menschen (**Humanität**), Ausgleich von Gefühl und Vernunft, ausgewogene und strenge Formen.',
        '**Beispiel auf dem Weg zur Klassik:** Goethes „Wandrers Nachtlied“ („Über allen Gipfeln / Ist Ruh“, 1780) – statt Leidenschaft verdichtete Stille; die Ruhe geht von der Natur auf den Menschen über, der Schluss deutet auf Schlaf, innere Ruhe oder Tod.',
        '**Romantik (ca. 1795–1835):** Sehnsucht nach dem Unendlichen, Flucht aus dem nüchternen Alltag, Religiosität, Traum und Fantasie; Hinwendung zu Volkslied, Märchen und Mittelalter.',
        '**Typische Motive der Romantik:** Nacht, Mond, Wald, Rauschen, Mühle, Wanderer, Ferne und Heimat, Todessehnsucht; die Form ist oft schlicht wie ein **Volkslied** (Vierzeiler, Kreuzreim, dreihebiger Jambus).',
        '**Beispiele Romantik (Eichendorff):** „Mondnacht“ (1837) – Himmel und Erde verschmelzen, die Seele fliegt, „Als flöge sie nach Haus“ (V. 12); „Das zerbrochene Ringlein“ – Treuebruch, Fluchtfantasien als Spielmann und Reiter, am Ende der Wunsch nach Stille im Tod.',
      ],
      example: {
        task: 'Ordne Eichendorffs „Das zerbrochene Ringlein“ begründet einer Epoche zu.',
        steps: [
          'Schritt 1 – Motive sammeln: Mühlrad im „kühlen Grunde“ (V. 1), verlorene Liebe, der Wunsch, als Spielmann in die Welt hinauszuziehen, Nacht und Feuer im Feld, Todeswunsch.',
          'Schritt 2 – Form prüfen: fünf Vierzeiler, überwiegend Kreuzreim, dreihebiger Jambus, schlichte Sprache – eine typische **Volksliedstrophe**.',
          'Schritt 3 – Haltung bestimmen: Das Ich ist zerrissen zwischen Fernweh und Todessehnsucht („Ich weiß nicht, was ich will“, V. 18) und sucht etwas Unerreichbares.',
          'Schritt 4 – Abgrenzen: keine antike Formstrenge und kein Humanitätsideal (Klassik), kein rebellisches Kraftgenie (Sturm und Drang).',
        ],
        result: 'Das Gedicht gehört zur **Romantik**: Volksliedton, typische Motive wie Mühle, Wanderschaft und Nacht sowie eine unstillbare Sehnsucht, die bis zur Todessehnsucht reicht.',
      },
      traps: [
        '**Naturgedicht gleich Romantik:** Natur ist in allen drei Epochen wichtig. Entscheidend ist ihre Funktion: Spiegel der Leidenschaft (Sturm und Drang), Ordnung und Harmonie (Klassik), Sehnsuchtsraum und Weg ins Unendliche (Romantik).',
        '**Goethe gleich Klassik:** Der junge Goethe schreibt Sturm-und-Drang-Lyrik wie „Willkommen und Abschied“, klassische Gedichte erst später.',
        '**Epochengrenzen als feste Daten:** Die Jahreszahlen sind nur Orientierung; Klassik und Romantik laufen sogar teilweise parallel.',
        '**Nur mit dem Datum begründen:** „1837, also Romantik“ reicht nicht – nenne mindestens zwei inhaltliche oder formale Merkmale mit Textbeleg.',
      ],
      checklist: [
        'Ich kann die drei Epochen zeitlich grob einordnen und ihre Grundhaltung in einem Satz nennen.',
        'Ich kenne zu jeder Epoche typische Motive und sprachliche Merkmale.',
        'Ich kann die vier Gedichte aus dem Unterricht ihrer Epoche zuordnen und das begründen.',
        'Ich begründe eine Epochenzuordnung mit Textbelegen, nicht nur mit der Jahreszahl.',
      ],
    },
    quiz: [
      {
        type: 'order',
        q: 'Bringe die Epochen in die zeitliche Reihenfolge ihres Beginns.',
        items: ['Aufklärung', 'Sturm und Drang', 'Weimarer Klassik', 'Romantik'],
        explain: 'Der Sturm und Drang reagiert auf die vernunftbetonte Aufklärung, die Klassik sucht danach Maß und Harmonie, die Romantik setzt um 1795 ein und überschneidet sich teilweise mit der Klassik.',
      },
      {
        type: 'mc',
        q: 'Welches Merkmal ist typisch für die Romantik?',
        options: ['Orientierung an der Antike und strenge Formen', 'Sehnsucht nach dem Unendlichen und schlichter Volksliedton', 'Auflehnung des Kraftgenies gegen die Ständeordnung', 'Nüchterne Vernunft und belehrende Fabeln'],
        answer: 1,
        explain: 'Antike und strenge Form passen zur Klassik, das Kraftgenie zum Sturm und Drang, belehrende Fabeln zur Aufklärung. Sehnsucht und Volksliedton sind romantisch.',
      },
      {
        type: 'tf',
        q: '„Willkommen und Abschied“ ist ein typisches Gedicht der Romantik.',
        answer: false,
        explain: 'Goethes Gedicht gehört zum Sturm und Drang: leidenschaftliches Gefühl, Handeln vor dem Denken und eine belebte, bedrohliche Natur, die das Innere spiegelt.',
      },
      {
        type: 'mc',
        q: 'Welche Verse passen am besten zur Romantik?',
        options: ['„Es schlug mein Herz, geschwind zu Pferde!“', '„Edel sei der Mensch, / Hilfreich und gut!“', '„Und meine Seele spannte / Weit ihre Flügel aus“', '„Es war getan fast eh gedacht“'],
        answer: 2,
        explain: 'Die Verse aus Eichendorffs „Mondnacht“ zeigen den romantischen Aufschwung der Seele ins Unendliche. Der Herzschlag und der schnelle Aufbruch stammen aus „Willkommen und Abschied“ (Sturm und Drang), das Humanitätsideal aus Goethes „Das Göttliche“ (Klassik).',
      },
      {
        type: 'tf',
        q: 'In der Weimarer Klassik soll der Mensch Gefühl und Vernunft in ein harmonisches Gleichgewicht bringen.',
        answer: true,
        explain: 'Das Ideal der Klassik ist der harmonische, sittlich gute Mensch, der weder nur der Leidenschaft noch nur dem Verstand folgt.',
      },
      {
        type: 'mc',
        q: 'Welche Funktion hat die Natur in „Willkommen und Abschied“?',
        options: ['Sie spiegelt als übermächtige, belebte Kraft die Leidenschaft und Erregung des Ichs.', 'Sie ist ein geordneter Raum antiker Harmonie.', 'Sie wird nüchtern und wissenschaftlich beschrieben.', 'Sie spielt keine Rolle, es geht nur um das Du.'],
        answer: 0,
        explain: 'Die Nacht wird personifiziert und wirkt bedrohlich; das Ich trotzt ihr mit glühendem Mut. Diese Verbindung von Natur und Gefühl ist typisch für den Sturm und Drang.',
      },
    ],
  },

  // ───────────────────────────── 3 ─────────────────────────────
  {
    id: 'de-sachtext',
    title: 'Sachtextanalyse & Lesestrategien',
    short: 'Du lernst, Sachtexte in drei Lesephasen zu erschließen und daraus eine gegliederte Sachtextanalyse zu schreiben.',
    sheet: {
      overview: {
        text: 'Sachtexte erschließt du in drei Phasen: **vor dem Lesen** Erwartungen aufbauen, **während des Lesens** gezielt markieren, **nach dem Lesen** Kernaussagen sichern. Darauf baut die Sachtextanalyse auf: Sie untersucht, was ein Text aussagt, wie er argumentiert und mit welchen sprachlichen Mitteln er wirken will.',
        merksatz: 'Erst verstehen, dann analysieren: **Fragen stellen – markieren – zusammenfassen**, danach Aufbau, Argumentation und Sprache untersuchen.',
      },
      mustKnow: [
        '**Vor dem Lesen:** Überschrift, Zwischenüberschriften, Bilder und Absätze überfliegen, W-Fragen zur Überschrift notieren und eine Vermutung zum Inhalt formulieren. Das aktiviert Vorwissen und lenkt die Aufmerksamkeit.',
        '**Während des Lesens:** Kernaussagen in **einer** Farbe unterstreichen, Schlüsselwörter und Fachbegriffe einkreisen, Randnotizen setzen: ? = unklar, ! = wichtig, → = Zusammenhang zu einer anderen Textstelle. Sparsam markieren, nur das Wichtige.',
        '**Nach dem Lesen:** Kernaussagen sichern, als Zusammenfassung (sachlich, eigene Worte, nur das Wesentliche, Präsens) oder als Mindmap; die Vermutung vom Anfang mit dem tatsächlichen Inhalt vergleichen.',
        '**Kernaussage:** der zentrale Gedanke eines Abschnitts oder des ganzen Textes, in einem Satz formulierbar. Hilfreich: Sinnabschnitte bilden und jedem eine Überschrift geben.',
        '**Argumentationsstruktur:** These (Behauptung) → Begründung → Beleg oder Beispiel (Statistik, Expertenaussage, Erfahrung). Achte auch darauf, ob Gegenargumente genannt und entkräftet werden.',
        '**Aufbau der Sachtextanalyse:** Einleitung (Textsorte, Autor, Titel, Quelle, Datum, Thema, Kernaussage) → Hauptteil (Inhalt und Aufbau nach Sinnabschnitten, Argumentation, Sprache mit Wirkung, Intention) → Schluss (Ergebnis bündeln, ggf. begründete Stellungnahme).',
        '**Sprache im Sachtext:** Wortwahl (Fachbegriffe, wertende Wörter), Satzbau, rhetorische Fragen, direkte Leseransprache, Zahlen und Zitate – jeweils mit ihrer Wirkung auf die Leser verbinden.',
        '**Textsorte und Intention:** Bericht und Nachricht informieren, ein Kommentar bewertet, eine Glosse spitzt ironisch zu, eine Rede appelliert. Die Textsorte gibt einen ersten Hinweis auf die Absicht des Verfassers.',
      ],
      example: {
        task: 'Ein Zeitungskommentar trägt den Titel „Homeoffice – Freiheit oder Falle?“. Bereite mit den drei Lesephasen die Analyse vor.',
        steps: [
          'Schritt 1 – Vor dem Lesen: W-Fragen notieren (Wer profitiert? Welche Nachteile gibt es? Wie bewertet der Autor das Modell?) und vermuten: Der Text wägt ab, das Fragezeichen im Titel deutet auf Zweifel hin.',
          'Schritt 2 – Während des Lesens: Kernaussagen unterstreichen, Schlüsselwörter wie Flexibilität, Entgrenzung und Teamgeist einkreisen, am Rand ! und ? setzen.',
          'Schritt 3 – Sinnabschnitte bilden: Einstieg mit Umfragezahl, Vorteile, Nachteile, Fazit des Autors – jeder Abschnitt erhält eine Überschrift.',
          'Schritt 4 – Argumentation herausarbeiten: These des Autors (Homeoffice braucht klare Regeln), seine Argumente mit Belegen und sein Umgang mit Gegenargumenten.',
          'Schritt 5 – Einleitung formulieren: Textsorte, Autor, Titel, Quelle, Datum, Thema und Kernaussage in zwei bis drei Sätzen.',
        ],
        result: 'Du hast eine geordnete Grundlage aus Kernaussage, Sinnabschnitten, Argumentationskette und ersten Beobachtungen zur Sprache. Daraus schreibst du die Analyse in der Reihenfolge Einleitung, Hauptteil, Schluss.',
      },
      traps: [
        '**Alles markieren:** Ein komplett bunter Text hilft nicht weiter – nur Kernaussagen in einer Farbe, dazu wenige Schlüsselwörter.',
        '**Meinung in der Zusammenfassung:** Die Zusammenfassung bleibt sachlich; eine Bewertung gehört höchstens in den Schluss der Analyse.',
        '**Nacherzählen statt analysieren:** Gib den Text nicht Absatz für Absatz wieder, sondern zeige, wie er argumentiert und warum er so wirkt.',
        '**Autormeinung als Tatsache übernehmen:** Mit redeeinleitenden Verben und Konjunktiv Abstand halten: „Der Autor behauptet, Homeoffice sei …“.',
      ],
      checklist: [
        'Vor dem Lesen: Überschrift geprüft, W-Fragen und Vermutung notiert.',
        'Während des Lesens: Kernaussagen unterstrichen, Schlüsselwörter eingekreist, Randnotizen gesetzt.',
        'Nach dem Lesen: Zusammenfassung sachlich, in eigenen Worten und im Präsens.',
        'Analyse mit Einleitung samt Kernaussage, Argumentation, Sprache mit Wirkung und Schluss.',
        'Belege mit Zeilenangabe, z. B. (Z. 12).',
      ],
    },
    quiz: [
      {
        type: 'order',
        q: 'Bringe die Schritte der drei Lesephasen in die richtige Reihenfolge.',
        items: ['Überschrift überfliegen und W-Fragen notieren', 'Eine Vermutung zum Textinhalt formulieren', 'Kernaussagen unterstreichen und Randnotizen setzen', 'Kernaussagen in einer Zusammenfassung oder Mindmap sichern'],
        explain: 'Fragen und Vermutung gehören vor das Lesen, Markieren und Randnotizen in die Lesephase, das Sichern der Kernaussagen kommt danach.',
      },
      {
        type: 'mc',
        q: 'Was bedeutet die Randnotiz „→“ beim Markieren?',
        options: ['Diese Stelle ist unklar.', 'Diese Stelle ist besonders wichtig.', 'Hier besteht ein Zusammenhang zu einer anderen Textstelle.', 'Hier beginnt ein neuer Sinnabschnitt.'],
        answer: 2,
        explain: 'Der Pfeil zeigt einen Zusammenhang an. Für Unklares steht das Fragezeichen, für Wichtiges das Ausrufezeichen.',
      },
      {
        type: 'tf',
        q: 'Eine gute Zusammenfassung endet mit einer kurzen eigenen Bewertung des Textes.',
        answer: false,
        explain: 'Eine Zusammenfassung ist sachlich, in eigenen Worten, auf die Kernaussagen beschränkt und im Präsens – ohne eigene Meinung.',
      },
      {
        type: 'mc',
        q: '„Die Vier-Tage-Woche lohnt sich für Betriebe, denn erholte Beschäftigte arbeiten konzentrierter.“ Was ist der Teil nach „denn“?',
        options: ['These', 'Begründung', 'Beispiel', 'Gegenargument'],
        answer: 1,
        explain: 'Vor „denn“ steht die Behauptung (These), danach folgt der Grund. Ein Beispiel wäre etwa ein konkretes Pilotprojekt mit Zahlen.',
      },
      {
        type: 'tf',
        q: 'Im Hauptteil der Sachtextanalyse untersuchst du auch, mit welchen sprachlichen Mitteln der Verfasser seine Leser beeinflussen will.',
        answer: true,
        explain: 'Neben Inhalt und Argumentation gehört die sprachliche Gestaltung mit ihrer Wirkung in den Hauptteil, z. B. wertende Wörter oder rhetorische Fragen.',
      },
      {
        type: 'mc',
        q: 'Was gehört in die Einleitung einer Sachtextanalyse?',
        options: ['Eine ausführliche Untersuchung der Stilmittel', 'Die eigene Stellungnahme zum Thema', 'Eine Liste aller Schlüsselwörter', 'Textsorte, Autor, Titel, Quelle, Datum, Thema und Kernaussage'],
        answer: 3,
        explain: 'Die Einleitung informiert knapp über den Text und seine Kernaussage. Stilmittel gehören in den Hauptteil, die Stellungnahme in den Schluss.',
      },
    ],
  },

  // ───────────────────────────── 4 ─────────────────────────────
  {
    id: 'de-physiker',
    title: 'Dürrenmatt: „Die Physiker“',
    short: 'Du lernst Handlung, Figuren und Grundgedanken von Dürrenmatts Komödie über die Verantwortung der Wissenschaft kennen.',
    sheet: {
      overview: {
        text: 'In Friedrich Dürrenmatts Komödie verstecken sich drei Physiker in einer Irrenanstalt. Der geniale Möbius will die Welt vor seinen gefährlichen Entdeckungen schützen, doch am Ende gerät sein Wissen ausgerechnet in die Hände der wahnsinnigen Anstaltsleiterin. Das Stück fragt, ob Wissenschaftler die Folgen ihres Wissens kontrollieren können.',
        merksatz: 'Eine Geschichte ist erst zu Ende gedacht, wenn sie die **schlimmstmögliche Wendung** genommen hat – und was alle angeht, können nur alle lösen.',
      },
      mustKnow: [
        '**Eckdaten:** Friedrich Dürrenmatt (Schweizer Autor), „Die Physiker“, Komödie in zwei Akten, Uraufführung 1962 in Zürich. Schauplatz ist der Salon des Privatsanatoriums „Les Cerisiers“; Ort, Zeit und Handlung bilden wie im klassischen Drama eine Einheit.',
        '**Inhalt in Kürze:** Drei Physiker leben als Patienten in der Anstalt, jeder hat seine Krankenschwester getötet. Inspektor Voß ermittelt, kann aber niemanden verhaften. „Newton“ und „Einstein“ entpuppen sich als Geheimagenten, die Möbius’ Wissen wollen. Möbius überzeugt sie, freiwillig zu bleiben – doch die Ärztin hat seine Aufzeichnungen längst kopiert.',
        '**Möbius:** genialer Physiker, der die Weltformel bzw. ein System aller möglichen Erfindungen gefunden hat. Er gibt vor, König Salomo erscheine ihm, verstößt seine Familie und tötet Schwester Monika, um sein Versteck zu sichern.',
        '**Newton und Einstein:** Herbert Georg Beutler („Newton“) ist in Wahrheit der Physiker Alec Jasper Kilton, Ernst Heinrich Ernesti („Einstein“) ist Joseph Eisler. Beide arbeiten für rivalisierende Geheimdienste aus West und Ost – Wissenschaft im Dienst der Machtblöcke des Kalten Krieges.',
        '**Mathilde von Zahnd:** bucklige Leiterin des Sanatoriums aus einer mächtigen Familie. Sie hat die Schwestern gezielt eingesetzt, Möbius’ Manuskripte kopiert und einen Weltkonzern aufgebaut. Die eigentlich Wahnsinnige hält am Ende alle Macht in Händen.',
        '**Verantwortung der Wissenschaft:** Erkenntnisse lassen sich nicht zurücknehmen, und ein Einzelner kann ihre Folgen nicht allein kontrollieren. Nach Dürrenmatt geht der Inhalt der Physik die Physiker an, ihre Auswirkungen aber alle Menschen.',
        '**Die 21 Punkte zu den Physikern:** Dürrenmatts Anhang zum Stück. Kerngedanken: Die schlimmstmögliche Wendung tritt durch Zufall ein und trifft planmäßig handelnde Menschen am härtesten; sie erreichen das Gegenteil ihres Ziels. Eine solche Geschichte ist grotesk, aber nicht absurd, sondern **paradox**. „Was alle angeht, können nur alle lösen“ (Punkt 17).',
        '**Komödie und Groteske:** Für Dürrenmatt passt in eine unüberschaubare, anonyme Welt keine Tragödie mehr, nur noch die Komödie. **Grotesk** ist die Verbindung von Komischem und Grauenhaftem, z. B. Morde in einer gemütlichen Villa und ein Inspektor, der froh ist, niemanden verhaften zu müssen.',
      ],
      example: {
        task: 'Erkläre an „Die Physiker“, was Dürrenmatt mit der schlimmstmöglichen Wendung meint.',
        steps: [
          'Schritt 1 – Plan benennen: Möbius will die Menschheit schützen, indem er sich als Verrückter tarnt, seine Manuskripte verbrennt und für immer in der Anstalt bleibt.',
          'Schritt 2 – Wendung zeigen: Die Ärztin hat die Aufzeichnungen längst kopiert und nutzt sie für ihren Weltkonzern; die Physiker sind nun ihre Gefangenen.',
          'Schritt 3 – Bezug zu den 21 Punkten: Der Zufall trifft den planmäßig Handelnden – Möbius sucht ausgerechnet bei einer machtgierigen Irren Zuflucht und erreicht das Gegenteil seines Ziels.',
          'Schritt 4 – Paradoxie herausarbeiten: Das Versteck, das die Welt retten sollte, wird zur Falle; die vermeintlich Verrückten handeln vernünftig, die Ärztin ist wahnsinnig.',
          'Schritt 5 – Thema anschließen: Ein Einzelner kann die Verantwortung für Wissen, das alle betrifft, nicht allein tragen.',
        ],
        result: 'Die schlimmstmögliche Wendung ist erreicht, weil Möbius’ sorgfältig geplante Flucht genau das herbeiführt, was er verhindern wollte: Sein Wissen gerät in die Hände einer machtgierigen Wahnsinnigen. Damit stützt das Stück Dürrenmatts These, dass nur alle gemeinsam lösen können, was alle angeht.',
      },
      traps: [
        '**Die Physiker für wahnsinnig halten:** Möbius, „Newton“ und „Einstein“ spielen den Wahnsinn nur. Wirklich wahnsinnig ist am Ende die Ärztin.',
        '**Komödie gleich lustig:** Dürrenmatts Komödie ist grotesk; das Lachen bleibt im Hals stecken, und das Ende ist düster.',
        '**Möbius als reinen Helden sehen:** Er handelt verantwortungsbewusst, opfert dafür aber seine Familie und Schwester Monika. Sein Plan scheitert, seine Moral ist widersprüchlich.',
        '**Grotesk und absurd verwechseln:** Nach Dürrenmatt ist die Geschichte grotesk und paradox, aber gerade **nicht** sinnlos (absurd).',
      ],
      checklist: [
        'Ich kann den Inhalt in fünf Sätzen wiedergeben, einschließlich der Schlusswendung.',
        'Ich kenne die wahren Identitäten von „Newton“ und „Einstein“ und die Rolle der Ärztin.',
        'Ich kann schlimmstmögliche Wendung, Paradoxie und Groteske am Stück erklären.',
        'Ich kann das Thema Verantwortung der Wissenschaft mit den 21 Punkten verknüpfen.',
      ],
    },
    quiz: [
      {
        type: 'mc',
        q: 'Warum lebt Möbius im Sanatorium?',
        options: ['Er ist tatsächlich schwer geisteskrank.', 'Ein Geheimdienst hat ihn dort eingesperrt.', 'Er spielt den Verrückten, um seine gefährlichen Entdeckungen vor der Welt zu verbergen.', 'Er will dort ungestört für einen Konzern forschen.'],
        answer: 2,
        explain: 'Möbius gibt vor, König Salomo erscheine ihm. So gilt er als verrückt, und niemand nimmt seine Entdeckungen ernst – die Menschheit soll vor ihnen geschützt werden.',
      },
      {
        type: 'tf',
        q: 'Am Ende hat Mathilde von Zahnd Möbius’ Aufzeichnungen kopiert und will damit die Welt beherrschen.',
        answer: true,
        explain: 'Das ist die schlimmstmögliche Wendung: Ausgerechnet die wahnsinnige Ärztin besitzt nun das gefährliche Wissen, die Physiker sind ihre Gefangenen.',
      },
      {
        type: 'order',
        q: 'Bringe die Handlung in die richtige Reihenfolge.',
        items: ['Inspektor Voß ermittelt im Mordfall Schwester Irene', 'Möbius verabschiedet sich von seiner früheren Frau und seinen Söhnen', 'Möbius tötet Schwester Monika', '„Newton“ und „Einstein“ geben sich als Geheimagenten zu erkennen', 'Die drei Physiker beschließen, in der Anstalt zu bleiben', 'Die Ärztin enthüllt ihren Plan zur Weltherrschaft'],
        explain: 'Der erste Akt endet mit dem Mord an Monika. Im zweiten Akt folgen die Enttarnung der Agenten, Möbius’ Überzeugungsarbeit und schließlich die Enthüllung der Ärztin.',
      },
      {
        type: 'mc',
        q: 'Was bedeutet „grotesk“ im Sinne Dürrenmatts?',
        options: ['Eine Handlung ohne jeden Sinn', 'Die Verbindung von Komischem und Grauenhaftem, die Unbehagen auslöst', 'Ein Drama mit glücklichem Ende', 'Eine streng realistische Darstellung des Alltags'],
        answer: 1,
        explain: 'Das Groteske vermischt Lachen und Schrecken. Sinnlos (absurd) ist die Geschichte nach Dürrenmatt gerade nicht, sondern paradox.',
      },
      {
        type: 'tf',
        q: 'Laut den 21 Punkten kann ein Einzelner ein Problem, das alle angeht, für sich allein lösen.',
        answer: false,
        explain: 'Dürrenmatt betont das Gegenteil: Jeder Versuch eines Einzelnen, allein zu lösen, was alle angeht, muss scheitern – genau wie Möbius’ Plan.',
      },
      {
        type: 'mc',
        q: 'Wer verbirgt sich hinter dem Patienten „Einstein“?',
        options: ['Alec Jasper Kilton, Agent eines westlichen Geheimdienstes', 'Inspektor Richard Voß', 'Johann Wilhelm Möbius', 'Joseph Eisler, Physiker und Agent eines östlichen Geheimdienstes'],
        answer: 3,
        explain: '„Einstein“ (Ernst Heinrich Ernesti) ist Joseph Eisler. Alec Jasper Kilton verbirgt sich hinter „Newton“ (Herbert Georg Beutler).',
      },
    ],
  },

  // ───────────────────────────── 5 ─────────────────────────────
  {
    id: 'de-eroerterung',
    title: 'Erörterung',
    short: 'Du lernst, eine Streitfrage linear oder dialektisch zu erörtern und mit vollständigen Argumenten zu einem begründeten Urteil zu kommen.',
    sheet: {
      overview: {
        text: 'In einer Erörterung setzt du dich schriftlich und sachlich mit einer Frage oder These auseinander. Bei der **linearen** Erörterung untersuchst du eine Seite, bei der **dialektischen** wägst du Pro und Kontra gegeneinander ab. Am Ende steht immer ein begründetes Urteil.',
        merksatz: 'Ein Argument überzeugt erst mit **These + Begründung + Beispiel** – und der Schluss endet mit einer begründeten Stellungnahme.',
      },
      mustKnow: [
        '**Lineare (steigernde) Erörterung:** behandelt nur eine Seite, typisch bei Ergänzungsfragen („Warum …?“, „Welche Folgen …?“). Die Argumente werden vom schwächsten zum stärksten angeordnet.',
        '**Dialektische (Pro-und-Kontra-)Erörterung:** typisch bei Entscheidungsfragen („Sollte …?“). Beide Seiten werden dargestellt und gewichtet, bevor du urteilst.',
        '**Sanduhr- und Pingpong-Prinzip:** Sanduhr = erst die Gegenseite vom stärksten zum schwächsten Argument, dann die eigene Seite vom schwächsten zum stärksten. Pingpong = Pro und Kontra wechseln sich Punkt für Punkt ab.',
        '**Argument:** These (Behauptung) + Begründung (weil …) + Beispiel oder Beleg (Fakten, Statistik, Expertenaussage, Erfahrung). Ein kurzer Rückbezug auf die Leitfrage rundet es ab.',
        '**Einleitung:** zum Thema hinführen (aktueller Anlass, Zahl, Begriffsklärung, Alltagserfahrung) und mit der Leitfrage enden. Hier werden noch keine Argumente genannt.',
        '**Überleitungen:** verbinden die Argumente und zeigen ihre Gewichtung, z. B. „Darüber hinaus …“, „Noch schwerer wiegt …“, „Dem steht jedoch entgegen, dass …“, „Demgegenüber …“.',
        '**Schluss mit Stellungnahme:** Ergebnis der Abwägung zusammenfassen, eine eigene begründete Position beziehen (auch ein Kompromiss ist möglich) und ggf. einen Ausblick oder Lösungsvorschlag geben – keine neuen Argumente.',
        '**Vorarbeit:** Fragestellung analysieren, Stoff sammeln (Brainstorming, Mindmap), Argumente prüfen und gewichten, Gliederung erstellen – erst dann ausformulieren. Stil: sachlich, im Präsens, ohne Umgangssprache.',
      ],
      example: {
        task: 'Erörtere dialektisch: Sollte Bargeld in Deutschland abgeschafft werden?',
        steps: [
          'Schritt 1 – Fragestellung analysieren: Entscheidungsfrage, also dialektische Erörterung. Schlüsselbegriff: „abschaffen“ heißt, alle Zahlungen laufen nur noch digital.',
          'Schritt 2 – Stoff sammeln: Pro (bequem und schnell, erschwert Schwarzarbeit und Geldwäsche, spart Handel und Banken Kosten) – Kontra (Datenschutz, Abhängigkeit von Technik bei Stromausfall oder Cyberangriff, Ausgrenzung älterer Menschen, Bargeld hilft beim Einteilen des Budgets).',
          'Schritt 3 – Gewichten und Sanduhr anlegen: Du lehnst die Abschaffung ab, also beginnst du mit dem stärksten Pro-Argument und endest mit deinem stärksten Kontra-Argument.',
          'Schritt 4 – Ein Argument ausformulieren: These: Ohne Bargeld wird jede Zahlung nachvollziehbar. Begründung: Jede digitale Zahlung hinterlässt Daten. Beispiel: Zahlungsdienstleister könnten erfassen, wann jemand Medikamente oder Alkohol kauft.',
          'Schritt 5 – Schluss schreiben: Abwägung zusammenfassen und Stellung beziehen, z. B. Bargeld als Wahlfreiheit erhalten, digitales Bezahlen aber weiter ausbauen.',
        ],
        result: 'Gliederung: Einleitung mit Anlass (immer mehr Kartenzahlungen) und Leitfrage → Pro-Argumente vom stärksten zum schwächsten → Überleitung („Dem stehen jedoch gewichtige Bedenken gegenüber.“) → Kontra-Argumente vom schwächsten zum stärksten → Schluss mit begründeter Stellungnahme.',
      },
      traps: [
        '**Behauptung ohne Begründung:** „Bargeld ist veraltet.“ ist nur eine These – erst mit Begründung und Beispiel wird daraus ein Argument.',
        '**Stärkstes Argument verschenken:** Beim Sanduhr-Prinzip steht dein stärkstes Argument direkt vor dem Schluss, damit es nachwirkt.',
        '**Neue Argumente im Schluss:** Der Schluss bündelt und urteilt; neue Gesichtspunkte gehören in den Hauptteil.',
        '**Urteil passt nicht zur Abwägung:** Deine Stellungnahme muss sich logisch aus dem Hauptteil ergeben.',
        '**Umgangssprache und ständiges „ich finde“:** Im Hauptteil sachlich argumentieren, die persönliche Position im Schluss klar machen.',
      ],
      checklist: [
        'Erörterungsart passt zur Fragestellung (Ergänzungsfrage → linear, Entscheidungsfrage → dialektisch).',
        'Einleitung führt zum Thema hin und endet mit der Leitfrage.',
        'Jedes Argument hat These, Begründung und Beispiel.',
        'Argumente sind gewichtet und durch Überleitungen verbunden.',
        'Schluss fasst zusammen und enthält eine begründete Stellungnahme.',
      ],
    },
    quiz: [
      {
        type: 'mc',
        q: 'Welche Fragestellung verlangt eine dialektische Erörterung?',
        options: ['Welche Ursachen hat der Fachkräftemangel?', 'Sollten Geschäfte auch sonntags öffnen dürfen?', 'Wie kann man im Haushalt Energie sparen?', 'Warum ist eine Berufsausbildung wichtig?'],
        answer: 1,
        explain: 'Nur die Entscheidungsfrage („Sollten …?“) lässt sich mit Ja oder Nein beantworten und verlangt das Abwägen von Pro und Kontra. Die anderen sind Ergänzungsfragen für eine lineare Erörterung.',
      },
      {
        type: 'order',
        q: 'Bringe die Bestandteile eines vollständigen Arguments in die richtige Reihenfolge.',
        items: ['These', 'Begründung', 'Beispiel oder Beleg', 'Rückbezug auf die Leitfrage'],
        explain: 'Zuerst die Behauptung, dann der Grund, dann der anschauliche Beleg. Der Rückbezug zeigt, was das Argument für die Leitfrage bedeutet.',
      },
      {
        type: 'tf',
        q: 'Beim Sanduhr-Prinzip steht das stärkste Argument der eigenen Position am Ende des Hauptteils.',
        answer: true,
        explain: 'Die Gegenseite wird vom stärksten zum schwächsten Argument abgebaut, die eigene Seite vom schwächsten zum stärksten aufgebaut. So wirkt das beste Argument bis in den Schluss nach.',
      },
      {
        type: 'mc',
        q: 'Welche Formulierung leitet am besten zur Gegenseite über?',
        options: ['Außerdem ist zu sagen, dass …', 'Ein weiteres Beispiel dafür ist …', 'Zusammenfassend lässt sich sagen …', 'Dem steht jedoch entgegen, dass …'],
        answer: 3,
        explain: '„Dem steht jedoch entgegen“ markiert den Wechsel der Position. „Außerdem“ und „ein weiteres Beispiel“ ergänzen dieselbe Seite, „zusammenfassend“ leitet den Schluss ein.',
      },
      {
        type: 'tf',
        q: 'Im Schluss einer Erörterung solltest du noch ein neues, besonders starkes Argument einführen.',
        answer: false,
        explain: 'Der Schluss fasst die Abwägung zusammen und enthält die Stellungnahme. Neue Argumente gehören in den Hauptteil.',
      },
      {
        type: 'order',
        q: 'Bringe die Arbeitsschritte beim Schreiben einer Erörterung in die richtige Reihenfolge.',
        items: ['Fragestellung analysieren', 'Stoff sammeln', 'Argumente gewichten und gliedern', 'Erörterung ausformulieren', 'Text überarbeiten'],
        explain: 'Erst klären, was gefragt ist, dann Ideen sammeln und ordnen. Ausformuliert wird erst nach der Gliederung, zum Schluss wird der Text überarbeitet.',
      },
    ],
  },

  // ───────────────────────────── 6 ─────────────────────────────
  {
    id: 'de-sprache',
    title: 'das/dass & richtig zitieren',
    short: 'Du lernst, das und dass sicher zu unterscheiden und Zitate mit korrekten Belegen in deine Texte einzubauen.',
    sheet: {
      overview: {
        text: '**das** ist Artikel oder Pronomen, **dass** ist eine Konjunktion, die einen Nebensatz einleitet – die Ersatzprobe entscheidet. Beim Zitieren übernimmst du fremde Worte wörtlich in Anführungszeichen oder gibst sie sinngemäß wieder und belegst die Stelle immer genau, z. B. mit (V. 3) oder (Z. 12).',
        merksatz: 'Kannst du **dieses, jenes oder welches** einsetzen, schreibst du **das**, sonst **dass**. Jedes Zitat braucht einen Beleg.',
      },
      mustKnow: [
        '**das als Artikel:** steht vor einem Nomen im Neutrum: **das** Angebot, **das** Protokoll. Ersatzprobe: **dieses** Angebot.',
        '**das als Relativpronomen:** leitet einen Relativsatz ein und bezieht sich auf ein Nomen im Neutrum: Das Formular, **das** (welches) du ausgefüllt hast, ist vollständig. Vor dem Relativsatz steht ein Komma.',
        '**das als Demonstrativpronomen:** weist auf etwas hin: **Das** (dieses) ist genau die Lösung, die wir brauchen.',
        '**dass als Konjunktion:** leitet einen Nebensatz ein, oft nach Verben des Sagens, Denkens oder Hoffens: Wir hoffen, **dass** die Lieferung heute ankommt. Die Ersatzprobe mit welches ergibt hier keinen Sinn. Auch in sodass, ohne dass, anstatt dass.',
        '**Direktes Zitat:** exakter Wortlaut in Anführungszeichen „…“, der Beleg folgt direkt dahinter: „Ist Ruh“ (V. 2). Ein Zitat im Zitat steht in einfachen Anführungszeichen ‚…‘.',
        '**Auslassung und Anpassung:** Weggelassene Wörter kennzeichnest du mit […]; grammatische Anpassungen stehen in eckigen Klammern, z. B. sein „frisch[er]“ Mut. Der Sinn des Originals darf sich nicht verändern.',
        '**Indirektes Zitat:** Gedanke in eigenen Worten, ohne Anführungszeichen, Beleg mit **vgl.**: Die Seele breitet ihre Flügel aus (vgl. V. 9–10).',
        '**Belegangaben:** (V. 3) = Vers im Gedicht, (Z. 12) = Zeile im Sachtext oder Prosatext, (S. 214) = Seite; f. = die folgende Stelle mit, ff. = mehrere folgende. Versgrenzen im Zitat markierst du mit /: „Über allen Gipfeln / Ist Ruh“ (V. 1 f.).',
      ],
      example: {
        task: 'Setze das oder dass ein: „Die Chefin betont, ___ das Angebot, ___ gestern kam, noch geprüft wird.“ Baue danach Vers 2 aus „Wandrers Nachtlied“ („Ist Ruh“) korrekt in einen eigenen Satz ein.',
        steps: [
          'Schritt 1 – Erste Lücke: Die Ersatzprobe „welches das Angebot …“ ergibt keinen Sinn; die Lücke leitet nach „betont“ einen Inhaltssatz ein → **dass**.',
          'Schritt 2 – Zweite Lücke: „das Angebot, welches gestern kam“ funktioniert; es ist ein Relativpronomen zu „Angebot“ (Neutrum) → **das**.',
          'Schritt 3 – Zitat auswählen: nur die Worte übernehmen, die du für deine Aussage brauchst, hier „Ist Ruh“.',
          'Schritt 4 – Zitat einbauen: Satz so bauen, dass das Zitat grammatisch passt, Anführungszeichen setzen, Beleg in Klammern anfügen, den Satzpunkt erst nach der Klammer setzen.',
        ],
        result: 'Die Chefin betont, **dass** das Angebot, **das** gestern kam, noch geprüft wird. – Mit der knappen Feststellung „Ist Ruh“ (V. 2) hebt der Sprecher durch die Kürze des Verses die vollkommene Stille hervor.',
      },
      traps: [
        '**Komma vergessen:** Vor dass und vor dem relativen das steht ein Komma, weil ein Nebensatz beginnt.',
        '**Nach einem Komma immer dass:** Falsch – in „Das Paket, das gestern kam …“ folgt auf das Komma ein Relativpronomen, also das.',
        '**Zitat ohne Beleg:** Jedes direkte und indirekte Zitat braucht eine Stellenangabe, sonst ist es nicht überprüfbar.',
        '**Zitat verfälschen:** Wortlaut, Schreibweise und Zeichensetzung des Originals bleiben erhalten; Änderungen nur in eckigen Klammern.',
        '**Uneinheitlich belegen:** Entscheide dich für eine Methode (Beleg in Klammern nach der Harvard-Methode oder Fußnote) und bleib in der ganzen Arbeit dabei.',
      ],
      checklist: [
        'Ersatzprobe mit dieses, jenes oder welches gemacht?',
        'Komma vor dass und vor dem Relativpronomen das gesetzt?',
        'Direkte Zitate wörtlich, in „…“ und mit Beleg (V. …) oder (Z. …)?',
        'Auslassungen mit […] und Paraphrasen mit vgl. gekennzeichnet?',
      ],
    },
    quiz: [
      {
        type: 'mc',
        q: 'Welche Lösung ist richtig? „Wir gehen davon aus, ___ ___ Ersatzteil pünktlich eintrifft.“',
        options: ['das – dass', 'dass – das', 'das – das', 'dass – dass'],
        answer: 1,
        explain: 'Die erste Lücke leitet einen Nebensatz ein (Konjunktion dass). Die zweite ist ein Artikel vor „Ersatzteil“: dieses Ersatzteil, also das.',
      },
      {
        type: 'tf',
        q: 'Im Satz „Das Zertifikat, das die Qualität bestätigt, liegt vor.“ ist das zweite „das“ ein Relativpronomen.',
        answer: true,
        explain: 'Es leitet einen Relativsatz ein und bezieht sich auf „Zertifikat“. Probe: das Zertifikat, welches die Qualität bestätigt.',
      },
      {
        type: 'mc',
        q: 'Wie belegst du ein wörtliches Zitat aus Zeile 12 eines Sachtextes korrekt?',
        options: ['„…“ (V. 12)', '„…“ (S. 12 ff.)', '„…“ (vgl. 12)', '„…“ (Z. 12)'],
        answer: 3,
        explain: 'Bei Sachtexten und Prosa gibst du Zeilen an (Z.), bei Gedichten Verse (V.). „vgl.“ steht nur bei sinngemäßen Wiedergaben.',
      },
      {
        type: 'order',
        q: 'Bringe die Schritte zum Einbauen eines Zitats in die richtige Reihenfolge.',
        items: ['Passende Textstelle auswählen', 'Wortlaut exakt übernehmen und ggf. mit […] kürzen', 'Zitat grammatisch in den eigenen Satz einbauen und in Anführungszeichen setzen', 'Stellenangabe in Klammern ergänzen', 'Zitat für die eigene Deutung erklären'],
        explain: 'Ein Zitat ist nur ein Beleg. Erst wenn du erklärst, was es für deine Aussage zeigt, wird es zur Analyse.',
      },
      {
        type: 'tf',
        q: 'Wenn du einen Gedanken in eigenen Worten wiedergibst, brauchst du keine Stellenangabe.',
        answer: false,
        explain: 'Auch indirekte Zitate werden belegt, und zwar mit vgl., z. B. (vgl. Z. 5–7).',
      },
      {
        type: 'mc',
        q: 'Was bedeutet […] in einem Zitat?',
        options: ['Hier wurden Wörter des Originals ausgelassen.', 'Hier beginnt ein neuer Vers.', 'Hier hat der Autor einen Fehler gemacht.', 'Hier folgt ein Zitat im Zitat.'],
        answer: 0,
        explain: 'Die eckigen Klammern mit drei Punkten kennzeichnen eine Auslassung. Versgrenzen markierst du mit /, ein Zitat im Zitat mit einfachen Anführungszeichen.',
      },
    ],
  },
];
