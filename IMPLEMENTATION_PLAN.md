# Paukbar – Großes Update: Börse mit Mitschriften und PDFs, Klassen-Zuordnung, Bewerten & Speichern, Benachrichtigungen, Push, Admin-Moderation

**Version 4 (Konzeptkorrektur: eine zentrale Börse)** · Stand 2026-12-02 · **Status: Plan zur Freigabe – bis zum ausdrücklichen GO wird kein Code geändert, keine Migration ausgeführt, nichts implementiert.**
**Grundlage:**
- Code-Stand `c3f688f`: `supabase/schema.sql`, `storage.sql`, `klasse.sql`, `src/server/*`, `src/ui/*`, `src/logic/cohort.js`, `build.mjs`.
- Projektdateien `CLAUDE.md`, `PROJECT_STATUS.md`, `SESSION_NOTES.md`.

**Kennzeichnung:** Was vor dem Bau gegen die echte Supabase-Instanz bzw. die aktuelle Supabase-Dokumentation geprüft werden muss, ist mit **[PRÜFEN]** markiert. Diese Punkte werden in der jeweiligen Phase **zuerst** geklärt, bevor Code darauf aufbaut.

---

## Inhalt
- 0a. Betreiber-Entscheidungen (Stand Version 4)
- 0. Änderungen in Version 4
- 0b. Änderungen aus Version 2/3 (weiter gültig)
1. Bestand (Analyse)
2. Berechtigungskonzept (Rollen, Admin, Datenschutz)
3. Datenmodell (Börse erweitern, RLS, RPCs)
4. Dateien: Upload, Prüfung, Speicherung, Zugriff
5. Löschen und Wiederherstellen
6. Moderation (ab Phase 1)
7. Benachrichtigungen: In-App-Center und Erinnerungen
8. Push: Infrastruktur, VAPID, zuverlässige Zustellung
9. Admin-Ereignisse und Protokoll
10. Konsistenzprüfung
11. Betriebskosten (kritisch)
12. Sicherheitsbewertung
13. Phasen
14. Offene Entscheidungen
15. Tests, Doku, Auslieferung

---

## 0a. Betreiber-Entscheidungen (Stand Version 4)

| # | Entscheidung | Auswirkung im Plan |
|---|---|---|
| B1 | **Freigegebene Materialien sehen und laden alle angemeldeten Paukbar-Nutzer.** Die Klassen-Zuordnung beschränkt den Zugriff **nie**. | Eine Lesefunktion `can_read_zettel()` ohne jede Klassen-Bedingung (3.2). Neue Dateien liegen privat und sind nur mit Anmeldung abrufbar. |
| B2 | **Klassen beim Upload sind optional, eine oder mehrere.** Sie dienen nur **Einordnung, Suche, Filter und gezielter Benachrichtigung**. | Spalte `zettel.cohorts` (Liste). Keine Policy, kein Storage-Recht und keine RPC fragt sie für den Zugriff ab. |
| B3 | Grenzen **10 MB / 40 Seiten** pro PDF, **6 Bilder** pro Eintrag | wie geplant |
| B4 | Der Betreiber prüft selbst: **„erste 2“** Uploads pro neuer Person | Moderations-Einstellung (6.1) |
| B5 | **Papierkorb leert sich nie automatisch**; nur der Admin leert ihn. Wird es knapp, rüstet der Betreiber den Tarif auf. | Kein Frist-Purge; „Papierkorb leeren“ im Admin; Speicheranzeige im Admin. |
| B6 | Kurz gültige Download-Links (60 s) sind erklärt und in Ordnung. | wie geplant (4.4) |
| B7 | **Die bestehende Börse bleibt der eine zentrale Ort.** Sie wird erweitert, nicht ersetzt. | Keine neue Material-Tabelle, keine Übernahme oder Kopie: Tabelle `zettel` bekommt neue Spalten (3.1). |
| B8 | **Kein zusätzlicher Klassenbereich, keine Börse pro Klasse.** | Der Klasse-Reiter bekommt **keinen** Material-Teil; Material lebt nur in der Börse (Zettel-Reiter). |
| B9 | **Die vorhandenen Börsen-Einträge und ihre Bilder bleiben erhalten; ihre bisherige öffentliche Sichtbarkeit wird nicht ohne Zustimmung des Betreibers geändert.** | Alte Einträge bleiben im öffentlichen Bucket `zettel` und sind genau wie heute lesbar (3.3). Jede Änderung daran nur nach ausdrücklicher Zustimmung (E12). |
| B10 | **Neue Materialien** werden nach den Moderationsregeln freigegeben und sind danach für alle angemeldeten Nutzer zugänglich. | Status `pending → visible` (6.1); danach greift B1. |
| B11 | **Benachrichtigungen** über neue Materialien gehen gezielt an die Mitglieder der gewählten Klassen; der Zugriff bleibt davon unabhängig. | `notify` nutzt `cohorts` nur zur Empfängerwahl (7.2). |

## 0. Änderungen in Version 4

| # | Änderung | Grund |
|---|---|---|
| 1 | **Keine Tabelle `materials`.** Die bestehende Tabelle `zettel` wird um Kategorie, PDF, Beschreibung, Klassen-Liste, Stern-Zähler, Papierkorb und Moderations-Felder erweitert. Neue Tabellen nur für Stimmen, Speichern und Verwaltung. | B7: eine zentrale Börse. |
| 2 | **Abschnitt „Übernahme der Börse“ entfällt.** Es wird nichts kopiert oder verschoben; es gibt keine Spalte `legacy_public` und keine Admin-Aktion „alte Bilder sichern“. | B9. |
| 3 | **Klasse = Liste `cohorts`** (0 bis 3 Einträge) statt einer einzelnen `class_id`. Werte aus der festen Börsen-Klassenliste (Bildungsgang + Jahrgang, wie der heutige Filter „Klasse“). | B2: eine oder mehrere Klassen. |
| 4 | **Zugriff ohne Klasse:** `can_read_zettel()` kennt keine Klasse. Alle Stellen zu „Klasse verlassen“, „Klassenwechsel“ oder „Löschen einer Klasse“ als Zugriffsregel sind entfernt. | B1. |
| 5 | **Speicherort-Spalte `bucket`:** alte Einträge `zettel` (öffentlich, wie heute), neue Einträge `materials` (privat). Sie steuert nur, ob ein freigegebener Eintrag auch ohne Anmeldung lesbar bleibt – das gilt ausschließlich für die alten Einträge. | B9 + B10. |
| 6 | **Empfänger von Benachrichtigungen:** Personen, deren Profil-Klasse in `cohorts` steht und die das Fach haben; ohne gewählte Klasse keine Benachrichtigung. Nicht mehr „Klasse des Uploaders“. | B11. |
| 7 | **Statuswerte:** Die heutigen Werte `pending`, `visible`, `hidden` bleiben, damit ältere App-Versionen weiterlaufen; neu kommen `uploading`, `rejected`, `deleted` dazu. | Keine bestehende Funktion beschädigen. |
| 8 | **`schema.sql` wird angeglichen**, damit erneutes Ausführen die Erweiterung nicht zurückdreht (10). | Konsistenz der SQL-Dateien. |
| 9 | **Klasse-Reiter bleibt unverändert** (Duelle, Rangliste, Stundenplan, Kalender); kein Material-Unterreiter. Die Klassengruppe mit Beitrittscode hat mit der Börse nichts zu tun. | B8. |

## 0b. Änderungen aus Version 2/3 (weiter gültig)

| # | Änderung | Grund |
|---|---|---|
| 1 | **VAPID:** Der Schlüssel entsteht serverseitig in einer Admin-geschützten Edge Function und liegt in **Supabase Vault**. Der öffentliche Schlüssel kommt per RPC. Ausweichweg: Function Secrets im Dashboard. | Kein privater Schlüssel im Frontend. |
| 2 | **Moderation gehört zu Phase 1:** Warteschlange, PDF-Prüfung, Freigeben/Ablehnen mit Grund, Protokoll und Sichtbarkeitssperre. | Ohne das wäre `pending` eine Sackgasse. |
| 3 | **Klares Rollenmodell** mit Datenkatalog „Admin sieht / sieht nicht“. Selbst-Ernennung zum Admin ist technisch ausgeschlossen und wird protokolliert. | Datenschutz. |
| 4 | **PDF-Zugriff:** Storage-RLS mit derselben Funktion `can_read_zettel()` plus sehr kurz gültige signierte URLs (60 s). Der Viewer lädt die Datei sofort in den Speicher. | Entzug wirkt fast sofort. |
| 5 | **Kosten:** keine erfundenen Preise; Einteilung in 4 Klassen. | Kritische Prüfung. |
| 6 | **Push-Zustellung:** In-App-Nachricht und Push-Versand sind getrennt (Outbox `push_deliveries` mit Sperre, Wiederholungen, Backoff, toten Abos, Doppel-Schutz). | Zuverlässigkeit. |
| 7 | **Löschkonzept:** Papierkorb (leert sich nie automatisch), endgültig, Lösch-Warteschlange gegen verwaiste Dateien, Kaskade beim Konto-Löschen. | War in V1 nicht definiert. |
| 8 | **Upload-Ablauf:** Quarantäne-Pfad per signierter Upload-URL (mit Fortschritt), serverseitige Prüfung, dann Verschieben in den Endpfad. | Prüfung vor Sichtbarkeit. |
| 9 | **Eine Edge Function `materials`** mit mehreren Aktionen. | Wenig Einrichtung für den Betreiber. |

---

## 1. Bestand (Analyse, unverändert gültig)

### Klassen (Klasse-Reiter)
- Datenbank (`klasse.sql`): `classes`, `class_members` (unique `user_id`, also genau eine Klassengruppe pro Person), `my_class_id()`, `class_overview()`, `class_entries`, `duels`, `class_timetable`, private Realtime-Kanäle.
- Oberfläche: `KlasseTab.js` mit den Unterreitern Duelle, Rangliste, Stundenplan, Kalender.
- **Wird von diesem Update nicht berührt** (B8).

### Börse (Zettel-Reiter)
- Tabelle `zettel`: `id`, `owner`, `title`, `subject_id`, `image_path` (Pflicht), `more_paths` (≤ 5 weitere Seiten), `cohort` (eine Börsen-Klasse oder leer), `status` (`pending`/`visible`/`hidden`), `reports`, `created_at`.
- Lesen: Policy `zettel_read` für `anon` und `authenticated`: `status = 'visible' or owner = auth.uid() or is_admin()`.
- Schreiben: Client-Insert mit Spalten-Grant (`title, subject_id, image_path, cohort, more_paths`), Trigger `zettel_before_insert` prüft Pfade und Sperre und setzt den Status (die ersten 3 brauchen eine Freigabe). Eigentümer löscht direkt (`zettel_delete_own`).
- Meldungen: `zettel_reports` (eine pro Person); 3 Meldungen → `hidden`.
- Bucket `zettel` ist **öffentlich** (nur JPEG, höchstens 600 KB). Hochladen geht nur in den eigenen Ordner.
- **„Klasse“ in der Börse** = Bildungsgang + Jahrgang aus der festen Liste `COHORTS` (`src/logic/cohort.js`, z. B. `fachabi-wirtschaft-12` → „Fachabi Wirtschaft 12“). Die eigene Klasse kommt aus dem Profil (`degree`, `track`, `grade`). Einträge ohne Klasse erscheinen in jedem Klassen-Filter.
- Admin-RPCs: `admin_pending`, `admin_set_status`, `admin_delete` (liefert Pfade, die App löscht die Dateien).

