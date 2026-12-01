// Formelsammlung per subject (own wording; notation as in class).
export const FORMELN = {
  mathe: [
    { title: 'Quadratische Funktionen', items: ['**pq-Formel:** 0 = x² + px + q → x₁,₂ = −p/2 ± √((p/2)² − q)', '**Vorher normieren:** 0 = ax² + bx + c durch a teilen', '**Scheitelpunktform:** f(x) = a(x − xs)² + ys mit SP(xs|ys)', '**Scheitelstelle aus den Nullstellen:** xs = (x₁ + x₂) : 2'] },
    { title: 'Ableiten', items: ['**Potenzregel:** f(x) = xⁿ → f′(x) = n · xⁿ⁻¹', '**Faktorregel:** f(x) = a · xⁿ → f′(x) = a · n · xⁿ⁻¹', '**Summenregel:** jeden Summanden einzeln ableiten, Konstanten fallen weg', '**Tangente:** t(x) = m · x + n mit m = f′(x₀), n durch Einsetzen von P(x₀|f(x₀))'] },
    { title: 'Kurvendiskussion', items: ['**Nullstellen:** f(x) = 0 (3. Grad: raten, Polynomdivision, pq-Formel)', '**Extrempunkte:** f′(x) = 0; f″(x) kleiner als 0 → Hochpunkt, größer als 0 → Tiefpunkt', '**Wendepunkt:** f″(x) = 0 und f‴(x) ≠ 0', '**Symmetrie:** nur gerade Exponenten → achsensymmetrisch zur y-Achse; nur ungerade → punktsymmetrisch zum Ursprung', '**Schnittpunkt mit der y-Achse:** Sy(0|f(0))'] },
    { title: 'Kosten, Erlös, Gewinn', items: ['**Erlös Polypol:** E(x) = p · x', '**Erlös Monopol:** E(x) = p(x) · x', '**Gewinn:** G(x) = E(x) − (K(x)) – Klammern setzen!', '**Gewinnschwelle und -grenze:** G(x) = 0, nur Lösungen in Dök', '**Gewinnmaximum:** G′(x) = 0 und G″(x) kleiner als 0', '**Höchstpreis:** p(0); **Sättigungsmenge:** p(x) = 0', '**Wendepunkt der Kosten:** K″(x) = 0 → Übergang degressiv zu progressiv'] },
  ],
  lg4: [
    { title: 'Prozente und Schaubilder', items: ['**Veränderung in %:** (neu − alt) ÷ alt · 100 %', '**Prozentpunkte:** Differenz zweier Prozentwerte, z. B. 4 % → 5 % = +1 Prozentpunkt (= +25 %)', '**Indexwert:** Wert ÷ Wert im Basisjahr · 100'] },
    { title: 'Bruttoinlandsprodukt', items: ['**Wachstumsrate:** (BIP neu − BIP alt) ÷ BIP alt · 100 %', '**Reales Wachstum:** ≈ nominales Wachstum − Preissteigerung', '**BIP pro Kopf:** BIP ÷ Einwohnerzahl', '**Verwendung:** BIP = Konsum + Investitionen + Staatskonsum + (Exporte − Importe)'] },
    { title: 'Kreislauf und Markt', items: ['**Kreislaufprinzip:** Summe der Zuflüsse = Summe der Abflüsse je Sektor', '**Marktgleichgewicht:** Angebotsmenge = Nachfragemenge', '**Angebotsüberhang:** Preis über dem Gleichgewichtspreis', '**Nachfrageüberhang:** Preis unter dem Gleichgewichtspreis'] },
  ],
  lg2: [
    { title: 'Marktgrößen', items: ['**Sättigungsgrad:** Marktvolumen × 100 ÷ Marktpotenzial', '**Marktanteil:** Absatzvolumen × 100 ÷ Marktvolumen', '**Relativer Marktanteil:** eigener Marktanteil ÷ Marktanteil des stärksten Konkurrenten', '**Ausschöpfungsgrad:** Absatzvolumen × 100 ÷ Absatzpotenzial', '**Umgestellt:** Marktvolumen = Absatzvolumen × 100 ÷ Marktanteil'] },
    { title: 'Portfolio (BCG)', items: ['**Marktwachstum:** (Marktvolumen neu − Marktvolumen alt) ÷ Marktvolumen alt × 100', '**Eigener Umsatz:** Marktanteil × Marktvolumen ÷ 100', '**Eigener Marktanteil:** relativer Marktanteil × Marktanteil Hauptkonkurrent', '**Grenzen (ohne Vorgabe):** relativer Marktanteil 1,0 und Marktwachstum 10 %'] },
  ],
  biologie: [
    { title: 'Stoffwechsel', items: ['**Fotosynthese (Chloroplast):** 6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂, angetrieben von Lichtenergie', '**Zellatmung (Mitochondrium):** C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O + Energie (ATP)'] },
    { title: 'DNA', items: ['**Nukleotid:** Phosphat + Desoxyribose + Base', '**Basenpaarung:** A–T (2 Wasserstoffbrücken), G–C (3 Wasserstoffbrücken)', '**Chargaff:** A = T und G = C, also A + G = T + C = 50 %'] },
  ],
};
