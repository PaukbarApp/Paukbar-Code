// Biologie – Fachoberschule Wirtschaft Klasse 12 (Niedersachsen)
// Ausgerichtet an den Unterrichtsmaterialien (Organisationsebenen, Feinaufbau der Zelle,
// Minifabrik, Energieversorger, Zellkern und DNA). Alle Texte selbst formuliert.

export const TOPICS = [
  // ───────────────────────────── 1 ─────────────────────────────
  {
    id: 'bi-ebenen',
    title: 'Organisationsebenen der Biologie',
    short: 'Vom Atom bis zum Ökosystem: Du lernst, wie Lebewesen Stufe für Stufe aufgebaut sind.',
    sheet: {
      overview: {
        text: 'Lebewesen sind hierarchisch aufgebaut: Kleine Bausteine schließen sich zu immer größeren und komplexeren Einheiten zusammen. Mit jeder Stufe nach oben entstehen **neue Eigenschaften**, die keines der Einzelteile für sich allein besitzt. So ist erst die Zelle lebendig, ihre Moleküle allein sind es nicht.',
        merksatz: 'Die **Zelle** ist die kleinste lebende Einheit: Darunter gibt es nur Bausteine, darüber arbeiten viele Zellen zusammen.',
      },
      mustKnow: [
        'Reihenfolge von klein nach groß: **Atom → Molekül → Makromolekül → Organell → Zelle → Gewebe → Organ → Organsystem → Organismus → Lebensgemeinschaft → Ökosystem**.',
        '**Atome** (aus Protonen, Neutronen und Elektronen) verbinden sich zu **Molekülen**, z. B. Wasser oder Aminosäuren. **Makromoleküle** sind riesige Moleküle wie Proteine oder DNA; sie bilden größere Strukturen wie Membranen.',
        '**Organellen** sind abgegrenzte Arbeitsbereiche in der Zelle, z. B. Mitochondrium oder Zellkern. Erst die **Zelle** als Ganzes ist ein lebendes System.',
        '**Gewebe** = Verband vieler gleichartiger Zellen mit gemeinsamer Aufgabe (z. B. Muskelgewebe). **Organ** = aus mehreren Gewebearten aufgebaut, übernimmt eine bestimmte Lebensfunktion (z. B. Herz, Niere, Muskel).',
        '**Organsystem** = mehrere Organe arbeiten an einer Aufgabe zusammen, z. B. das Verdauungssystem aus Speiseröhre, Magen und Darm. Im **Organismus** (dem ganzen Lebewesen) sind alle Organsysteme aufeinander abgestimmt.',
        '**Lebensgemeinschaft** (Biozönose) = alle Lebewesen verschiedener Arten in einem Gebiet. **Ökosystem** = Lebensgemeinschaft **plus** ihr Lebensraum (Biotop) mit Boden, Wasser, Licht und Klima.',
        'Neue Eigenschaften je Ebene (Fachwort: **Emergenz**): Ein Herz kann Blut pumpen, eine einzelne Herzmuskelzelle kann sich nur zusammenziehen.',
        'Manche Lehrbücher ergänzen die **Population** (alle Lebewesen **einer** Art in einem Gebiet, zwischen Organismus und Lebensgemeinschaft) und die **Biosphäre** (alle Ökosysteme der Erde) als oberste Ebene.',
      ],
      example: {
        task: 'Ordne die Begriffe Herz, Protein, Mensch, Herzmuskelgewebe, Mitochondrium, Herz-Kreislauf-System und Herzmuskelzelle der passenden Organisationsebene zu und bringe sie in die Reihenfolge von klein nach groß.',
        steps: [
          'Schritt 1: Zu jedem Begriff die Ebene bestimmen: Protein = Makromolekül, Mitochondrium = Organell, Herzmuskelzelle = Zelle, Herzmuskelgewebe = Gewebe, Herz = Organ, Herz-Kreislauf-System = Organsystem, Mensch = Organismus.',
          'Schritt 2: Mit „besteht aus“ prüfen: Das Gewebe besteht aus vielen gleichartigen Zellen, das Herz aus mehreren Geweben (z. B. Muskel-, Binde- und Nervengewebe).',
          'Schritt 3: Von klein nach groß sortieren und mit Pfeilen verbinden.',
          'Schritt 4: Eine neue Eigenschaft benennen, z. B. erst das Organ Herz kann Blut durch den Körper pumpen.',
        ],
        result: 'Protein → Mitochondrium → Herzmuskelzelle → Herzmuskelgewebe → Herz → Herz-Kreislauf-System → Mensch.',
      },
      traps: [
        '**Gewebe und Organ verwechseln**: Ein Gewebe besteht aus gleichartigen Zellen, ein Organ aus mehreren verschiedenen Geweben.',
        '**Organell und Organ verwechseln**: Organellen liegen in der Zelle (Mitochondrium), Organe im Körper (Niere).',
        '**Lebensgemeinschaft = Ökosystem?** Nein: Erst die Lebensgemeinschaft zusammen mit ihrem Lebensraum ergibt das Ökosystem.',
        '**Moleküle sind nicht lebendig**: Leben beginnt erst auf der Ebene der Zelle.',
        '**Richtung beachten**: Die Abbildung im Unterricht läuft vom Organismus abwärts bis zum Molekül. Lies genau, ob „klein → groß“ oder „groß → klein“ verlangt ist.',
      ],
      checklist: [
        'Kann ich alle Ebenen vom Atom bis zum Ökosystem in der richtigen Reihenfolge aufzählen?',
        'Kann ich jede Ebene in einem Satz definieren und ein Beispiel nennen?',
        'Kann ich Gewebe, Organ und Organsystem sicher auseinanderhalten?',
        'Kann ich erklären, was „neue Eigenschaften auf jeder Ebene“ bedeutet?',
      ],
    },
    quiz: [
      {
        type: 'order',
        q: 'Ordne die Beispiele von klein nach groß.',
        items: ['Protein', 'Mitochondrium', 'Leberzelle', 'Lebergewebe', 'Leber', 'Verdauungssystem'],
        explain: 'Protein = Makromolekül, Mitochondrium = Organell, dann Zelle, Gewebe und Organ. Die Leber arbeitet mit Magen, Darm und weiteren Organen im Organsystem Verdauungssystem zusammen.',
      },
      {
        type: 'mc',
        q: 'Welche Ebene ist gemeint: „ein Verband vieler gleichartiger Zellen mit gemeinsamer Aufgabe“?',
        options: ['Organ', 'Gewebe', 'Organsystem', 'Organell'],
        answer: 1,
        explain: 'Ein **Gewebe** ist ein Zusammenschluss gleichartiger Zellen, die dieselbe Aufgabe erfüllen, z. B. Muskelgewebe. Ein Organ setzt sich dagegen aus mehreren verschiedenen Geweben zusammen.',
      },
      {
        type: 'tf',
        q: 'Ein Ökosystem umfasst nur die Lebewesen, die in einem Gebiet vorkommen.',
        answer: false,
        explain: 'Alle Lebewesen eines Gebiets bilden die **Lebensgemeinschaft**. Zum Ökosystem gehört zusätzlich ihr Lebensraum mit Boden, Wasser, Licht und Klima.',
      },
      {
        type: 'mc',
        q: 'Proteine und DNA sind riesige Moleküle aus vielen Bausteinen. Zu welcher Ebene gehören sie?',
        options: ['Atom', 'Organell', 'Zelle', 'Makromolekül'],
        answer: 3,
        explain: 'Sehr große Moleküle aus vielen verknüpften Bausteinen heißen **Makromoleküle**. Sie bauen z. B. Membranen auf, aus denen wiederum Organellen bestehen.',
      },
      {
        type: 'tf',
        q: 'Die Zelle ist die kleinste Organisationsebene, auf der Leben möglich ist.',
        answer: true,
        explain: 'Erst wenn alle Bestandteile einer Zelle zusammenarbeiten, entsteht Leben. Atome, Moleküle oder ein einzelnes Organell sind für sich allein nicht lebendig.',
      },
      {
        type: 'order',
        q: 'Ordne die oberen Ebenen von klein nach groß.',
        items: ['Organ', 'Organsystem', 'Organismus', 'Lebensgemeinschaft', 'Ökosystem'],
        explain: 'Mehrere Organe bilden ein Organsystem, alle Organsysteme zusammen den Organismus. Viele Organismen verschiedener Arten bilden eine Lebensgemeinschaft, die mit ihrem Lebensraum das Ökosystem ergibt.',
      },
    ],
  },

  // ───────────────────────────── 2 ─────────────────────────────
  {
    id: 'bi-zelle',
    title: 'Pflanzliche und tierische Zelle im Vergleich',
    short: 'Was alle Zellen gemeinsam haben, was nur Pflanzenzellen besitzen und warum die Zelle wie eine Minifabrik arbeitet.',
    sheet: {
      overview: {
        text: 'Pflanzliche und tierische Zellen haben denselben Grundbauplan: Zellmembran, Zellplasma, Zellkern und viele Organellen wie Mitochondrien, ER und Golgi-Apparat. Pflanzenzellen besitzen zusätzlich drei typische Strukturen: eine **Zellwand** aus Cellulose, eine große **Vakuole** und **Chloroplasten**.',
        merksatz: '**W**and, **V**akuole, **C**hloroplasten hat nur die Pflanzenzelle – Mitochondrien haben beide!',
      },
      mustKnow: [
        '**In beiden Zelltypen**: Zellmembran, Zellplasma (Cytoplasma), Zellkern, Ribosomen, Endoplasmatisches Retikulum (ER), Golgi-Apparat und **Mitochondrien**.',
        '**Nur in Pflanzenzellen**: **Zellwand** aus Cellulose (formstabil, schützt vor mechanischen und chemischen Schäden und vor eindringenden Mikroben), große **Vakuole** und **Chloroplasten** (hier läuft die Fotosynthese, grün durch Chlorophyll).',
        '**Vakuole**: großer, von einer Membran umschlossener Speicherraum für Nährstoffe, Reservestoffe und sogar Giftstoffe. Nimmt sie Wasser auf oder gibt es ab, ändert sich der Zellinnendruck, der **Turgor**.',
        '**Zellmembran**: grenzt jede Zelle nach außen ab und steuert den **Stoffaustausch** – Kanäle in der Membran lassen gezielt bestimmte Stoffe hinein und hinaus. Bei Pflanzen liegt sie innen an der Zellwand an.',
        '**Zellkern** (Nucleus): von einer Doppelmembran mit Poren umgeben, enthält die Chromosomen mit der Erbinformation und **steuert** den Zellbetrieb. **Zellplasma**: wässrige Grundsubstanz mit Mineralien und Nährstoffen, in der die Organellen liegen.',
        '**Minifabrik Zelle**: Zellkern = Steuerzentrale mit Bibliothek (DNA-Baupläne), Ribosomen = Proteinwerkstätten, ER = Produktionshalle und Transportnetz, Golgi-Apparat = Umschlag- und Versandstation (sortiert und adressiert), Mitochondrien = Kraftwerke, Lysosomen = Recyclinghof bzw. „Magen und Darm“ der Zelle, Zellmembran = Werkstor für Rohstoffe.',
        '**Mikroskop**: Im **Lichtmikroskop** erkennst du Zellwand, Zellkern, Chloroplasten und Vakuole. Den **Feinaufbau** (ER, Golgi-Apparat, Ribosomen, innerer Bau der Mitochondrien) zeigt erst das **Elektronenmikroskop** im Detail.',
      ],
      example: {
        task: 'Zwei Zellabbildungen sind gegeben. Entscheide, welche eine pflanzliche und welche eine tierische Zelle zeigt, und begründe mit drei Merkmalen.',
        steps: [
          'Schritt 1: Nach den drei Pflanzenmerkmalen suchen: dicke äußere Zellwand, große Vakuole, grüne Chloroplasten.',
          'Schritt 2: Gemeinsame Strukturen aussortieren: Zellmembran, Zellkern, Mitochondrien, ER, Golgi-Apparat und Ribosomen haben beide – damit kannst du nicht unterscheiden.',
          'Schritt 3: Zuordnen: Zelle mit Zellwand, Vakuole und Chloroplasten = pflanzlich; Zelle nur mit Zellmembran als Grenze und ohne Chloroplasten = tierisch.',
          'Schritt 4: Mit der Funktion begründen, z. B. Chloroplasten für die Fotosynthese, weil Pflanzen ihre Glucose selbst herstellen, Tiere sie dagegen mit der Nahrung aufnehmen.',
        ],
        result: 'Die Zelle mit Zellwand, großer Vakuole und Chloroplasten ist pflanzlich, die andere (nur Zellmembran, keine Chloroplasten, keine große Vakuole) ist tierisch.',
      },
      traps: [
        '**„Pflanzen haben keine Mitochondrien“** – falsch! Auch Pflanzenzellen betreiben Zellatmung und bilden ATP in ihren Mitochondrien.',
        '**Zellwand und Zellmembran verwechseln**: Jede Zelle hat eine Zellmembran. Die feste Zellwand aus Cellulose kommt nur bei Pflanzen außen dazu.',
        '**Nicht jede Pflanzenzelle ist grün**: Wurzelzellen haben z. B. keine Chloroplasten, weil dort kein Licht hinkommt. Zellwand und Vakuole zeigen trotzdem: Pflanzenzelle.',
        '**Zellkern ist nicht die Zelle**: Der Kern ist nur ein Bestandteil (die Steuerzentrale), nicht die ganze Zelle.',
        '**Minifabrik nur aufzählen** reicht nicht: Erkläre immer, **welche Funktion** des Organells zur jeweiligen Fabrikabteilung passt.',
      ],
      checklist: [
        'Kann ich die drei typischen Bestandteile der Pflanzenzelle nennen und ihre Funktion erklären?',
        'Kann ich eine Tabelle „Organell – Funktion – Vorkommen in Tier- und Pflanzenzelle“ ausfüllen?',
        'Kann ich eine Zellskizze beschriften und begründet als tierisch oder pflanzlich einordnen?',
        'Kann ich jedes Organell einer Abteilung der Minifabrik Zelle zuordnen und das begründen?',
      ],
    },
    quiz: [
      {
        type: 'mc',
        q: 'Welche Struktur besitzen **sowohl** tierische als auch pflanzliche Zellen?',
        options: ['Mitochondrien', 'Zellwand aus Cellulose', 'Chloroplasten', 'große Vakuole'],
        answer: 0,
        explain: 'Mitochondrien gewinnen in beiden Zelltypen durch Zellatmung ATP. Zellwand, große Vakuole und Chloroplasten sind typisch für Pflanzenzellen.',
      },
      {
        type: 'tf',
        q: 'Tierische Zellen werden von einer formstabilen Zellwand aus Cellulose umgeben.',
        answer: false,
        explain: 'Tierische Zellen werden nur von der Zellmembran begrenzt. Die Zellwand aus Cellulose gibt es zusätzlich bei Pflanzenzellen.',
      },
      {
        type: 'mc',
        q: 'Was regelt die Vakuole einer Pflanzenzelle durch Aufnahme und Abgabe von Wasser?',
        options: ['die Fotosynthese', 'die Bildung von ATP', 'den Zellinnendruck (Turgor)', 'die Herstellung von Proteinen'],
        answer: 2,
        explain: 'Nimmt die Vakuole Wasser auf, steigt der Druck auf die Zellwand (Turgor), und die Zelle wird prall. Fotosynthese läuft in den Chloroplasten, ATP entsteht in den Mitochondrien.',
      },
      {
        type: 'tf',
        q: 'In der Minifabrik Zelle ist der Zellkern die Steuerzentrale, weil er die DNA mit den Bauplänen für Proteine enthält.',
        answer: true,
        explain: 'Im Zellkern liegt die Erbinformation, quasi die Bibliothek der Fabrik. Von hier aus wird gesteuert, welche Proteine die Zelle herstellt.',
      },
      {
        type: 'order',
        q: 'Minifabrik: Bring den Weg eines Proteins, das aus der Zelle ausgeschleust wird, in die richtige Reihenfolge.',
        items: [
          'Eine Abschrift des Bauplans (mRNA) verlässt den Zellkern',
          'Ein Ribosom baut das Protein aus Aminosäuren',
          'Das ER bearbeitet das Protein und verpackt es in Bläschen',
          'Der Golgi-Apparat sortiert und adressiert das Protein',
          'Ein Transportbläschen verschmilzt mit der Zellmembran',
        ],
        explain: 'Der Bauplan wird im Kern abgeschrieben, am Ribosom wird das Protein gebaut und im ER weiterverarbeitet. Der Golgi-Apparat versieht es mit einer „Adresse“, ein Bläschen bringt es zur Zellmembran und nach draußen.',
      },
      {
        type: 'mc',
        q: 'Welche Abteilung der Minifabrik passt am besten zu den **Lysosomen**?',
        options: ['Kraftwerk', 'Steuerzentrale', 'Werkstor', 'Recyclinghof'],
        answer: 3,
        explain: 'Lysosomen sind Membranbläschen mit Verdauungsenzymen. Sie bauen Abfall und beschädigte Organellen ab und machen die Bausteine wieder nutzbar – wie ein Recyclinghof.',
      },
    ],
  },

  // ───────────────────────────── 3 ─────────────────────────────
  {
    id: 'bi-organellen',
    title: 'Zellorganellen: Mitochondrien und Chloroplasten',
    short: 'Was die Organellen leisten – vor allem, wie Chloroplasten Glucose aufbauen und Mitochondrien daraus ATP gewinnen.',
    sheet: {
      overview: {
        text: 'Organellen sind die Arbeitsbereiche der Zelle, jedes mit eigener Aufgabe. Die beiden **Energieversorger** arbeiten Hand in Hand: Im **Chloroplasten** wird mit Lichtenergie Glucose aufgebaut (Fotosynthese), im **Mitochondrium** wird Glucose mit Sauerstoff abgebaut und die Energie als **ATP** nutzbar gemacht (Zellatmung).',
        merksatz: '**Chloroplast baut auf, Mitochondrium baut ab**: Die Produkte der Fotosynthese (Glucose, O₂) sind die Ausgangsstoffe der Zellatmung – und umgekehrt.',
      },
      mustKnow: [
        'Weitere Organellen: **Ribosomen** stellen Proteine her (ohne Membran). **ER**: verzweigtes Membransystem für Transport und Herstellung von Proteinen und Lipiden; raues ER mit, glattes ER ohne Ribosomen. **Golgi-Apparat** (aus Dictyosomen, den Stapeln flacher Membranhohlräume): Proteine fertig umbauen, sortieren, in Bläschen ausschleusen. **Lysosomen**: bauen Abfall ab.',
        '**Mitochondrium – Bau**: stäbchenförmig, etwa 1–10 µm groß, **Doppelmembran**. Die innere Membran ist stark gefaltet (große Oberfläche). Zwischen den Membranen liegt der **Intermembranraum**, innen die **Matrix** mit Ribosomen und ringförmiger DNA.',
        '**Mitochondrium – Funktion**: **Zellatmung**. Das Mitochondrium „verbrennt“ Glucose (genauer: deren Abbauprodukte) mithilfe von Sauerstoff; übrig bleiben Kohlenstoffdioxid und Wasser. Die gewonnene Energie landet in **ATP** (Adenosintriphosphat), dem universellen Energieträger der Zelle.',
        '**Chloroplast – Bau**: linsenförmig, etwa 5–10 µm groß, **Doppelmembran**. Innen liegt die Grundsubstanz **Stroma**, durch die sich flache Membransäckchen ziehen, die **Thylakoide**. Wo mehrere Thylakoide wie Münzen aufeinanderliegen, spricht man von **Grana**. Auch hier: ringförmige DNA und Ribosomen.',
        '**Chloroplast – Funktion**: **Fotosynthese**. Das grüne **Chlorophyll** in den Thylakoidmembranen fängt Licht ein, im **Stroma** wird daraus mit CO₂ und Wasser Glucose aufgebaut; Sauerstoff wird frei.',
        'Gleichungen: Fotosynthese 6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂ (mit Lichtenergie). Zellatmung C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O + Energie (ATP).',
        '**Vorkommen und Gemeinsamkeiten**: Chloroplasten nur in Pflanzen- und Algenzellen (etwa 50–200 pro Blattzelle), Mitochondrien in Tier- **und** Pflanzenzellen (Leberzelle: über 1000). Beide haben Doppelmembran, eigene ringförmige DNA, eigene Ribosomen und vermehren sich durch **Zweiteilung**.',
        '**Concept-Map**: Begriffe (Substantive oder Adjektive) werden durch Pfeile verbunden, die mit einem **Verb** beschriftet sind, z. B. „Mitochondrium – bildet → ATP“. Anders als bei der Mind-Map wird jede Beziehung benannt; man liest meist von oben (allgemein) nach unten (konkret).',
      ],
      example: {
        task: 'Vergleiche Chloroplasten und Mitochondrien in einer Tabelle nach Vorkommen, Aufbau und Funktion und stelle die Gemeinsamkeiten heraus.',
        steps: [
          'Vorkommen: Chloroplasten nur in Pflanzen- und Algenzellen; Mitochondrien in fast allen Zellen von Tieren und Pflanzen.',
          'Aufbau: Chloroplast mit Stroma, Thylakoiden und Grana; Mitochondrium mit gefalteter Innenmembran, Matrix und Intermembranraum.',
          'Funktion: Chloroplast = Fotosynthese (Lichtenergie → chemische Energie in Glucose, O₂ wird frei); Mitochondrium = Zellatmung (Glucose + O₂ → CO₂ + H₂O, Energie wird als ATP gespeichert).',
          'Gemeinsamkeiten: Doppelmembran, eigene ringförmige DNA und Ribosomen, Vermehrung durch Zweiteilung, beide wandeln Energie um.',
        ],
        result: 'Chloroplasten speichern Lichtenergie in Glucose, Mitochondrien machen diese Energie als ATP für die Zelle nutzbar. Beide sind von einer Doppelmembran umgeben, besitzen eigene DNA und Ribosomen und teilen sich selbstständig.',
      },
      traps: [
        '**„Mitochondrien erzeugen Energie“** – genauer: Sie wandeln Energie um. Die chemische Energie der Glucose wird in ATP gespeichert.',
        '**Thylakoid, Grana, Stroma vermischen**: Thylakoide = Membransäckchen, Grana = Stapel aus Thylakoiden, Stroma = Grundsubstanz drumherum.',
        '**Matrix und Intermembranraum vertauschen**: Die Matrix liegt innerhalb der inneren Membran, der Intermembranraum zwischen äußerer und innerer Membran.',
        '**Fotosynthese und Zellatmung verdrehen**: Fotosynthese verbraucht CO₂ und gibt O₂ ab; Zellatmung verbraucht O₂ und gibt CO₂ ab.',
        '**Concept-Map ohne Verben** ist nur eine Begriffssammlung: Beschrifte jeden Pfeil einzeln und vermeide Überkreuzungen.',
      ],
      checklist: [
        'Kann ich Mitochondrium und Chloroplast skizzieren und vollständig beschriften?',
        'Kann ich die Gleichungen von Fotosynthese und Zellatmung aufschreiben und erklären?',
        'Kann ich die Vergleichstabelle (Vorkommen, Aufbau, Funktion) aus dem Kopf ausfüllen?',
        'Kann ich die Aufgaben von Ribosomen, ER, Golgi-Apparat und Lysosomen nennen?',
        'Kann ich eine Concept-Map mit beschrifteten Pfeilen zu den Energieversorgern erstellen?',
      ],
    },
    quiz: [
      {
        type: 'mc',
        q: 'Wie heißt die Grundsubstanz im Inneren eines Mitochondriums?',
        options: ['Stroma', 'Thylakoid', 'Matrix', 'Grana'],
        answer: 2,
        explain: 'Die **Matrix** liegt innerhalb der inneren Membran und enthält Ribosomen und DNA. Stroma, Thylakoide und Grana gehören zum Chloroplasten.',
      },
      {
        type: 'tf',
        q: 'Pflanzenzellen besitzen Chloroplasten statt Mitochondrien.',
        answer: false,
        explain: 'Pflanzenzellen haben **beides**: Chloroplasten für die Fotosynthese und Mitochondrien für die Zellatmung. Auch Pflanzen brauchen ATP, zum Beispiel nachts oder in Wurzelzellen ohne Licht.',
      },
      {
        type: 'order',
        q: 'Ordne die Schritte der Energieversorgung in einer Pflanze.',
        items: [
          'Chlorophyll in den Thylakoiden fängt Lichtenergie ein',
          'Im Stroma wird aus CO₂ und Wasser Glucose aufgebaut',
          'Im Mitochondrium wird Glucose mit Sauerstoff abgebaut',
          'Die frei werdende Energie wird in ATP gespeichert',
          'ATP liefert Energie, z. B. für den Stofftransport',
        ],
        explain: 'Der Chloroplast wandelt Lichtenergie in chemische Energie (Glucose) um. Das Mitochondrium baut Glucose wieder ab und speichert die Energie in ATP, das energieverbrauchende Vorgänge antreibt.',
      },
      {
        type: 'mc',
        q: 'Wie reagieren die Chloroplasten einer Blattzelle auf sehr starkes Licht?',
        options: [
          'Sie wandern an die Seitenwände der Zelle und weichen dem Licht aus',
          'Sie sammeln sich flach direkt unter der belichteten Zelloberfläche',
          'Sie werden abgebaut und später neu gebildet',
          'Sie wandern in den Zellkern, um geschützt zu sein',
        ],
        answer: 0,
        explain: 'Bei Starklicht schützen sich die Chloroplasten vor Schäden, indem sie an die Seitenwände ausweichen. Bei Schwachlicht ordnen sie sich dagegen flach an der Lichtseite an, um möglichst viel Licht einzufangen.',
      },
      {
        type: 'tf',
        q: 'Mitochondrien und Chloroplasten besitzen eigene, ringförmige DNA und eigene Ribosomen.',
        answer: true,
        explain: 'Mit dieser Ausstattung bauen beide einige ihrer Proteine selbst und teilen sich eigenständig (Zweiteilung). Die meisten Proteine müssen sie trotzdem aus dem Zellplasma importieren.',
      },
      {
        type: 'mc',
        q: 'Welche Verbindung ist ein korrekt aufgebauter Teil einer Concept-Map?',
        options: [
          'Mitochondrium → ATP (Pfeil ohne Beschriftung)',
          'Chloroplast – betreibt → Fotosynthese',
          'Zellatmung, Matrix, ATP (Begriffe ohne Verbindung)',
          'grün → Licht → Pflanze (Kette ohne Verben)',
        ],
        answer: 1,
        explain: 'In einer Concept-Map verbindet ein Pfeil zwei Begriffe und wird mit einem Verb beschriftet. Nur so wird klar, wie die Begriffe zusammenhängen.',
      },
    ],
  },

  // ───────────────────────────── 4 ─────────────────────────────
  {
    id: 'bi-dna',
    title: 'Zellkern und Aufbau der DNA',
    short: 'Wo die Erbinformation liegt und wie die DNA aus Nukleotiden zur Doppelhelix aufgebaut ist.',
    sheet: {
      overview: {
        text: 'Bei Eukaryoten liegt die Erbinformation im **Zellkern**: als DNA, die um Proteine gewickelt ist und als Chromatin oder in Chromosomen vorliegt. Die DNA besteht aus **Nukleotiden**. Zwei Stränge werden über **komplementäre Basenpaare** (A–T, G–C) zusammengehalten und sind zur **Doppelhelix** verdreht.',
        merksatz: 'Geländer außen (Zucker-Phosphat), Stufen innen (Basenpaare): **A–T** mit 2, **G–C** mit 3 Wasserstoffbrücken.',
      },
      mustKnow: [
        '**Bestandteile des Zellkerns**: **Kernhülle** (Doppelmembran), **Kernporen** (Stoffaustausch mit dem Zellplasma, z. B. verlässt die mRNA hier den Kern), **Chromatin** (DNA mit Proteinen) und das **Kernkörperchen** (Nucleolus).',
        '**Aufgaben des Zellkerns**: Erbinformation speichern (Bauplan des ganzen Organismus), die DNA schützen, den Zellstoffwechsel steuern, Stoffe über die Kernporen austauschen und die Erbinformation bei der Zellteilung an die Tochterzellen weitergeben.',
        '**Chromatin und Chromosom**: Chromatin ist die locker verteilte Arbeitsform aus DNA und Proteinen (**Histonen**). Vor der Zellteilung verdichtet es sich stark zu sichtbaren **Chromosomen**. Jedes Chromosom enthält ein langes DNA-Molekül (nach der Verdopplung zwei identische Kopien, die Chromatiden).',
        '**Prokaryoten** (Bakterien) haben keinen Zellkern: Ihre ringförmige DNA (Bakterienchromosom) schwimmt ohne Kernhülle im Zellplasma, oft zusätzlich kleine DNA-Ringe, die **Plasmide**. **Eukaryoten** (z. B. Pflanzen, Tiere) haben einen Zellkern.',
        '**DNA** = Desoxyribonukleinsäure, aufgebaut aus **Nukleotiden**. Ein Nukleotid = **Phosphat** + Zucker **Desoxyribose** + eine von vier **Basen**: Adenin (A), Thymin (T), Guanin (G), Cytosin (C).',
        '**Verknüpfung**: Die C-Atome der Desoxyribose sind von 1′ bis 5′ nummeriert. Die Base hängt am **1′-C-Atom**, das Phosphat am **5′-C-Atom**; am **3′-C-Atom** knüpft das folgende Nukleotid an. So entsteht ein Strang mit einem Zucker-Phosphat-Rückgrat.',
        '**Komplementäre Basenpaarung**: A paart immer mit T (**2 Wasserstoffbrücken**), G immer mit C (**3 Wasserstoffbrücken**), passend wie Schlüssel und Schloss. Immer liegt eine Purinbase (A, G: zwei Ringe) einer Pyrimidinbase (T, C: ein Ring) gegenüber. Daraus folgen die **Chargaff-Regeln**: Anteil A = Anteil T und Anteil G = Anteil C.',
        '**Doppelhelix** (Watson und Crick 1953, gestützt auf Röntgenbilder von Franklin und Wilkins sowie Befunde von Kossel und Chargaff): zwei gegenläufige Stränge, wie eine **Wendeltreppe** gewunden. Zucker und Phosphat liegen außen (gut wasserlöslich), die Basenpaare innen; etwa **10 Basenpaare** pro voller Drehung (360°).',
      ],
      example: {
        task: 'Ein DNA-Einzelstrang hat die Basenfolge A-G-C-T-T-A. Ermittle den komplementären Strang, gib an, wie viele Wasserstoffbrücken die beiden Stränge in diesem Abschnitt verbinden, und erkläre, warum in jeder DNA gleich viel Adenin wie Thymin vorkommt.',
        steps: [
          'Schritt 1: Paarungsregel anwenden: A paart mit T, G paart mit C.',
          'Schritt 2: Gegenstrang Base für Base ableiten: A-G-C-T-T-A wird zu T-C-G-A-A-T.',
          'Schritt 3: Wasserstoffbrücken zählen: 4 A–T-Paare × 2 = 8, 2 G–C-Paare × 3 = 6, zusammen 14.',
          'Schritt 4: Begründen: Jedem A steht im Doppelstrang genau ein T gegenüber (und jedem G ein C). Deshalb sind die Anteile gleich groß – das sind die Chargaff-Regeln.',
        ],
        result: 'Gegenstrang T-C-G-A-A-T, 14 Wasserstoffbrücken. A = T und G = C folgt direkt aus der komplementären Basenpaarung.',
      },
      traps: [
        '**Chromatin und Chromosom** sind dasselbe Material in zwei Zuständen: locker verteilt (Chromatin) oder stark verdichtet für die Zellteilung (Chromosom).',
        '**Ribose statt Desoxyribose**: Der Zucker der DNA ist die Desoxyribose (daher der Name). Ribose gehört zur RNA.',
        '**Basen außen?** Nein: Zucker und Phosphat bilden außen das Rückgrat, die Basen zeigen nach innen und paaren sich dort.',
        '**Chargaff falsch rechnen**: A = T und G = C, aber nicht A = G! Bei 30 % Adenin sind es 30 % Thymin und je 20 % Guanin und Cytosin.',
        '**Modell mit Wirklichkeit verwechseln**: Strickleiter und Wendeltreppe sind vereinfachte Modelle. Sie machen den Aufbau anschaulich, zeigen aber z. B. keine echten Größenverhältnisse und keine einzelnen Atome.',
      ],
      checklist: [
        'Kann ich die Bestandteile des Zellkerns beschriften und seine Aufgaben nennen?',
        'Kann ich ein Nukleotid skizzieren und die Verknüpfung über das 1′-, 3′- und 5′-C-Atom erklären?',
        'Kann ich zu einem DNA-Strang den komplementären Strang aufschreiben?',
        'Kann ich die Chargaff-Regeln mit der Basenpaarung begründen und damit Anteile berechnen?',
        'Kann ich das Doppelhelix-Modell beschreiben und sagen, wer es auf welcher Grundlage entwickelt hat?',
      ],
    },
    quiz: [
      {
        type: 'order',
        q: 'Ordne vom Ganzen zum kleinsten Baustein: Jede Struktur ist ein Bestandteil der vorherigen.',
        items: ['Zellkern', 'Chromosom', 'DNA-Doppelstrang', 'Nukleotid', 'Base'],
        explain: 'Der Zellkern enthält die Chromosomen, jedes Chromosom besteht aus einem stark verpackten DNA-Doppelstrang. Dieser ist aus Nukleotiden aufgebaut, und jedes Nukleotid enthält eine Base.',
      },
      {
        type: 'mc',
        q: 'Aus welchen drei Bestandteilen besteht ein Nukleotid der DNA?',
        options: ['Phosphat, Ribose, Aminosäure', 'Phosphat, Desoxyribose, Base', 'Protein, Zucker, Base', 'Desoxyribose, Histon, Phosphat'],
        answer: 1,
        explain: 'Ein DNA-Nukleotid besteht aus einer Phosphatgruppe, dem Zucker Desoxyribose und einer der vier Basen A, T, G oder C. Histone sind Proteine, um die die DNA gewickelt ist.',
      },
      {
        type: 'tf',
        q: 'Guanin und Cytosin sind über drei Wasserstoffbrücken verbunden, Adenin und Thymin über zwei.',
        answer: true,
        explain: 'Genau so: G–C hat drei, A–T zwei Wasserstoffbrücken. Deshalb passen nur diese Paare zueinander, ähnlich wie Schlüssel und Schloss.',
      },
      {
        type: 'mc',
        q: 'Eine DNA enthält 30 % Adenin. Wie hoch ist ihr Anteil an Guanin?',
        options: ['30 %', '70 %', '40 %', '20 %'],
        answer: 3,
        explain: 'Adenin = Thymin = 30 %, zusammen 60 %. Die restlichen 40 % teilen sich Guanin und Cytosin zu gleichen Teilen, also je 20 %.',
      },
      {
        type: 'tf',
        q: 'Im Wendeltreppenmodell der DNA liegen die Basen außen und bilden das Geländer.',
        answer: false,
        explain: 'Das Geländer (Rückgrat) bilden Zucker und Phosphat außen. Die Basen zeigen nach innen und bilden als Paare die Stufen der Treppe.',
      },
      {
        type: 'mc',
        q: 'Durch welche Struktur gelangt die mRNA-Abschrift eines Bauplans aus dem Zellkern zu den Ribosomen?',
        options: ['Kernporen', 'Chromatin', 'Kernkörperchen', 'Histone'],
        answer: 0,
        explain: 'Die Kernhülle ist von **Kernporen** durchsetzt, über die Stoffe zwischen Kern und Zellplasma ausgetauscht werden. So erreicht die mRNA die Ribosomen im Zellplasma.',
      },
    ],
  },
];