### Profile und Rechte
- Spalten `profiles.is_admin`, `banned`, `approved_count`.
- Clients dürfen **nur** `update (newsletter)` (Spalten-Grant).
- `is_admin()` und `require_admin()` sind security definer.
- Weitere Admin-RPCs: `admin_stats`, `admin_ban`, `admin_newsletter`.
- Registrierung: Trigger `handle_new_user()` legt automatisch ein `profiles` an.

### Konto löschen
- `delete_my_account()` löscht `auth.users`; alles mit `on delete cascade` geht mit.
- Börsen-Dateien im eigenen Ordner löscht die App vorher (`src/server/supabase.js`).

### Lernstand
- Der Lernstand liegt in `user_state.state` (JSON: Profil mit Fächern und Klasse, Noten, Fortschritt, Fehler, Planer).
- Der Admin bekommt davon heute **nur Summen** (`admin_stats`).

### Oberfläche
- Toasts über `app.toast()`, Avatare nur als Vorlagen (keine Foto-Uploads).
- Deep-Link-Muster `#duel=<id>` in `app.js`.
- `PageSwiper` als Bild-Viewer, `ZettelViewer` (`Boerse.js`).

### Noch nicht vorhanden
- Service Worker und Push.
- Benachrichtigungen.
- Edge Functions, pg_cron, Vault.
- Private Dateien.

### Build
- Die Website ist eine einzelne HTML-Datei, gehostet auf GitHub Pages; der Betreiber lädt sie selbst hoch.
- Die Claude-Version hat keinen Server und bleibt von diesem Update unberührt.

---

## 2. Berechtigungskonzept

### 2.1 Rollen

| Rolle | Wer | Wie festgelegt |
|---|---|---|
| `anon` | nicht angemeldet | Supabase-Rolle. Liest **nur** alte, freigegebene Börsen-Einträge (wie heute, B9), nichts Neues. |
| Schüler | jede angemeldete Person | Supabase-Rolle `authenticated`. Liest **alle** freigegebenen Einträge (B1). |
| Profil-Klasse | Bildungsgang + Jahrgang aus dem eigenen Profil | Nur für Filter-Vorauswahl und **Empfang** von Benachrichtigungen. Gibt **keine** Leserechte. |
| Eigentümer | Uploader eines Eintrags | `zettel.owner = auth.uid()` |
| Admin | Betreiber | `profiles.is_admin = true`, **nur per SQL-Editor** setzbar |
| Server | Edge Functions | `service_role`, nur in Functions verfügbar, nie im Frontend |

Die Klassengruppe aus dem Klasse-Reiter (`class_members`) spielt für die Börse **keine** Rolle.

### 2.2 Keine Selbst-Ernennung zum Admin
- **Schreibrechte:** Clients haben nur `grant update (newsletter)` auf `profiles`; neue Spalten bekommen keinen Client-Grant.
- **Neue Profile:** Der Insert läuft ausschließlich per Trigger mit Standard `is_admin = false`; Clients haben kein Insert-Recht auf `profiles`.
- **Zusätzlicher Schutz (neu):** Ein Trigger `profiles_guard` blockiert jede Änderung an `is_admin`/`banned`, die nicht aus einer Admin-RPC oder dem SQL-Editor (Rolle `postgres`) kommt. Admin-RPCs setzen dafür transaktionslokal `set_config('paukbar.admin_action', '1', true)`; der Trigger prüft das und zusätzlich `is_admin()`. Fehlt beides, ist der Aufrufer nicht `postgres` und ändert `is_admin`/`banned`, schlägt der Trigger fehl. Jede Änderung von `is_admin` schreibt einen Eintrag ins Audit-Log; Akteur ist „SQL-Editor“, wenn kein `auth.uid()` vorhanden ist.
- **Admin-Rechte:** werden **nur** serverseitig geprüft (`require_admin()` in jeder Admin-RPC; Storage-/RLS-Policies über `is_admin()`). Das Frontend blendet den Admin-Bereich nur aus Bequemlichkeit aus; Sicherheit hängt nie daran.

### 2.3 Datenkatalog: Was sieht der Admin?

| Daten | Admin | Begründung |
|---|---|---|
| E-Mail, Registrierungsdatum, letzte Aktivität (`last_active` aus Stand-Updates) | **ja** (Benutzerliste) | Benutzerverwaltung, Kontakt bei Problemen |
| Anzeigename, Klassengruppe (Name), Profil-Klasse, Sperrstatus | **ja** | Moderation |
| Anzahl Uploads / Meldungen gegen die Person / von der Person | **ja** | Missbrauch erkennen |
| Inhalte, die moderiert werden (PDFs, Bilder, Meldegründe, Klassen-Zuordnung) | **ja**, nur in der Moderation | Freigabe-Pflicht |
| Noten, Lernfortschritt, Fehler, Planer, XP einzelner Personen | **nein** (wie bisher nur Summen) | Datenschutz-Regel aus `CLAUDE.md` |
| Push-Abo-Daten (Endpoint, Schlüssel) | **nein** | nicht nötig |

`CLAUDE.md` wird bei der Umsetzung präzisiert: „Admin sieht Kontodaten und Moderationsinhalte, nie Lernstände.“

### 2.4 Protokolliert wird (Tabelle `audit_log`, siehe 9.2)
- Freigeben, Ablehnen, „erneut prüfen“, Entfernen, Wiederherstellen, endgültiges Löschen und Ändern der Klassen-Zuordnung durch den Admin.
- Sperren und Entsperren.
- Änderungen an Moderations- und Benachrichtigungseinstellungen des Admins.
- Änderung von `is_admin`.
- Einrichtung oder Rotation des Push-Schlüssels.
- Endgültiges Löschen durch den Purge-Job.

Das Ansehen eines Inhalts in der Moderation wird **nicht** protokolliert (Aufwand ohne Nutzen).

---

## 3. Datenmodell

Neue SQL-Dateien, idempotent, pglite-getestet, Reihenfolge nach den bestehenden (`schema.sql` → `storage.sql` → `klasse.sql`):
1. `supabase/boerse.sql` (Phase 1) – **erweitert** die Börse, ersetzt nichts.
2. `supabase/benachrichtigungen.sql` (Phase 2)
3. `supabase/admin.sql` (Phase 3)
4. `supabase/push.sql` (Phase 4)

Das **Audit-Log und die Moderations-Einstellungen** stehen schon in `boerse.sql`, weil Phase 1 sie braucht.

### 3.1 Phase 1 – `boerse.sql`: Tabelle `zettel` erweitern

Alle Änderungen mit `add column if not exists` bzw. Constraint-Austausch in `do`-Blöcken. Bestehende Zeilen bekommen über die Standardwerte genau die Bedeutung, die sie heute haben.

```sql
alter table zettel
  add column category text not null default 'lernzettel' check (category in ('mitschrift','lernzettel')),
  add column description text check (char_length(description) <= 300),
  add column kind text not null default 'images' check (kind in ('images','pdf')),
  add column bucket text not null default 'zettel' check (bucket in ('zettel','materials')),
      -- Speicherort: 'zettel' = alter öffentlicher Bucket (alle bisherigen Einträge), 'materials' = privat (alles Neue)
  add column cohorts text[] not null default '{}' check (cardinality(cohorts) <= 3),
      -- Klassen-Zuordnung, 0–3 Werte aus der Börsen-Klassenliste; NUR Einordnung/Filter/Benachrichtigung
  add column file_path text,                     -- '<owner>/<id>.pdf' im Bucket materials (nach Prüfung)
  add column thumb_path text,                    -- '<owner>/<id>.thumb.jpg' (neue Einträge)
  add column file_name text check (char_length(file_name) <= 120),
  add column file_size int check (file_size between 1 and 10485760),
  add column page_count int check (page_count between 1 and 40),
  add column helpful_count int not null default 0,
  add column reject_reason text check (char_length(reject_reason) <= 300),
  add column deleted_at timestamptz, add column deleted_by uuid,
  add column deleted_by_admin boolean not null default false,
  add column updated_at timestamptz not null default now();

-- image_path ist heute Pflicht; ein PDF hat keins:
alter table zettel alter column image_path drop not null;
check ((kind = 'images' and image_path is not null) or (kind = 'pdf' and file_path is not null));
-- Status: die alten Werte bleiben (ältere App-Versionen), neue kommen dazu:
check (status in ('uploading','pending','visible','rejected','hidden','deleted'));
unique (file_path);
create index on zettel using gin (cohorts);
create index on zettel (subject_id, category, status, created_at desc);
```

**Bedeutung der Statuswerte** (Bezeichnung in der App):

| Wert | in der App | sichtbar für andere |
|---|---|---|
| `uploading` | (Upload läuft) | nein, auch nicht für den Eigentümer |
| `pending` | ausstehend | nein |
| `visible` | freigegeben | ja (B1) |
| `rejected` | abgelehnt, mit Grund | nein |
| `hidden` | erneute Prüfung (3 Meldungen oder vom Admin gesetzt) | nein |
| `deleted` | im Papierkorb | nein |

**Alte Spalte `cohort`:** bleibt erhalten, damit ältere App-Versionen weiter etwas anzeigen.
- Einmalig und idempotent: `update zettel set cohorts = array[cohort] where cohort is not null and cohorts = '{}'`. Das ändert nur die Einordnung, **nicht** die Sichtbarkeit.
- Ein Trigger hält danach `cohort = cohorts[1]` (oder leer) bei neuen Einträgen und Änderungen.
- Neuer Code liest nur noch `cohorts`.

**Gültige Klassen:** Jeder Wert in `cohorts` muss zum Muster `^(fachabi|abi)-[a-z]{2,20}-1[0-3]$` passen (wie heute bei `cohort`); geprüft im Trigger, weil eine Check-Bedingung keine Array-Elemente mit Muster prüfen kann. Die App bietet nur Werte aus `COHORTS` an.

**Neue Tabellen:**
```sql
zettel_votes (zettel_id uuid references zettel on delete cascade, user_id uuid references auth.users on delete cascade, created_at, primary key (zettel_id, user_id));
zettel_saves (zettel_id uuid references zettel on delete cascade, user_id uuid references auth.users on delete cascade, created_at, primary key (zettel_id, user_id));
alter table zettel_reports add column reason text check (char_length(reason) <= 200);   -- bestehende Meldungen: leer

moderation_settings (content_type text primary key check (content_type = 'boerse'),
                     mode text not null check (mode in ('aus','erste','alle')), first_n int not null default 2 check (first_n between 1 and 20));
audit_log (id bigserial primary key, actor uuid,  -- null = SQL-Editor/Job
           action text not null, target_type text not null, target_id text, reason text check (char_length(reason) <= 300),
           meta jsonb not null default '{}', created_at timestamptz default now());
storage_purge_queue (path text, bucket text not null, reason text, enqueued_at timestamptz default now(), attempts int default 0, last_error text, primary key (bucket, path));
upload_attempts (user_id uuid references auth.users on delete cascade, at timestamptz default now());   -- Ratenlimit
```

