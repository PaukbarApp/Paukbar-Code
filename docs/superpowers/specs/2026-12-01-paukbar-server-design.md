# Paukbar-Server: Anmeldung, Cloud-Sync, Materialbörse – Design

Stand: 2026-12-01 · Entscheidungen aus dem Gespräch mit dem Betreiber (Schüler, FOW12, BBS Friesoythe).

## Warum
- Hochgeladene Lernzettel liegen nur auf dem eigenen Handy – die Klasse soll sie sehen können.
- Jeder soll auf Handy und Laptop denselben Stand haben ("plattformübergreifend").
- Daten gehen heute verloren, wenn die Home-App am iPhone gelöscht wird – Server-Stand behebt das.
- Betreiber möchte Nutzer per Mail über Neues informieren und um 1–2 € Unterstützung bitten können.

## Ziele
1. **Pflicht-Anmeldung** auf der Website mit E-Mail + 6-stelligem Code (kein Passwort, kein Magic-Link:
   Links öffnen sich am iPhone in Safari statt in der Home-App).
2. **Cloud-Sync** des kompletten App-Stands pro Konto; lokaler Stand wird beim ersten Login übernommen.
3. **Materialbörse:** Angemeldete laden Zettel-Fotos hoch, **alle** (auch ohne Login) sehen sie.
4. **Moderation:** sofort sichtbar; Melde-Knopf, ab 3 Meldungen automatisch versteckt; die ersten 3 Zettel
   neuer Nutzer brauchen Freigabe; Admin-Bereich (Freigeben, Verstecken, Löschen, Sperren).
5. **Admin-Statistik nur aggregiert:** Nutzerzahl, aktiv in 7 Tagen, Summen (XP, Quizze), beliebte Fächer.
6. **Newsletter-Einwilligung** als eigener, nicht vorausgewählter Haken; jederzeit im Profil abwählbar;
   Admin kann die Liste der Eingewilligten exportieren (Versand später manuell, z. B. per Gmail-BCC).
7. **Datenschutz-Hinweis** in der App (Was wird gespeichert, wo, wozu, Löschen des Kontos).

## Nicht-Ziele (jetzt)
- Rangliste, Umfragen, Quiz-Duelle, Chat (später möglich, gleiche Infrastruktur).
- Server in der Claude-Artifact-Version (Artifacts dürfen keine fremden Server erreichen – bleibt wie heute).
- Automatischer Massen-Mailversand.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es "funktioniert")
- Betreiber sieht Noten/Fortschritt einzelner Personen in der App.
- Jemand verliert beim Umstieg seinen bisherigen Stand.
- Fremde Inhalte (Lehrer-Arbeitsblätter, Fotos mit Namen/Gesichtern) bleiben unbemerkt öffentlich.
- Service-/Secret-Key oder Passwörter landen im Code oder im Chat.

## Rahmen
- Statische Website (GitHub Pages), Preact + htm, esbuild-Bundle, Tests: node --test + Playwright.
- Supabase Free (Region Frankfurt): Postgres + Auth + Storage (1 GB). Projekt pausiert nach 7 Tagen ohne Nutzung.
- Mailversand der Codes über Gmail-SMTP (paukbar.feedback@gmail.com, App-Passwort; ~500 Mails/Tag).
  Das App-Passwort trägt der Betreiber selbst im Supabase-Dashboard ein.
- Öffentlicher anon/publishable Key steht im Code (so vorgesehen); Sicherheit über Row Level Security.

## Ansätze
| Ansatz | Pro | Contra |
|---|---|---|
| **Supabase** (gewählt) | Gratis ohne Kreditkarte, EU-Region, Auth mit E-Mail-Code, Postgres-RLS, Storage inklusive | Projekt schläft nach 7 Tagen; Mailversand braucht eigenes SMTP |
| Firebase | Mailversand für Auth inklusive | Storage seit 2024 nur mit Blaze-Plan (Kreditkarte); kein E-Mail-Code, nur Link/Passwort |
| Eigener Server (Cloudflare Workers + D1 + R2) | sehr günstig, flexibel | viel mehr selbst bauen (Auth, Mails), mehr Fehlerquellen |
Gewählt: Supabase – Betreiber hat Ergebnis-Wünsche geäußert und die Technik überlassen.

## Bauweise
- **Datenbank** (`supabase/schema.sql`, vom Betreiber im SQL-Editor ausgeführt):
  - `profiles(id=auth.uid, created_at, newsletter, newsletter_at, is_admin, banned, approved_count)`
  - `user_state(user_id, state jsonb, updated_at)` – nur Besitzer liest/schreibt.
  - `zettel(id, owner, title, subject_id, image_path, status pending|visible|hidden, reports, created_at)`
    – alle lesen `visible`; Besitzer sieht eigene; Insert nur angemeldet & nicht gesperrt;
    Trigger setzt `pending`, solange `approved_count < 3`.
  - `zettel_reports(zettel_id, reporter)` eindeutig; Trigger versteckt ab 3 Meldungen.
  - RPCs (security definer, nur Admin): Statistik-Aggregate, Freigeben/Verstecken/Löschen, Sperren, Newsletter-Export.
  - Storage-Bucket `zettel` öffentlich lesbar, Upload nur in eigenen Ordner `<uid>/…`.
- **Client:** `src/server/` mit schmaler Schnittstelle (auth, state, zettel, admin); echte Umsetzung mit
  supabase-js, Test-Umsetzung im Speicher (Fake) für Unit- und e2e-Tests.
- **Store:** neuer Modus `cloud` – lädt Server-Stand, schreibt entprellt zurück, hält lokale Kopie als Cache.
  Erster Login: Server leer → lokaler Stand hoch; beides vorhanden → einmal fragen, welcher bleibt.
- **UI:** Login-Schirm (E-Mail → Code, Newsletter-Haken, Datenschutz-Link) vor allem anderen auf der Website;
  Profil: Konto, Newsletter-Schalter, Abmelden, Konto löschen; Zettel-Tab: Reiter "Börse" mit Fach-Filter,
  Melden, Hochladen mit Pflicht-Bestätigung ("selbst erstellt, keine Arbeitsblätter, keine Namen/Gesichter");
  Admin-Bereich nur für `is_admin`.
- Bilder werden im Browser auf max. 1600 px / ca. 300 KB verkleinert (1 GB ≈ 3000 Zettel).

## Dem Bauenden überlassen
Feinlayout, Texte, Fehlermeldungen, Offline-Verhalten im Detail (Cache-first, später nachsyncen).

## Offene Punkte beim Betreiber
- Supabase-Projekt anlegen, URL + publishable Key schicken; SQL ausführen; Gmail-App-Passwort + SMTP eintragen;
  Mail-Vorlage auf Code umstellen; eigenes Konto zum Admin machen.
- Rechtliches: Datenschutz-Hinweis wird mitgeliefert; ob ein Impressum nötig ist, sollte der Betreiber
  (bei Spendenbitten) prüfen lassen – keine Rechtsberatung.
