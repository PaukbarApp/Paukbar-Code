# Session-Notizen

Neueste Session oben. Pro Session: was geändert, warum, was offen ist. Alte Einträge kürzen statt anhäufen.

## 2026-12-01 (lange Session, mehrfach kompaktiert)

**Geändert (Reihenfolge):** Phase 1 (Notenverlauf, Lernkalender, Zufallsprüfung, Notfallmodus) → Formeln pro Thema statt pro Fach, Fächer umbenannt („Marketing (LG 2)“ usw.) → Probeklausur mit Themenwahl → 18 neue Themen (Mathe 4, LG 4 5, Bio 3, LG 2 3; Mathe II/LG 5/Politik/Englisch abgebrochen durch Nutzungslimit, nichts davon geschrieben) → Website: Update-Hinweis, Sichern-Knopf, Vorschaubild → Server (Supabase): Anmeldung, Sync, Börse, Admin → Review-Fixes (Bild-Löschen, Konflikt-Schutz `put_state`, Offline-Start) → Marke + Folien → LG 4 Markt-Themen aus Notizen (`src/content/markt.js`) → mehrere Fotos pro Upload → Klasse über Server + Reiter + Review-Fixes.

**Entscheidungen (Betreiber):** alles gratis · Anmeldung Pflicht auf der Website (E-Mail + 6-stelliger Code, kein Passwort, kein Magic-Link wegen iPhone-Home-App) · Newsletter nur mit eigenem Haken · Admin sieht nur Summen · Börse öffentlich lesbar, Hochladen nur angemeldet · Klasse über Server, eigener Reiter in der Mitte · Duelle live (b), erst später, nur innerhalb der Klasse.
**Entscheidungen (Claude, bestätigt oder unwidersprochen):** Supabase (Frankfurt) statt Firebase/eigenem Server · Gmail-SMTP für Codes · erste 3 Zettel neuer Nutzer brauchen Freigabe, 3 Meldungen verstecken · Bilder ≤ 1600 px / 300 KB · Klassen-Code 5 Zufallszeichen, 10 Fehlversuche/10 min · Claude-Version bleibt ohne Server.

**Beim Betreiber – Stand laut Chat:**
- Erledigt: `schema.sql` + `storage.sql` ausgeführt, Gmail-App-Passwort + SMTP, Mail-Vorlagen auf `{{ .Token }}`, Anmeldung mit eigener Mail klappt.
- Nicht bestätigt: Secret Key gelöscht (Dialog war offen) · OTP-Länge 6 / Site-URL / Rate-Limit 100 · neueste `index.html` hochgeladen.
- Offen: **`supabase/klasse.sql` ausführen** (vor dem Hochladen der neuen `index.html`!) · sich zum Admin machen (SQL in `docs/server-setup.md` §7) · eigene Markt-Zettel teilen und freigeben (vorher 2 Fehler in den Notizen korrigieren: Nachfrageüberhang = Preis *unter* GP; Bedürfnispyramide Stufe 1 *physiologisch*).
- Klausuren: LG 4 am 2.12., Bio 3.12., Mathe 7.12., LG 2 10.12., LG 5 11.12.

**Als Nächstes:** Betreiber nach den offenen Punkten fragen → Inhalte LG 5 + Politik (Klausur 11.12.) → Live-Duelle (Phase B).

**Zu untersuchen:** Live-Verhalten von `delete_my_account` und Trigger auf `auth.users` in echtem Supabase (nur im pglite-Stub getestet) · ob iPhone-Home-App den Update-Hinweis zuverlässig zeigt.

**Nützlich:** Inhaltszahlen neu ermitteln:
`node -e "import('./src/content/catalog.js').then(c=>c.SUBJECTS.forEach(s=>console.log(s.id,s.topics.length)))"`
Geplante Englisch-Themen (Auftrag lag vor): `en-tenses, en-grammar, en-analysis, en-comment, en-mediation, en-business` in `src/content/englisch.js` (Datei existiert, leer, eingehängt).