### 3.2 Zugriff: eine Lesefunktion ohne Klasse

```sql
can_read_zettel(z zettel) returns boolean  -- security definer, stable
  = is_admin()
    or (z.owner = auth.uid() and z.status <> 'uploading')
    or (z.status = 'visible' and (auth.uid() is not null        -- B1: jede angemeldete Person
                                  or z.bucket = 'zettel'))      -- B9: alte Einträge ohne Anmeldung wie heute
```
- **Keine** Bedingung auf `cohorts`, `class_members` oder `my_class_id()` – weder hier noch in Storage-Policies, Listen, Stimmen oder Speichern.
- **Alte Einträge** (`bucket = 'zettel'`): ergibt exakt die heutige Regel `status = 'visible' or owner = auth.uid() or is_admin()`. Ein pglite-Test vergleicht beide Regeln für alle Status- und Rollen-Kombinationen.
- **Neue Einträge** (`bucket = 'materials'`): nach Freigabe für jede angemeldete Person, nie anonym.

**Policies und Grants:**
- `zettel`
  - select für `anon, authenticated`: `can_read_zettel(zettel)` (ersetzt `zettel_read`).
  - **Kein** Client-Insert/Update/Delete mehr: Spalten-Grant `insert (…)`, `zettel_insert` und `zettel_delete_own` werden entfernt. Hochladen und Löschen laufen über RPCs und die Function.
  - **Übergang:** Wer noch eine ältere App-Version offen hat, kann nach dem SQL bis zum Neuladen nichts teilen oder löschen (klare Fehlermeldung; das Update-Banner erscheint ohnehin). Ansehen geht weiter.
- `zettel_votes` und `zettel_saves`
  - select: eigene Zeilen.
  - insert: eigene Zeile **und** `can_read_zettel` des Eintrags **und** Status `visible`.
  - delete: eigene Zeile.
- `zettel_reports`: Melden nur über die RPC `report_zettel` (eine pro Person, Grund); die alte Insert-Policy bleibt für ältere App-Versionen bestehen (Grund dann leer).
- Trigger halten `helpful_count` und `reports` aktuell.
- `moderation_settings`, `audit_log`, `storage_purge_queue`, `upload_attempts`: `revoke all` von anon/authenticated; Zugriff nur über security-definer-RPCs.

**RPCs:**

| RPC | Wer | Zweck |
|---|---|---|
| `begin_zettel_upload(meta)` | Schüler | prüft Sperre, Ratenlimit (z. B. 20/10 min), Metadaten (Titel, Beschreibung, Fach, Kategorie, Art, `cohorts` 0–3 gültige Werte); legt Zeile mit `status='uploading'`, `bucket='materials'` an; gibt `id` + Quarantänepfade zurück |
| `list_boerse(filter)` | alle, die lesen dürfen | Filter **Fach, Kategorie, Klasse** (eine Klasse oder alle), Sortierung neu/hilfreich, Seiten zu 30; Klassen-Filter: `cohorts @> array[x]` **oder** `cohorts = '{}'` (ohne Klasse = passt überall, wie heute); liefert `i_voted`, `i_saved`, `cohorts`. Lesbarkeit nur über `can_read_zettel` |
| `my_saved_zettel()` | Schüler | Gespeicherte, mit `available` (false bei gelöscht/abgelehnt/gemeldet) **ohne** Pfade bei `available=false` |
| `my_zettel()` | Schüler | eigene Einträge mit Status, Ablehnungsgrund, Papierkorb |
| `toggle_helpful(id)`, `toggle_saved(id)` | Schüler | idempotent, eine Stimme pro Person (Primärschlüssel) |
| `report_zettel(id, reason)` | angemeldet | 3 Meldungen → `status='hidden'` (erneute Prüfung) |
| `update_zettel_meta(id, title, description, subject, category, cohorts)` | Eigentümer | nur Metadaten; keine Datei-Ersetzung (5.5); neu hinzugefügte Klassen können benachrichtigt werden (7.2) |
| `delete_zettel(id)` / `restore_zettel(id)` | Eigentümer, Admin | siehe Abschnitt 5 |
| `admin_queue(tab)` | Admin | ausstehend / erneut prüfen / abgelehnt / Papierkorb |
| `admin_moderate(id, action, reason)` | Admin | approve/reject/recheck/remove/restore/purge; Pflicht-Grund bei reject/remove; schreibt `audit_log` |
| `admin_set_cohorts(id, cohorts)` | Admin | falsche Klassen-Zuordnung korrigieren; Audit |
| `admin_set_moderation(mode, first_n)` | Admin | Einstellung + Audit |
| `admin_open_count()`, `admin_storage_usage()` | Admin | Kachel offene Aufgaben; Speicher gesamt / Papierkorb |

Die **Service-RPCs** (nur `service_role`, für die Edge Function) sind `finish_zettel_upload(id, file_path, thumb_path, image_paths, size, pages, file_name)`, `fail_zettel_upload(id, reason)` und `purge_due()`.

**Bestehende Admin-RPCs** (`admin_pending`, `admin_set_status`, `admin_delete`) bleiben funktionsfähig, damit eine ältere App-Version beim Admin nicht kaputtgeht. `admin_delete` legt zusätzlich alle Pfade in die Purge-Queue. Sie werden in Phase 3 entfernt, wenn alle Geräte aktualisiert sind.

**Klassen-Liste für Upload und Filter:** kommt aus `COHORTS` in der App (feste Liste, wie heute). Es gibt **keine** RPC, die Klassengruppen-Namen oder Mitglieder anderer Klassen verrät.

### 3.3 Die bestehende Börse bleibt (B7, B9)
- **Nichts wird kopiert, verschoben oder gelöscht.** Alte Zeilen bleiben in `zettel`, alte Bilder im öffentlichen Bucket `zettel`.
- Über die Standardwerte gelten alte Einträge als `category='lernzettel'`, `kind='images'`, `bucket='zettel'`; `cohorts` wird aus `cohort` gefüllt (nur Einordnung).
- **Sichtbarkeit unverändert:** Lesen der Zeilen wie heute (auch ohne Anmeldung, 3.2), Bilder weiter über die öffentlichen Links.
- Die alten Einträge bekommen die neuen Funktionen (Stern, Speichern, Melden mit Grund, Filter nach Kategorie und Klasse, Klassen nachträglich ergänzen durch den Eigentümer).
- **Nicht geplant:** alte Bilder in den privaten Bucket verschieben oder alte Einträge nur noch für Angemeldete zeigen. Das wäre eine Änderung der öffentlichen Sichtbarkeit und geschieht nur nach ausdrücklicher Zustimmung des Betreibers (E12), mit eigenem Plan.

---

## 4. Dateien: Upload, Prüfung, Speicherung, Zugriff

### 4.1 Buckets
- **Neu: privater Bucket `materials`** (`public = false`, Größenlimit 10 MB, MIME `application/pdf` und `image/jpeg`) für **alle neuen** Uploads, PDFs und Bilder.
  - **select:** Es gibt eine `zettel`-Zeile mit `bucket='materials'`, deren `file_path`, `thumb_path`, `image_path` oder `more_paths` den Objektnamen enthält, und `can_read_zettel(row)` ist wahr. Also: jede angemeldete Person bei freigegebenen Einträgen; Eigentümer und Admin immer. **Keine** Klassen-Bedingung.
  - **insert/update/delete:** **keine** für Clients. Uploads laufen nur über signierte Upload-URLs, die die Edge Function erzeugt. Verschieben und Löschen macht nur der Server (service_role).
- **Bestand: öffentlicher Bucket `zettel`** bleibt öffentlich lesbar (B9).
  - Die Policy „zettel upload own folder“ wird entfernt, weil neue Uploads nur noch privat landen. Das ändert nichts an vorhandenen Bildern.
  - Löschen eigener Dateien bleibt erlaubt (Konto-Löschen der App wie heute).

### 4.2 Upload-Ablauf (Quarantäne, Prüfung, Freigabe)
1. **Gerät:**
   - Kategorie wählen (Mitschrift / Lernzettel), Fach, Titel, Beschreibung (optional).
   - **Klassen (optional):** Auswahl-Chips aus der Börsen-Klassenliste, höchstens 3; die eigene Profil-Klasse ist vorausgewählt und abwählbar. Hinweis darunter: „Alle angemeldeten Paukbar-Nutzer können das sehen. Die Klassen ordnen nur ein und bekommen eine Benachrichtigung.“
   - PDF auswählen; pdf.js lädt nach und zählt die Seiten. Zeigt Vorschau, Dateiname und Größe, erzeugt das Vorschau-JPEG der ersten Seite. Oder Fotos (bis 6), die das Gerät verkleinert (vorhanden: `logic/image.js`).
   - Prüft die Grenzen (10 MB, 40 Seiten, 6 Bilder), damit es schnell eine Rückmeldung gibt.
   - Pflicht-Bestätigung: „Selbst erstellt, keine Lehrer-Arbeitsblätter, keine Namen oder Gesichter“ (wie heute).
2. **RPC `begin_zettel_upload`:** Rechte, Ratenlimit und Metadaten; ergibt `id`.
3. **Edge Function `materials` / Aktion `start`** (Nutzer-JWT):
   - prüft die `id` (eigene Zeile, Status `uploading`);
   - erzeugt mit service_role **signierte Upload-URLs** für `quarantine/<uid>/<id>.pdf` (bzw. `-<n>.jpg`) und `.thumb.jpg`.
4. **Gerät:** lädt per `XMLHttpRequest` (Fortschritt über `upload.onprogress`) direkt in die Quarantäne. **[PRÜFEN]** Format und Header des Uploads auf signierte Upload-URLs (`uploadToSignedUrl`); Fortschritt per XHR.
5. **Edge Function `materials` / Aktion `finish`** (Nutzer-JWT):
   - lädt die Quarantänedateien (service_role) und prüft:
     - **Magic Bytes** `%PDF-` bzw. JPEG `FF D8 FF`;
     - Größe;
     - PDF mit `pdf-lib` öffnen: nicht verschlüsselt, Seitenzahl ≤ 40;
     - das Vorschau-JPEG.
   - Wenn alles stimmt: verschiebt nach `<owner>/<id>…` und ruft `finish_zettel_upload`. Der Status wird nach `moderation_settings` gesetzt: `pending` oder `visible`.
   - Wenn etwas nicht stimmt: löscht die Quarantänedateien, ruft `fail_zettel_upload` (Zeile wird gelöscht) und gibt eine klare Fehlermeldung zurück.
6. **Aufräumen:** Quarantänedateien, die älter als 24 h sind, und Zeilen, die länger als 24 h `uploading` bleiben, räumt der Purge-Job weg (5.4).

**Fehlermeldungen (Beispiele):**
- „Das ist keine PDF-Datei.“
- „Die Datei ist größer als 10 MB.“
- „Mehr als 40 Seiten.“
- „Die PDF ist passwortgeschützt.“
- „Höchstens 3 Klassen.“
- „Keine Verbindung – nochmal versuchen.“
- „Zu viele Uploads in kurzer Zeit.“

**Begründung Quarantäne vs. Upload durch die Function:**
- Große Dateien laufen nicht durch das Request-Limit der Function **[PRÜFEN: aktuelles Limit für Request-Größe und Laufzeit von Edge Functions]**.
- Der Fortschritt kommt nativ.
- Nichts ist sichtbar, bevor die Prüfung bestanden ist: Eine Zeile im Status `uploading` ist für niemanden lesbar, und Quarantäne-Pfade haben keine Lese-Policy.

### 4.3 Anzeige
- **Liste:** Karten mit Vorschaubild, Titel, Fach, Kategorie, Klassen-Chips (nur Anzeige), Stern-Zahl, Lesezeichen.
  - Alte Einträge: Vorschau = erstes Bild über den öffentlichen Link (wie heute).
  - Neue Einträge: Vorschaubild über signierte URL (10 min).
- **PDF:**
  - `pdf.js` (`pdfjs-dist`, exakt gepinnt) wird erst beim Öffnen nachgeladen, als zusätzliche Dateien in `dist/site/pdf/`.
  - Die Seiten werden als Canvas gezeichnet, ohne Ausführen von PDF-Skripten (pdf.js führt kein JavaScript aus; Formulare/Annotationen werden nur angezeigt).
- **Bilder:** im vorhandenen `PageSwiper`; neue Bilder werden beim Öffnen sofort als Blob geladen (60-s-Links).
- **Herunterladen:** Blob aus dem bereits geladenen Speicher als Datei sichern, über das vorhandene `saveBlob` bzw. die Teilen-Funktion.

### 4.4 Zugriffsschutz: signierte URLs vs. authentifizierter Endpunkt

| Kriterium | A: Private Storage + signierte URLs | B: Auth-Download-Endpunkt (Edge Function streamt die Datei) |
|---|---|---|
| Prüfung bei jedem Abruf | nur beim **Erzeugen** der URL (Storage-RLS) **[PRÜFEN: `createSignedUrl` wertet die Select-Policy mit dem Nutzer-JWT aus]** | bei **jedem** Abruf |
| Entzug wirkt | sofort für neue URLs; ausgestellte bleiben bis Ablauf gültig | sofort |
| Ablauf | frei wählbar (Plan: **60 s** für PDFs und Bild-Seiten, **10 min** für Vorschaubilder) | – |
| Performance | direkt vom Storage/CDN, schnell | jede Datei läuft durch die Function (langsamer, Speicher und Laufzeit der Function) |
| Kosten / Limits | Storage-Datenverkehr | Storage-Datenverkehr **plus** ein Function-Aufruf pro Abruf und Function-Datenverkehr |
| Aufwand | gering (supabase-js vorhanden) | höher |

**Empfehlung: A, gehärtet.**
- Signierte URLs nur über die App erzeugen: Das Gerät fordert sie mit dem Nutzer-JWT an, die Storage-RLS prüft (`can_read_zettel`).
- **60 Sekunden** Gültigkeit für PDFs und Bild-Seiten; der Viewer lädt die Datei sofort komplett in den Speicher. Ein abgelaufener Link stört die Anzeige also nicht.
- Links werden **nie** geteilt oder gespeichert; „Teilen“ teilt die Datei, nicht den Link.
- Vorschaubilder: 10 min, damit Listen flüssig bleiben (Vorschau = 1. Seite, geringes Risiko).

**Rest-Risiko A:** Wer die Berechtigung verliert, kann eine **in den letzten 60 s** erzeugte URL noch nutzen. Bereits heruntergeladene Dateien kann kein System zurückholen; das gilt auch für B.
- **[PRÜFEN]:** ob das Storage-CDN signierte Antworten über die Gültigkeit hinaus cacht. Falls ja, kürzere `cache-control` beim Ablegen setzen.
- **Ausnahme:** Sollte die Prüfung zeigen, dass `createSignedUrl` die RLS **nicht** mit Nutzerrechten auswertet, wird auf **B** gewechselt (Aktion `download` in derselben Function).

**Wann sich der Zugriff ändert:**
- **Klassen-Zuordnung ändern, Klasse im Profil wechseln, Klassengruppe verlassen:** ändert **nichts** am Zugriff (B1, B2).
- **Abmelden:** keine neuen Links für neue Einträge; alte öffentliche Einträge bleiben wie heute sichtbar (B9).
- **Eintrag im Papierkorb (`deleted`):** für andere sofort unsichtbar (nur Eigentümer und Admin). Endgültig: Die Datei wird gelöscht.
- **Abgelehnt / erneute Prüfung (`rejected`, `hidden`):** sofort unsichtbar für andere.
- **Konto gesperrt:** neue Uploads werden abgelehnt; die bestehenden Inhalte bleiben bis zur Admin-Entscheidung sichtbar (der Admin kann „alle Inhalte der Person verstecken“).

---

## 5. Löschen und Wiederherstellen

### 5.1 Vorläufig löschen (Papierkorb) – neue Einträge (`bucket='materials'`)
- **Durch den Eigentümer:** `delete_zettel(id)` setzt `status='deleted'`, `deleted_at=now()`, `deleted_by=auth.uid()`.
  - Sichtbar bleibt es nur für Eigentümer und Admin („Papierkorb“ unter „Meine Einträge“ in der Börse).
- **Durch den Admin:** zusätzlich `deleted_by_admin=true`, **Grund Pflicht**, Eintrag im Audit-Log.
- **Folgen:**
  - **Stimmen und Speicherungen** bleiben erhalten (sie wirken nicht, weil der Eintrag unsichtbar ist).
  - Gespeichertes zeigt „nicht mehr verfügbar“.
  - **Ausstehende Push-Zustellungen** zu diesem Eintrag werden storniert (`push_deliveries.status='cancelled'`).
  - **In-App-Benachrichtigungen** bleiben; ein Klick zeigt „nicht mehr verfügbar“.

### 5.1a Löschen alter Einträge (`bucket='zettel'`)
- Alte Bilder liegen öffentlich. Ein Papierkorb würde sie unter ihrem öffentlichen Link weiter erreichbar lassen.
- Darum gilt für alte Einträge **das heutige Verhalten**: Löschen durch den Eigentümer oder Entfernen durch den Admin ist **sofort endgültig** (Zeile weg, Bilder über die Purge-Queue gelöscht), mit Bestätigung „Kann nicht rückgängig gemacht werden“.
- Admin-Entfernen schreibt zusätzlich ins Audit-Log (mit Grund).

### 5.2 Wiederherstellen (nur Papierkorb)
- **Frist:** keine (B5). Gelöschtes bleibt im Papierkorb, bis der Admin es endgültig löscht.
- **Wer:**
  - Eigentümer (nur, wenn er selbst gelöscht hat, `deleted_by_admin=false`);
  - Admin (immer; Eintrag im Audit-Log).
- **Ergebnis:** Status wird `visible` oder, wenn vorher nicht freigegeben, `pending`. Stimmen und Speicherungen sind sofort wieder wirksam. Es gibt **keine** erneute „Neu“-Benachrichtigung.

### 5.3 Endgültig löschen
- **Wann:**
  - durch den Admin: „endgültig löschen“ für einzelne Einträge oder „Papierkorb leeren“, jeweils mit Bestätigung;
  - alte Einträge sofort (5.1a);
  - beim Kontolöschen der Person (Kaskade, Datenschutz).
- **Was passiert:**
  - Die `zettel`-Zeile wird gelöscht. Stimmen, Speicherungen und Meldungen gehen per `on delete cascade` mit.
  - Ein `AFTER DELETE`-Trigger auf `zettel` legt **alle** Pfade (`file_path`, `image_path`, `more_paths`, `thumb_path`) mit ihrem Bucket in `storage_purge_queue`. Das gilt auch beim Kaskaden-Löschen über das Konto; dadurch entstehen keine verwaisten Dateien.
  - In-App-Benachrichtigungen mit `data.zettel_id` werden gelöscht. Push-Zustellungen dazu sind bereits storniert.
  - Eintrag im Audit-Log (Akteur: Admin oder „Job“).

### 5.4 Purge-Job und Schutz vor verwaisten Dateien
- Ein **pg_cron**-Job läuft täglich nachts **[PRÜFEN: pg_cron im Free-Projekt aktivierbar]** und ruft per `pg_net` die Function `materials` mit der Aktion `purge` auf (mit einem geheimen Job-Token, siehe 8.1).
- Die Function arbeitet in dieser Reihenfolge:
  1. `purge_due()` löscht nur Zeilen, die länger als 24 h `uploading` stehen (abgebrochene Uploads). Der Papierkorb bleibt (B5). Der Trigger füllt die Queue.
  2. Dateien aus `storage_purge_queue` löschen (service_role, im jeweiligen Bucket). Bei Erfolg wird die Queue-Zeile entfernt, bei Fehler `attempts+1`; ab 5 Versuchen entsteht ein Admin-Ereignis.
  3. Quarantäne-Ordner: Objekte, die älter als 24 h sind, löschen.
  4. **Wöchentlicher Abgleich** (nur Bucket `materials`): Objekte ohne passende Zeile, älter als 24 h, kommen in die Queue. Der öffentliche Bucket `zettel` wird **nicht** automatisch abgeglichen (B9).
- **Ohne pg_cron:** Im Admin gibt es den Knopf „Aufräumen jetzt“, der dieselbe Aktion auslöst.
- **Speicheranzeige im Admin:** belegter Speicher gesamt und davon Papierkorb, damit der Betreiber rechtzeitig leert oder aufrüstet.

### 5.5 Versionshistorie
- **Phase 1: keine Datei-Ersetzung.** Änderbar sind nur Titel, Beschreibung, Fach, Kategorie und Klassen (`update_zettel_meta`, `updated_at`).
- Eine neue Datei bedeutet: neuen Eintrag hochladen, den alten löschen.
- Wer gespeichert hat, bekommt ab Phase 2 optional eine Nachricht bei Änderungen.
- **Später möglich:** Datei-Historie. Nicht Teil dieses Plans.

---

## 6. Moderation (ab Phase 1)

### 6.1 Einstellungen und Statuswerte
- **Einstellung `moderation_settings` (`boerse`):**
  - Standard `erste` mit `first_n = 2` (B4): Die ersten 2 **freigegebenen** Einträge einer Person (`profiles.approved_count`) müssen geprüft werden, danach geht alles sofort live.
  - Ersetzt die heute fest eingebaute Regel „erste 3“ im Trigger `zettel_before_insert`.
  - Umstellbar im Admin (`aus` / `erste` / `alle`).
- **Status und Übergänge:** siehe Tabelle in 3.1. Die Klassen-Zuordnung hat **keinen** Einfluss auf die Moderation oder die Sichtbarkeit nach Freigabe.

### 6.2 Admin-Oberfläche in Phase 1
- Die bestehende Freigabe-Liste der Börse (Profil → Admin) wird zur **Börsen-Moderation**:
  - Tabs Ausstehend, Erneut prüfen, Abgelehnt, Papierkorb.
  - Pro Eintrag: Kategorie, Fach, Titel, Klassen, Uploader-Name, Datum, Meldegründe.
  - **Ansehen:** PDF-Viewer oder Bilder; der Admin darf per `can_read_zettel` auch nicht freigegebene Inhalte lesen.
  - **Aktionen:** Freigeben, Ablehnen (Grund **Pflicht**, Auswahl oder Freitext), Erneut prüfen, Entfernen, Wiederherstellen, endgültig löschen, Klassen korrigieren.
  - Jede Aktion schreibt das Audit-Log.
- Der Eigentümer sieht seinen Status mit Grund am Eintrag („Abgelehnt: …“).
- **Admin-Hinweis in Phase 1 ohne Push:** Die Zahl offener Moderationsaufgaben steht als Kachel im Admin und als Punkt am Profil-Reiter (nur für Admins, per RPC `admin_open_count()`).

**Phase 3** erweitert das um Nutzer-Meldungen, Ereignisse, Benutzerliste und Filter.

---

## 7. Benachrichtigungen: In-App-Center und Erinnerungen (Phase 2)

### 7.1 Tabellen (`benachrichtigungen.sql`)
```sql
notifications (
  id uuid pk default gen_random_uuid(),           -- eindeutige Ereignis-ID
  user_id uuid not null references auth.users on delete cascade,
  category text not null check (category in ('lernen','pruefung','motivation','klasse','system')),
  type text not null check (char_length(type) <= 40),
  title text not null check (char_length(title) <= 120), body text check (char_length(body) <= 300),
  link text check (char_length(link) <= 200),      -- app-interner Hash-Link, z. B. '#zettel=<id>'
  data jsonb not null default '{}',               -- z. B. {zettel_id, subject_id}
  dedupe_key text not null,                        -- z. B. 'zettel:<id>', 'exam:<entry>:d1', 'bundle:lernzettel:<fach>:<datum>'
  group_count int not null default 1,
  created_at timestamptz default now(), updated_at timestamptz default now(), read_at timestamptz,
  unique (user_id, dedupe_key)
);
notification_settings (
  user_id uuid pk references auth.users on delete cascade,
  push_enabled boolean not null default false,
  cats jsonb not null default '{"lernen":true,"pruefung":true,"motivation":true,"mitschrift":true,"lernzettel":true,"karteikarten":true,"quiz":true,"gespeichert":true}',
  remind_at time not null default '17:00', quiet_from time default '21:30', quiet_to time default '07:00',
  tz text not null default 'Europe/Berlin' check (tz in ('Europe/Berlin')),   -- erweiterbar
  updated_at timestamptz default now()
);
```
Die Kategorie `klasse` heißt in der App „Klassen“ und umfasst Nachrichten zu Börsen-Einträgen, die einer der eigenen Klassen zugeordnet sind (plus heutige Klassen-Hinweise wie Duelle). Es ist **kein** eigener Bereich.

**Rechte:**
- Lesen, `read_at` setzen und löschen nur für eigene Zeilen (RPCs `mark_read(ids)`, `mark_all_read()`, `delete_notifications(ids)`).
- **Einfügen nur über die security-definer-Funktion `notify(...)`**, kein Insert-Grant für Clients.
- Einstellungen: nur eigene Zeile (RPCs `get_/save_notification_settings`).

### 7.2 Erzeugung
- **`notify(user, category, type, title, body, link, data, dedupe_key)`:**
  - Prüft die Kategorie-Einstellung.
  - `insert … on conflict (user_id, dedupe_key) do update set group_count = group_count + 1, title = …, read_at = null, updated_at = now()`. Das ist gleichzeitig **Dedupe und Bündelung**.
- **Neuer Börsen-Eintrag** (Trigger beim Übergang zu `visible`, auch nach Moderation):
  - **Nur wenn Klassen gewählt sind** (`cohorts <> '{}'`). Ohne Klasse: keine Benachrichtigung; der Eintrag ist trotzdem für alle in der Börse (B1).
  - **Empfänger (B11):** jede Person, deren **Profil-Klasse** (`degree-track-grade` aus `user_state.state.profile`, gelesen nur in dieser security-definer-Funktion; gleiche Regel wie `cohortOf` in der App) in `cohorts` steht,
    - **außer** dem Uploader,
    - **die das Fach haben** (`subject_id` ∈ `profile.subjects`; ist die Fächerliste leer, zählt es als „hat das Fach“),
    - und die die Kategorie (`mitschrift`/`lernzettel`) in den Einstellungen eingeschaltet haben.
  - **Dedupliziert:** Jede Person bekommt höchstens eine Nachricht pro Eintrag, auch wenn mehrere Klassen passen (`unique (user_id, dedupe_key)`).
  - **Bündelung:** Schlüssel `bundle:<category>:<subject_id>:<YYYY-MM-DD>`. Text: eine Nachricht nennt Titel, Fach und Kategorie; bei mehreren: „3 neue Lernzettel in Mathe“, Link auf die Börse mit passendem Filter.
  - **Zugriff unabhängig:** Die Nachricht enthält nur einen Link. Ob man den Eintrag öffnen kann, entscheidet allein `can_read_zettel` – für alle Angemeldeten gleich. Wer keine Nachricht bekommt, sieht den Eintrag trotzdem.
  - **Spam-Schutz:** höchstens 3 Klassen pro Eintrag; Benachrichtigung erst nach Freigabe; höchstens 5 benachrichtigende Einträge pro Uploader und Tag (weitere erscheinen nur in der Börse).
  - **Nachträglich ergänzte Klassen** (`update_zettel_meta`/`admin_set_cohorts`): nur die neu hinzugekommenen Klassen werden benachrichtigt, einmal pro Person und Eintrag (Schlüssel `zettel:<id>`). Entfernte Klassen: nichts passiert.
- **Gespeichertes geändert** (`update_zettel_meta`): Nachricht an Speichernde mit Einstellung `gespeichert`, Schlüssel `saved-update:<id>:<datum>`.
- **Erinnerungen** (`run_reminders()`, pg_cron **stündlich**, security definer):
  - **Prüfung:** Klausuren aus `user_state.state.planner.entries` (`kind='exam'`, Datum) **und** übernommene Klassentermine. 3 Tage, 1 Tag und am Tag selbst, jeweils zur `remind_at`-Stunde in `Europe/Berlin`. Schlüssel `exam:<entry_id>:d3|d1|d0`.
  - **Lernen:** zur `remind_at`-Stunde, wenn heute noch keine XP im Log stehen. Schlüssel `learn:<datum>`.
  - **Wochenrückblick** (Phase 5): Schlüssel `week:<ISO-Woche>`.
  - Zeit immer mit `now() at time zone tz`; der Sommerzeit-Wechsel ist getestet.
- **Motivation** (Serie, Level, Abzeichen): entsteht im Gerät bei der Aktion (Toast wie heute) und wird per RPC `notify_self(type, key)` mit festem Schlüssel eingetragen (z. B. `level:7`, `streak:14`). Eine Positivliste der Typen, höchstens 10 pro Tag.
- **System:** Admin-RPC `admin_broadcast(title, body)` an alle; im Audit-Log.

### 7.3 Oberfläche
- **Glocke** im Kopf (`Header.js`) mit Zähler (`unread_count()`). Beim App-Start, beim Zurückkehren in den Vordergrund und alle 60 s im Vordergrund.
- Optional live über Realtime `postgres_changes` auf `notifications` (eigene Zeilen) **[PRÜFEN: Realtime-Publikation und RLS für die Tabelle]**.
- **Center** als Overlay:
  - Filter-Chips nach Kategorie.
  - Ungelesene hervorgehoben; Datum und Uhrzeit (deutsch, Berliner Zeit).
  - Als gelesen markieren, alle gelesen, löschen.
  - Ein Klick öffnet den Hash-Link: Börsen-Eintrag, Thema, Planer oder Klasse.
- **Einstellungen:** Profil → Profil → „Benachrichtigungen“, Felder wie oben; Push-Schalter ab Phase 4.

---

## 8. Push: Infrastruktur, VAPID, zuverlässige Zustellung (Phase 4)

### 8.1 Einrichtung (einmalig, Betreiber, mit Klick-Anleitung)
1. **Erweiterungen:** Supabase → Database → Extensions: `pg_cron` und `pg_net` einschalten **[PRÜFEN: im Free-Projekt verfügbar]**.
2. **Edge Functions anlegen:** Supabase → Edge Functions → „Deploy a new function“ → Code aus `supabase/functions/<name>/index.ts` einfügen; einmal für `materials` (Phase 1) und `push` (Phase 4) **[PRÜFEN: Erstellen/Deployen über den Dashboard-Editor verfügbar; sonst Supabase CLI auf dem PC]**.
3. **Job-Token:**
   - In Vault ein zufälliges Token anlegen (SQL im Editor: `select vault.create_secret(gen_random_uuid()::text, 'job_token')`).
   - Die Functions lesen es per Service-RPC und prüfen den Header `x-job-token` bei Cron-Aufrufen.
   - **[PRÜFEN: Supabase Vault im Projekt aktiv]**
4. **VAPID-Schlüssel erzeugen:**
   - Im Admin-Bereich auf „Push einrichten“ tippen. Das ruft die Function `push` mit der Aktion `setup` auf (**nur mit Admin-JWT**, serverseitig `is_admin()`).
   - Die Function erzeugt **serverseitig** ein ECDSA-P-256-Schlüsselpaar (WebCrypto in Deno) und speichert den **privaten Schlüssel in Vault** (`vault.create_secret(…, 'vapid_private')`). Den **öffentlichen Schlüssel** und den Kontakt (`mailto:` der öffentlichen Feedback-Adresse) speichert sie in der Tabelle `push_config` (lesbar über die RPC `push_public_key()`).
   - Der private Schlüssel verlässt den Server nie: kein Frontend, kein Chat, kein Commit. Im Audit-Log steht nur „Push-Schlüssel erzeugt“ ohne Wert.
   - **Ausweichweg**, falls Vault oder Schlüsselerzeugung in der Function nicht geht: Der Betreiber erzeugt das Paar **auf dem PC** (`npx web-push generate-vapid-keys`) und trägt es unter Edge Functions → **Secrets** als `VAPID_PRIVATE_KEY`/`VAPID_PUBLIC_KEY` ein; den öffentlichen Schlüssel liest die App dann über die Function.

**Wartung:**
- **Schlüssel rotieren:** „Push-Schlüssel erneuern“ im Admin (bestätigen). Ein neues Paar entsteht, alle bestehenden Abos werden ungültig.
  - Die App erkennt den neuen öffentlichen Schlüssel (`push_public_key()` ≠ der im Abo gemerkte) und meldet sich beim nächsten Öffnen still neu an, wenn Push eingeschaltet ist und die Erlaubnis besteht.
  - Eintrag im Audit-Log.
- **Monitoring:**
  - Admin-Kachel „Push“: letzter erfolgreicher Versand, Fehlerquote 24 h, tote Abos.
  - Admin-Ereignis bei einer Fehlerquote > 50 % in 1 h oder wenn der Cron 2 h lang nicht lief.
- **Kontakt-Adresse** im VAPID-`sub`: öffentliche Feedback-Adresse aus `src/config.js` (keine private E-Mail).

### 8.2 Tabellen (`push.sql`)
```sql
push_config (id int pk check (id = 1), public_key text not null, subject text not null, created_at, rotated_at);  -- privater Schlüssel: Vault
push_subscriptions (
  id uuid pk, user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique, p256dh text not null, auth text not null,
  key_version int not null,                       -- passt zu push_config (Rotation)
  is_admin_channel boolean not null default false,
  user_agent text check (char_length(user_agent) <= 200),
  created_at, last_success_at, failure_count int not null default 0, disabled_at timestamptz
);
push_deliveries (                                  -- Outbox: getrennt von notifications
  id uuid pk default gen_random_uuid(),
  source text not null check (source in ('notification','admin_event')),
  source_id text not null,                         -- notifications.id bzw. admin_events.id
  subscription_id uuid not null references push_subscriptions on delete cascade,
  status text not null default 'queued' check (status in ('queued','sending','sent','failed','dead','cancelled')),
  attempts int not null default 0, next_attempt_at timestamptz not null default now(),
  locked_until timestamptz, last_status int, last_error text check (char_length(last_error) <= 300),
  created_at, sent_at,
  unique (source, source_id, subscription_id)      -- ein Versand pro Ereignis und Gerät
);
```
**Rechte:**
- Abos: Die eigene Zeile anlegen und löschen geht nur über RPCs (`save_push_subscription`, `remove_push_subscription`); die Endpoint-Länge wird geprüft.
- `push_deliveries`/`push_config`: kein Client-Zugriff; der öffentliche Schlüssel kommt über die RPC.

### 8.3 Ablauf: Nachricht ≠ Zustellung
1. **Nachricht entsteht** (`notify`, `admin_event`): Die DB-Transaktion legt die Nachricht an, **und im selben Commit** per Trigger je aktivem Abo eine `push_deliveries`-Zeile.
   - Nur wenn `push_enabled` gilt und die Kategorie für Push erlaubt ist.
   - `next_attempt_at` wird auf das Ende der Ruhezeit gesetzt, falls die Nachricht in die Ruhezeit fällt.
   - Bei Bündelung (Update statt Insert): **keine** zweite Zustellung, wenn die erste noch `queued` ist (sie wird bei Versand mit dem aktuellen Text gesendet). Ist sie schon `sent`, entsteht höchstens **eine** weitere Zustellung pro Bündel und Stunde.
2. **Dispatcher** (Function `push`, Aktion `dispatch`):
   - **Auslöser:**
     - sofort per `pg_net`-Aufruf aus dem Trigger (nach Commit, asynchron);
     - **plus** ein Cron alle **5 Minuten** als Sicherheitsnetz für Wiederholungen und verlorene Auslöser.
   - **Abholen:**
     `update push_deliveries set status='sending', locked_until=now()+interval '2 min', attempts=attempts+1 where id in (select id from push_deliveries where status in ('queued','failed') and next_attempt_at <= now() and (locked_until is null or locked_until < now()) order by next_attempt_at limit 100 for update skip locked) returning …`
     Das ist sicher gegen parallele Läufe.
   - **Senden** per Web-Push (VAPID, Verschlüsselung `aes128gcm`) **[PRÜFEN: Deno-taugliche, gepflegte Web-Push-Bibliothek, z. B. über `jsr:`/`npm:`; Entscheidung in Phase 4 vor dem Bau]**.
     - Header: `TTL` (Klassen/Lernen 12 h, Prüfung 24 h, Admin 6 h), `Urgency` (normal/high), **`Topic`** = gekürzte Ereignis-ID (der Push-Dienst ersetzt eine noch nicht zugestellte Nachricht mit gleichem Topic).
     - Payload: `{id, title, body, link, tag}` ohne personenbezogene Daten.
   - **Ergebnis:**

| Antwort | Folge |
|---|---|
| 201/202 | `sent`, `sent_at`, Abo `last_success_at`, `failure_count=0` |
| 404/410 | Abo ungültig: `disabled_at=now()`, Zustellung `dead`, alle offenen Zustellungen dieses Abos `cancelled` |
| 413 | Payload zu groß: `dead` + Admin-Ereignis (Programmfehler) |
| 429/5xx/Netzwerkfehler | `failed`, `next_attempt_at` per Backoff: 1 min, 5 min, 30 min, 2 h, 6 h; nach **5 Versuchen** `dead` |

3. **Absturz** während des Sendens: Die Sperre `locked_until` läuft nach 2 min ab, der nächste Lauf versucht erneut.
   - Das ergibt **höchstens-einmal pro Ereignis und Gerät** in der Datenbank. Beim Push-Dienst ist im seltenen Absturzfall eine **zweite Zustellung** möglich (at-least-once).
   - Gegenmittel: **`Topic`-Header** (Ersetzen beim Push-Dienst) und im Service Worker **`tag` = Ereignis-ID** mit `renotify:false`. Ein Doppel ersetzt die angezeigte Benachrichtigung, statt eine zweite zu zeigen.
   - Der Service Worker merkt sich zusätzlich die letzten 50 IDs (Cache Storage) und verwirft Doppelte.
4. **Abbestellen:** Push aus → RPC `remove_push_subscription` plus `pushManager.unsubscribe()`; offene Zustellungen werden `cancelled`.

### 8.4 Service Worker (`sw.js`, neue Datei auf GitHub Pages neben `index.html`)
- `push`: Payload lesen, Dedupe (letzte IDs), `showNotification(title, {body, icon:'icon-192.png', badge, tag:id, data:{link}})`.
- `notificationclick`: offenes Paukbar-Fenster fokussieren und den Link setzen, sonst `clients.openWindow('./' + link)`.
- `pushsubscriptionchange`: neu abonnieren und die RPC aufrufen, wenn möglich.
- **Kein** Offline-Cache, damit der bestehende Update-Mechanismus (Update-Banner, `paukbar-build`) unverändert bleibt.
- **iPhone:** Push nur, wenn die App auf dem Home-Bildschirm installiert ist (iOS ab 16.4). Die App zeigt das beim Push-Schalter an und verlinkt die vorhandene Install-Anleitung.
- **Erlaubnis** wird nur nach Tipp auf „Push aktivieren“ angefragt.

### 8.5 Admin-Push
- Eigener Schalter in den Admin-Einstellungen; Abo mit `is_admin_channel=true` (nur, wenn `is_admin()` beim Speichern).
- Admin-Ereignisse der Schwere `wichtig`/`kritisch` erzeugen Zustellungen an Admin-Abos.
- Texte ohne personenbezogene Daten („Neuer Eintrag wartet auf Freigabe“, „3 Meldungen zu einem Eintrag“).
- Bündelung: höchstens 1 Admin-Push pro Ereignisart und 15 Minuten.

---

## 9. Admin-Ereignisse und Protokoll

### 9.1 `admin_events` (ab Phase 3; Phase 1 zeigt offene Moderationsaufgaben über `admin_open_count()`)
```sql
admin_events (id uuid pk, kind text not null, severity text not null check (severity in ('info','wichtig','kritisch')),
              subject_type text, subject_id text, data jsonb not null default '{}',   -- keine E-Mails/Inhalte
              dedupe_key text unique, created_at, handled_at, handled_by uuid)
```

| Ereignis | Quelle | Schwere |
|---|---|---|
| `user_signed_up` | Trigger `handle_new_user` (Daten: nur Benutzer-ID) | info |
| `signups_burst` (> 10 in 1 h) | Trigger mit Zählung | wichtig |
| `class_created` | `create_class` | info |
| `content_pending` | Statuswechsel eines Börsen-Eintrags zu `pending` | wichtig |
| `content_reported` (3 Meldungen → `hidden`) | Trigger | wichtig |
| `user_reported` | `report_user` | wichtig |
| `upload_burst` (Ratenlimit erreicht) | `begin_zettel_upload` | wichtig |
| `join_bruteforce` (`too_many_attempts`) | `join_class` | wichtig |
| `upload_error` (Prüfung fehlgeschlagen, Häufung) | Function `materials` | info / kritisch ab 10 pro Stunde |
| `purge_failed`, `push_failing`, `cron_stale` | Functions/Jobs | kritisch |
| `admin_flag_changed` | Trigger `profiles_guard` | kritisch |

### 9.2 `audit_log` (ab Phase 1, siehe 3.1)
- **Nur Einfügen:** Es gibt keine RPC zum Ändern oder Löschen, die Tabelle ist für alle Clients gesperrt.
- **Lesen:** Admin über `admin_audit_log(filter)`.

---

## 10. Konsistenzprüfung

| Prüfpunkt | Ergebnis / Regel |
|---|---|
| **Eine Börse** | Nur die Tabelle `zettel` und die Börse im Zettel-Reiter. Kein Material-Bereich im Klasse-Reiter, keine Tabelle pro Klasse, keine zweite Liste (B7, B8). |
| **Eine Lesefunktion** | `can_read_zettel()` wird von Tabellen-RLS, Storage-Policy, `list_boerse`, `my_saved_zettel`, Vote-/Save-Policies und dem Moderations-Viewer genutzt; keine zweite Wahrheit. |
| **Klasse ≠ Zugriff** | `cohorts` kommt in **keiner** Policy, keinem Storage-Recht und keiner Lese-RPC als Bedingung vor – nur in `list_boerse` (Filter, nur innerhalb des ohnehin Lesbaren) und in `notify` (Empfänger). pglite-Test: Person ohne Klasse und Person aus anderer Klasse lesen denselben freigegebenen Eintrag. |
| **Alte Einträge** | `bucket='zettel'`: Lesbarkeit identisch zu heute (Vergleichstest), Bilder bleiben im öffentlichen Bucket, kein Verschieben, kein automatischer Abgleich. |
| **Schreibwege** | `zettel`: nur RPCs/Function (Client-Insert und -Delete entfallen). Stimmen/Speichern: eigene Zeilen + Lesbarkeit. `notifications`: nur `notify()`. `push_deliveries`: nur Trigger + Dispatcher. `audit_log`/`admin_events`: nur Funktionen. |
| **SQL-Dateien zusammen** | `schema.sql` wird angeglichen (gleiche Policy `zettel_read` über `can_read_zettel`, keine Client-Insert-Grants, neue Statuswerte, Moderations-Regel), damit erneutes Ausführen von `schema.sql` die Erweiterung aus `boerse.sql` nicht zurückdreht. pglite-Test: alle Dateien in Reihenfolge **zweimal** ausführen, Endzustand gleich. |
| **Fremdschlüssel / Kaskaden** | `zettel.owner → auth.users` (cascade) mit Purge-Queue-Trigger. Votes/Saves/Reports → `zettel` (cascade). `notifications`/`settings`/`subscriptions` → `auth.users` (cascade). `push_deliveries.subscription_id` → cascade. Benachrichtigungen zu Einträgen: Aufräumen per `data->>'zettel_id'` beim endgültigen Löschen (kein FK, weil es mehrere Quellentypen gibt). Kein FK zu `classes`: Klassen sind feste Werte, keine Gruppen. |
| **Eindeutigkeit** | votes/saves/reports per Primärschlüssel (eine pro Person). `notifications (user_id, dedupe_key)`. `push_deliveries (source, source_id, subscription_id)`. `push_subscriptions.endpoint`. `zettel.file_path`. `storage_purge_queue (bucket, path)`. `admin_events.dedupe_key`. |
| **Klassenwechsel** | Profil-Klasse ändern oder Klassengruppe verlassen ändert keine Leserechte; nur künftige Benachrichtigungen und die Filter-Vorauswahl. Ein Eintrag behält seine `cohorts`, bis Eigentümer oder Admin sie ändern. |
| **Admin** | überall `is_admin()`/`require_admin()`; Admin liest nicht freigegebene Inhalte nur in Moderations-RPCs und über `can_read_zettel` (Admin-Zweig). Es gibt keine Admin-RPC, die `user_state` einzeln liefert; Profil-Klasse und Fächer für Benachrichtigungen liest nur die security-definer-Funktion `notify`. |
| **Service-Rolle** | nur in Edge Functions; Service-RPCs (`finish_*`, `fail_*`, `purge_due`, `push_*_service`) sind `revoke all from public, anon, authenticated` + `grant to service_role`. |
| **Cron-Aufrufe** | Die Functions prüfen das Job-Token aus Vault; Nutzer-Aktionen brauchen ein gültiges Nutzer-JWT; `setup`/`rotate` brauchen Admin. |
| **Ältere App-Versionen** | Lesen der Börse funktioniert weiter (gleiche Spalten, `visible`). Teilen und Löschen geben bis zum Neuladen eine Fehlermeldung. Alte Admin-RPCs bleiben bis Phase 3. |
| **Zeitzonen** | Server rechnet mit `Europe/Berlin` und speichert `timestamptz`; das Gerät zeigt deutsch an. |
| **Claude-Version** | Kein Server, alle neuen Funktionen sind dort aus (wie bei Duellen), der Build-Stub für `supabase.js` bleibt. |

---

## 11. Betriebskosten

Hinweis: **Keine festen Preise.** Kontingente und Preise legt Supabase fest und ändert sie gelegentlich. Vor Phase 1 und Phase 4 werden die aktuellen Werte auf der Supabase-Preisseite und im Projekt unter „Usage“ geprüft. Zahlen unten sind **Stand meines Wissens** und nur zur Größenordnung.

| Baustein | Einordnung | Bemerkung |
|---|---|---|
| Service Worker, Web-Push-Versand über die Push-Dienste der Browser | **Ohne zusätzliche Kosten** | Die Push-Dienste (Google, Mozilla, Apple) berechnen Absendern nach meinem Wissen nichts; kein Konto nötig. |
| pdf.js, pdf-lib, Web-Push-Bibliothek | **Ohne zusätzliche Kosten** | Open Source, gepinnt. |
| GitHub Pages (Website-Dateien) | **Ohne zusätzliche Kosten** (im üblichen Rahmen) | Nutzungsregeln von GitHub beachten. |
| Gmail-SMTP für Codes | **Ohne zusätzliche Kosten**, mit Versandlimit | unverändert |
| Supabase Datenbank (Tabellen, Benachrichtigungen, Logs) | **Im Gratis-Tarif, abhängig von Limits** | DB-Größe begrenzt (Stand: einige Hundert MB). Die Größe wächst mit `notifications`; Gegenmittel: gelesene Nachrichten nach 90 Tagen löschen (Purge-Job). |
| Supabase Storage (PDFs, Bilder, Vorschaubilder) | **Im Gratis-Tarif, abhängig von Limits** | Speicher begrenzt (Stand: ca. 1 GB). Größter Verbraucher. 10 MB/PDF-Grenze; Admin-Kachel „Speicher“. |
| Datenverkehr (Downloads) | **Im Gratis-Tarif, abhängig von Limits** | Monatliches Kontingent. Vorschaubilder statt PDFs in Listen; PDF erst beim Öffnen. |
| Edge Functions | **Im Gratis-Tarif, abhängig von Limits** | Aufrufe pro Monat begrenzt. Schätzung: Upload 2 Aufrufe, Purge 1/Tag, Dispatch: Trigger + Cron alle 5 min (≈ 8 600/Monat), also deutlich unter dem Kontingent, das ich kenne (Stand: Hunderttausende). |
| pg_cron, pg_net, Vault | **Im Gratis-Tarif, abhängig von Limits** (Rechenzeit der DB) | Verfügbarkeit **[PRÜFEN]**. |
| Pausieren inaktiver Gratis-Projekte | **Im Gratis-Tarif, abhängig von Limits** | Nach längerer Inaktivität (Stand: 7 Tage) pausiert das Projekt; dann laufen keine Jobs und kein Push. Bei aktiver Nutzung unkritisch. |
| Überschreiten der Kontingente | **Potenziell kostenpflichtig** | Im Free-Plan wird nach meinem Wissen nicht automatisch abgerechnet, sondern eingeschränkt. Zahlen würde man erst nach bewusstem Wechsel auf einen bezahlten Plan. |
| Wachstum (viele Nutzer/PDFs) | **Erst bei größerer Nutzung kostenpflichtig** | Dann Entscheidung des Betreibers für einen bezahlten Supabase-Plan oder eine Speicher-Begrenzung. |
| OCR über externe Dienste | **Potenziell kostenpflichtig**, daher **nicht** vorgesehen | Später nur kostenlos im Gerät (Tesseract.js) oder gar nicht. |
| Native App (Apple/Google-Store, APNs/FCM) | **Potenziell kostenpflichtig** (Entwicklerkonten) | Nicht Teil dieses Plans. |

**Fazit Kosten:** Mit den eingebauten Grenzen ist der Betrieb für eine Schule mit einigen Klassen **voraussichtlich** im Gratis-Rahmen möglich. **Garantiert ist das nicht**; die Speicher- und Datenverkehrs-Kacheln im Admin machen es früh sichtbar.

---

## 12. Sicherheitsbewertung

| Risiko | Maßnahme | Rest-Risiko |
|---|---|---|
| Nicht angemeldete Personen sehen neue PDFs/Bilder | privater Bucket `materials`, Storage-RLS mit `can_read_zettel` (nur angemeldet), kurze signierte URLs, keine öffentlichen Links | ≤ 60 s Gültigkeit erzeugter Links; heruntergeladene Dateien nicht rückholbar |
| Alte Börsen-Bilder öffentlich | bewusst unverändert (B9); Löschen alter Einträge bleibt sofort endgültig (5.1a) | wie heute: wer einen alten Link kennt, kann das Bild öffnen, solange es existiert. Änderung nur mit Zustimmung (E12) |
| Klassen-Zuordnung als Zugriffs-Lücke | `cohorts` steht in keiner Policy (Konsistenztest) | – |
| Klassen-Zuordnung als Spam-Hebel | feste Klassenliste, höchstens 3 Klassen, Benachrichtigung erst nach Freigabe, Tageslimit pro Uploader, Bündelung, Admin kann Klassen korrigieren | Missbrauch bis zur Moderation bei Personen nach den „ersten 2“ |
| Manipulierte Dateien | Quarantäne, Magic Bytes, PDF-Parsen, Grenzen, Anzeige nur über pdf.js (kein Skript), kein `<embed>` | Unbekannte Schwachstellen in pdf.js; Gegenmittel: gepinnte, aktuelle Version |
| Selbst-Admin | Spalten-Grant nur `newsletter`, Trigger `profiles_guard`, Audit + kritisches Ereignis | Wer Zugang zum Supabase-Dashboard hat, ist faktisch Admin (Betreiber-Konto schützen: starkes Passwort, 2FA) |
| Admin-Daten-Leck | nur RPCs mit `require_admin()`, `revoke all` auf Admin-Tabellen, pglite-Tests „Nicht-Admin bekommt nichts“ | – |
| Datenschutz Lernstände | Admin sieht keine Einzel-Lernstände (Datenkatalog 2.3); Profil-Klasse und Fächer liest nur `notify` serverseitig | – |
| Spam / Missbrauch | Ratenlimits (Upload, Melden, `notify_self`), Bündelung, Moderation „erste N“, Sperre | Gezielter Missbrauch; Gegenmittel: Melden + Admin |
| Push-Inhalte | keine personenbezogenen Daten in Payloads; Topic/Tag ohne Klartext | Sperrbildschirm zeigt Titel (z. B. „Neuer Lernzettel in Mathe“) |
| Geheimnisse | Service-Key nur in Functions; VAPID privat in Vault; Job-Token in Vault; nichts in Code/Chat/Commits | Betreiber-Dashboard-Zugang |
| Verwaiste Dateien | Purge-Queue per Trigger, täglicher Job, wöchentlicher Abgleich (nur privater Bucket) | Bis zu 1 Tag Verzögerung |
| Doppelte Push | Outbox mit Unique, Sperre, Topic + Tag + SW-Dedupe | Sehr selten doppelte Anzeige nach Absturz (meist ersetzt) |
| Urheberrecht / Personen in Mitschriften | Pflicht-Bestätigung, neue Einträge nur für angemeldete Nutzer, Melden, Moderation „erste 2“; Datenschutz-Text ergänzt | Verantwortung des Uploaders bleibt |

---

## 13. Phasen

### Phase 1 – Börse erweitern, vollständig abgesichert
**Inhalt:**
- `boerse.sql` (3.1–3.3): neue Spalten an `zettel`, `can_read_zettel`, RLS, privater Bucket + Policies, Stimmen, Speichern, Melden mit Grund, Ratenlimit, Papierkorb/Wiederherstellen, Purge-Queue, `moderation_settings`, `audit_log`, `profiles_guard`; `schema.sql` angeglichen.
- Edge Function `materials` (`start`, `finish`, `purge`).
- Fake und Supabase-Anbindung.
- UI (alles in der **bestehenden Börse** im Zettel-Reiter, kein neuer Bereich):
  - Filter **Fach, Kategorie (Mitschrift/Lernzettel), Klasse**; Sortierung neu/hilfreich; Karten mit Klassen-Chips, Stern und Lesezeichen;
  - Upload mit Kategorie, optionaler Mehrfach-Klassenwahl, PDF-Vorschau, Fortschritt und Fehlertexten;
  - PDF-Viewer + Download; Bilder wie heute im `PageSwiper`;
  - „Meine Einträge“ mit Status und Papierkorb; Abschnitt „Gespeichert“;
  - **Admin: Börsen-Moderation** (6.2) mit Audit-Log.
- Täglicher Aufräum-Job (nur abgebrochene Uploads und Queue) oder Admin-Knopf; Papierkorb leert nur der Admin.
- Klasse-Reiter: **keine** Änderung.

**Zuerst prüfen:** die [PRÜFEN]-Punkte zu signierten Upload-URLs, `createSignedUrl` + RLS, Function-Limits, pg_cron, Vault und Dashboard-Deploy.

**Betreiber:**
- `boerse.sql` ausführen (und das angeglichene `schema.sql`, falls geändert);
- Function `materials` anlegen;
- `pg_cron` einschalten (optional);
- Website-Dateien hochladen: jetzt mehrere (`index.html` + `pdf/…`).

### Phase 2 – In-App-Benachrichtigungen, Einstellungen, Erinnerungen
**Inhalt:** `benachrichtigungen.sql` (7.1/7.2), `notify`, Trigger für neue Börsen-Einträge (Empfänger über `cohorts` + Fach), `run_reminders` (stündlich), Glocke, Center, Einstellungen, Deep-Links, `notify_self`, `admin_broadcast`.
**Betreiber:** SQL, `pg_cron`.

### Phase 3 – Admin-Ereignisse, Benutzerverwaltung
**Inhalt:** `admin.sql` (`admin_events`, `user_reports`, Benutzerliste nach Datenkatalog, Sperren mit Audit), Ereignisliste, Protokoll-Ansicht; alte Admin-RPCs (`admin_pending`, `admin_set_status`, `admin_delete`) entfernen.
**Betreiber:** SQL.

### Phase 4 – Push (Nutzer und Admin)
**Inhalt:** `push.sql`, Function `push` (`setup`, `rotate`, `dispatch`), Vault-Schlüssel, Outbox, Service Worker, Abo-Verwaltung, Ruhezeiten, Admin-Push, Monitoring.
**Zuerst prüfen:** Web-Push-Bibliothek für Deno.
**Betreiber:** `pg_net`, Function `push`, „Push einrichten“ im Admin antippen, Website-Dateien inkl. `sw.js`.

### Phase 5 – Erweiterungen
Wochenrückblick, Sortierung „Beliebt in deiner Klasse“ (nur Reihenfolge, kein Zugriffsfilter), geteilte Karteikarten/Quizze als weitere Börsen-Kategorie (gleiche Regeln: für alle Angemeldeten, Klassen nur zur Einordnung), OCR (im Gerät, kostenlos) + Volltextsuche, Datei-Versionen, Vorbereitung native App (`push_subscriptions.platform`, FCM/APNs als zweiter Versandkanal).

**Warum diese Reihenfolge:**
- Phase 1 bringt den größten Nutzen und enthält **alle** Sicherheitsmechanismen für Dateien: Zugriff, Prüfung, Moderation, Protokoll, Löschen.
- Phase 2 baut auf den Einträgen auf (Nachrichten zu neuen Uploads) und braucht keinen Push.
- Phase 3 erweitert die in Phase 1 schon funktionierende Moderation.
- Phase 4 hat den meisten Einrichtungsaufwand und nutzt Nachrichten (2) und Ereignisse (3).

---

## 14. Offene Entscheidungen (Betreiber)

| # | Frage | Vorschlag |
|---|---|---|
| E1 | Sichtbarkeit | **entschieden (B1):** alle angemeldeten Nutzer; Klasse nur Einordnung, Filter, Benachrichtigung |
| E2 | Grenzen pro Datei | **entschieden:** 10 MB, 40 Seiten; Fotos 6 pro Eintrag |
| E3 | Moderation | **entschieden:** „erste 2“ (einstellbar) |
| E4 | Papierkorb | **entschieden (B5):** leert sich nie automatisch, nur durch den Admin |
| E5 | Signierte Links | **entschieden:** 60 s (Vorschau 10 min) |
| E6 | Push-Schlüssel | serverseitig + Vault (Ausweichweg: Secrets im Dashboard mit Schlüssel vom PC) |
| E7 | Admin sieht | Kontodaten + Moderationsinhalte, keine Lernstände (2.3) |
| E8 | Karteikarten/Quizze teilen | Phase 5, als Börsen-Kategorie |
| E9 | Profilfotos | weiterhin keine (nur Avatare) |
| E10 | Speichern gelesener Nachrichten | 90 Tage, dann automatisch löschen |
| E11 | Website-Upload | ab Phase 1 mehrere Dateien statt einer (Liste kommt bei jeder Auslieferung) |
| E12 | Alte Börsen-Einträge | **entschieden (B9):** bleiben, wie sie sind (öffentlicher Bucket, Sichtbarkeit wie heute). Eine spätere Umstellung „nur für Angemeldete“ gibt es nur auf ausdrücklichen Wunsch, mit eigenem Plan. |
| E13 | Wer ist „Mitglied“ einer gewählten Klasse? | **Vorschlag:** wer diese Klasse (Bildungsgang + Jahrgang, z. B. „Fachabi Wirtschaft 12“) im Profil eingestellt hat – dieselbe Liste wie der heutige Börsen-Filter „Klasse“. Die Klassengruppe mit Beitrittscode (Klasse-Reiter) wird nicht verwendet. |
| E14 | Höchstzahl Klassen pro Eintrag | **Vorschlag:** 3 (z. B. Wirtschaft 12 + Gesundheit 12 + Wirtschaft 11) |

---

## 15. Tests, Doku, Auslieferung (jede Phase)

### Tests
- **SQL (pglite)** mit Stubs für `storage`, `realtime`, `vault`, `cron`/`net` (Aufrufe werden protokolliert statt ausgeführt).
- **Was die Tests abdecken:**
  - **Alte Einträge:** Lesbarkeit für anonym, angemeldet, Eigentümer, Admin exakt wie vor der Erweiterung (Vergleich der alten und neuen Regel).
  - **Neue Einträge:** nicht angemeldet: nichts lesbar (Tabelle + Storage-Policy); angemeldet: alles Freigegebene, **unabhängig von Klasse** (ohne Klasse, andere Klasse, gleiche Klasse lesen gleich).
  - `cohorts`: höchstens 3, nur gültige Werte; Filter liefert Einträge mit passender Klasse und ohne Klasse.
  - Eine Stimme pro Person.
  - Gelöscht oder abgelehnt: „nicht verfügbar“; alte Einträge sofort endgültig gelöscht.
  - Kaskade füllt die Purge-Queue (beide Buckets).
  - Moderation: unsichtbar bis zur Freigabe; Audit-Einträge.
  - Kein Selbst-Admin.
  - `schema.sql` + `boerse.sql` zweimal hintereinander: gleicher Endzustand.
  - Benachrichtigung: nur Personen mit passender Profil-Klasse und Fach; Uploader bekommt nichts; ohne Klasse niemand; Person mit zwei passenden Klassen nur einmal; nachträglich ergänzte Klasse nur einmal; Bündelung und Dedupe; Tageslimit.
  - Ruhezeit und Sommerzeit.
  - Outbox: Sperre, Backoff, 410 → Abo aus.
- **Fake-Server** spiegelt die Regeln.
- **e2e:** Upload mit Klassenwahl, Vorschau und Fortschritt, Fehlerfälle, Filter Fach/Kategorie/Klasse, Viewer, Stern, Lesezeichen, Papierkorb, Admin-Freigabe, alte Einträge weiter sichtbar, Center, Einstellungen, Push mit simuliertem Service Worker.
- **Echte Instanz:** Nach Einrichtung prüft Claude die Endpunkte mit einem Testkonto. Die Umgebung „Paukbar-Code“ darf den Supabase-Host erreichen; es werden keine Daten verändert außer Testmaterial, das danach gelöscht wird.

### Review und Doku
- Abschluss jeder Phase: 360 px hell/dunkel, frischer Review.
- Doku aktualisieren:
  - `docs/server-setup.md` (Klick-Wege);
  - `CLAUDE.md` (neue Regeln: Datenkatalog Admin, Börsen-Zugriff „Klasse ≠ Zugriff“, Push-Geheimnisse);
  - `PROJECT_STATUS.md`, `SESSION_NOTES.md`.

### Auslieferung
Reihenfolge immer:
1. SQL;
2. Functions;
3. Website-Dateien;
4. kurzer Test mit der Klasse.

---

**Empfehlung:** Mit **Phase 1** beginnen (E1–E5 und E12 sind entschieden; offen: E6–E11, E13, E14, Vorschläge siehe Tabelle). Davor als erster Arbeitsschritt die [PRÜFEN]-Punkte von Phase 1 gegen die echte Instanz klären; nur lesend, keine Änderungen ohne GO.

---

## 16. Abweichungen bei der Umsetzung (Phase 1, nach GO)

| # | Abweichung | Grund |
|---|---|---|
| U1 | **Keine eigene `boerse.sql`:** Die Erweiterung steht in `schema.sql` (Tabelle, Regeln, Funktionen) und `storage.sql` (Bucket `materials`). | Würde `schema.sql` später nochmal ausgeführt, hätte es eine separate `boerse.sql` zurückgedreht (alte Policy, Client-Insert). So bleibt alles konsistent; getestet: beide Dateien zweimal hintereinander. |
| U2 | **Phase 1 ohne pg_cron und Job-Token:** Aufräumen über „Aufräumen jetzt“ im Admin; nach „Entfernen“ und „Papierkorb leeren“ räumt die App automatisch auf. | Weniger Einrichtung; Cron kommt mit Phase 2 (Erinnerungen brauchen ihn ohnehin). |
| U3 | **Die Function prüft die Anmeldung selbst** (`auth.getUser`), der JWT-Schalter im Dashboard ist aus. Service-Key aus `SUPABASE_SERVICE_ROLE_KEY`, sonst `SUPABASE_SECRET_KEYS`. | Funktioniert mit alten und neuen API-Schlüsseln. |
| U4 | **Kein `upload_error`-/Admin-Ereignis in Phase 1;** Fehler sieht der Nutzer direkt. | Admin-Ereignisse sind Phase 3. |
| U5 | pdf.js 6.4.299 (legacy build) als `pdf/pdf.min.js` + `pdf/pdf.worker.min.js`; pdf-lib 1.17.1 nur in der Function. | `.js` wird von jedem Host mit JavaScript-Typ ausgeliefert. |
| U6 | Statuswerte in der Datenbank: `visible` = freigegeben, `hidden` = erneute Prüfung (alte Werte behalten). | Ältere App-Versionen laufen weiter. |
| U7 | E13 = Profil-Klasse, E14 = höchstens 3 Klassen (Vorschläge übernommen). | Betreiber: „Fang einfach an“. |

