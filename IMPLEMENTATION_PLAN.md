# Paukbar – Großes Update: Klassen-Materialien (PDF), Bewerten & Speichern, Benachrichtigungen, Push, Admin-Moderation

**Version 3 (Betreiber-Antworten eingearbeitet)** · Stand 2026-12-02 · **Status: Plan zur Freigabe – bis zum ausdrücklichen GO wird kein Code geändert.**
**Grundlage:**
- Code-Stand `c3f688f`: `supabase/schema.sql`, `storage.sql`, `klasse.sql`, `src/server/*`, `src/ui/*`, `build.mjs`.
- Projektdateien `CLAUDE.md`, `PROJECT_STATUS.md`, `SESSION_NOTES.md`.

**Kennzeichnung:** Was vor dem Bau gegen die echte Supabase-Instanz bzw. die aktuelle Supabase-Dokumentation geprüft werden muss, ist mit **[PRÜFEN]** markiert. Diese Punkte werden in der jeweiligen Phase **zuerst** geklärt, bevor Code darauf aufbaut.

---

## Inhalt
0. Änderungen gegenüber Version 1
1. Bestand (Analyse)
2. Berechtigungskonzept (Rollen, Admin, Datenschutz)
3. Datenmodell (Tabellen, Schlüssel, RLS, RPCs)
4. Dateien: Upload, Prüfung, Speicherung, Zugriff
5. Löschen und Wiederherstellen
6. Moderation (ab Phase 1)
7. Benachrichtigungen: In-App-Center und Erinnerungen
8. Push: Infrastruktur, VAPID, zuverlässige Zustellung
9. Admin-Ereignisse und Protokoll
10. Konsistenzprüfung
11. Betriebskosten (kritisch)
12. Sicherheitsbewertung
13. Phasen (überarbeitet)
14. Offene Entscheidungen
15. Tests, Doku, Auslieferung

---

## 0a. Betreiber-Entscheidungen (Version 3)

| # | Entscheidung | Auswirkung im Plan |
|---|---|---|
| B1 | **Materialien sind für alle angemeldeten Paukbar-Nutzer sichtbar** (nicht nur die eigene Klasse), aber **nicht öffentlich im Internet**. | Material lebt in der **Börse** (Zettel-Reiter), nicht im Klasse-Reiter. Lesen: jede angemeldete Person, wenn freigegeben. Dateien bleiben im privaten Bucket mit 60-s-Links. |
| B2 | Die **Klasse ordnet nur ein**: Wer in **derselben Klassengruppe** (z. B. FOW12) ist **und das Fach hat**, bekommt eine Benachrichtigung. | `materials.class_id` = Klasse des Uploaders (nur für Filter und Empfänger); `notify` geht an Mitglieder dieser Klasse mit dem Fach in ihrem Profil. |
| B3 | Grenzen **10 MB / 40 Seiten** | wie geplant |
| B4 | Der Betreiber prüft selbst: **„erste 2“** Uploads pro neuer Person | wie geplant |
| B5 | **Papierkorb leert sich nie automatisch**; nur der Admin leert ihn. Wird es knapp, rüstet der Betreiber den Tarif auf. | Kein 30-Tage-Purge; „Papierkorb leeren“ im Admin; Speicheranzeige im Admin. |
| B6 | Kurz gültige Download-Links (60 s) sind erklärt und in Ordnung. | wie geplant |
| B7 | Börse und neue Materialien werden **ein System**. | Bestehende Börsen-Zettel werden in Phase 1 in `materials` übernommen (siehe 3.3). |

## 0. Änderungen gegenüber Version 1

| # | Änderung | Grund |
|---|---|---|
| 1 | **VAPID:** Der Schlüssel entsteht serverseitig in einer Admin-geschützten Edge Function und liegt in **Supabase Vault**, nicht mehr in einer Admin-Seite im Browser. Der öffentliche Schlüssel kommt per RPC. Ausweichweg: Function Secrets im Dashboard. | Der private Schlüssel war in V1 kurz im Frontend sichtbar. |
| 2 | **Moderation gehört zu Phase 1:** Warteschlange, PDF-Prüfung, Freigeben/Ablehnen mit Grund, Protokoll und Sichtbarkeitssperre. | Ohne das wäre `pending` in Phase 1 eine Sackgasse. |
| 3 | **Klares Rollenmodell** mit Datenkatalog „Admin sieht / sieht nicht“. Selbst-Ernennung zum Admin ist technisch ausgeschlossen und wird protokolliert. | Widerspruch in V1 (E7). |
| 4 | **PDF-Zugriff:** Storage-RLS mit einer gemeinsamen Funktion `can_read_material()` plus sehr kurz gültige signierte URLs (60 s). Der Viewer lädt die Datei sofort in den Speicher. Vergleich mit Auth-Endpunkt in 4.4. | Entzug von Rechten soll fast sofort wirken. |
| 5 | **Kosten:** keine erfundenen Preise. Einteilung in 4 Klassen, mit Zahlen nur als „Stand meines Wissens, prüfen“. | Kritische Prüfung gefordert. |
| 6 | **Push-Zustellung:** In-App-Nachricht und Push-Versand sind getrennt. Es gibt eine Outbox-Tabelle `push_deliveries` mit Status, Sperre, Wiederholungen, Backoff, Behandlung toter Abos und Absicherung gegen Doppel-Push. | Zuverlässigkeit. |
| 7 | **Löschkonzept:** vorläufig (Papierkorb; V3: leert sich nie automatisch), endgültig, Lösch-Warteschlange gegen verwaiste Dateien, Kaskaden auch beim Konto- oder Klassenlöschen. | War in V1 nicht definiert. |
| 8 | **Upload-Ablauf:** Upload in einen **Quarantäne-Pfad** per signierter Upload-URL (mit Fortschritt). Danach serverseitige Prüfung (Magic Bytes, PDF parsen, Seitenzahl) und Verschieben in den Endpfad. | Keine großen Dateien durch die Function schleusen; Prüfung vor Sichtbarkeit. |
| 9 | **Phasen neu:** Phase 1 enthält alle Sicherheitsmechanismen der Materialien. Admin-Ereignisse und die volle Benutzerverwaltung bleiben in Phase 3. | Keine sicherheitskritische Funktion wird nachgezogen, wenn Frühere davon abhängen. |
| 10 | **Weniger Einrichtungsaufwand:** eine Edge Function `materials` mit mehreren Aktionen statt drei. | Der Betreiber richtet sie im Dashboard selbst ein. |

---

## 1. Bestand (Analyse, unverändert gültig)

### Klassen
- Datenbank (`klasse.sql`): `classes`, `class_members` (unique `user_id`, also genau eine Klasse pro Person), `my_class_id()`, `class_overview()`, `class_entries`, `duels`, `class_timetable`, private Realtime-Kanäle.
- Oberfläche: `KlasseTab.js` mit den Unterreitern Duelle, Rangliste, Stundenplan, Kalender.

### Börse
- Tabelle `zettel` ist öffentlich lesbar und hat die Spalten `image_path`, `more_paths`, `cohort` und den Status `pending/visible/hidden`.
- Die ersten 3 Zettel einer Person brauchen eine Freigabe; nach 3 Meldungen ist ein Zettel versteckt.
- Der Bucket `zettel` ist **öffentlich** (nur JPEG, höchstens 600 KB). Hochladen geht nur in den eigenen Ordner.

### Profile und Rechte
- Spalten `profiles.is_admin`, `banned`, `approved_count`.
- Clients dürfen **nur** `update (newsletter)` (Spalten-Grant).
- `is_admin()` und `require_admin()` sind security definer.
- Admin-RPCs: `admin_stats`, `admin_pending`, `admin_set_status`, `admin_delete`, `admin_ban`, `admin_newsletter`.
- Registrierung: Trigger `handle_new_user()` legt automatisch ein `profiles` an, eine Freigabe gibt es nicht.

### Konto löschen
- `delete_my_account()` löscht `auth.users`; alles mit `on delete cascade` geht mit.
- Börsen-Dateien im eigenen Ordner löscht die App vorher (`src/server/supabase.js`).

### Lernstand
- Der Lernstand liegt in `user_state.state` (JSON: Noten, Fortschritt, Fehler, Planer).
- Der Admin bekommt davon heute **nur Summen** (`admin_stats`).

### Oberfläche
- Toasts über `app.toast()`, Avatare nur als Vorlagen (keine Foto-Uploads).
- Deep-Link-Muster `#duel=<id>` in `app.js`.
- `PageSwiper` als Bild-Viewer (`Boerse.js`).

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
| `anon` | nicht angemeldet | Supabase-Rolle |
| Schüler | jede angemeldete Person | Supabase-Rolle `authenticated` |
| Klassenmitglied | Schüler mit Zeile in `class_members` (nur relevant für Benachrichtigungen und Filter, **nicht** für Leserechte) | `my_class_id()` (serverseitig aus `auth.uid()`) |
| Eigentümer | Uploader eines Materials | `materials.owner = auth.uid()` |
| Admin | Betreiber | `profiles.is_admin = true`, **nur per SQL-Editor** setzbar |
| Server | Edge Functions | `service_role`, nur in Functions verfügbar, nie im Frontend |

### 2.2 Keine Selbst-Ernennung zum Admin
- **Schreibrechte:** Clients haben nur `grant update (newsletter)` auf `profiles`; neue Spalten bekommen keinen Client-Grant.
- **Neue Profile:** Der Insert läuft ausschließlich per Trigger mit Standard `is_admin = false`; Clients haben kein Insert-Recht auf `profiles`.
- **Zusätzlicher Schutz (neu):** Ein Trigger `profiles_guard` blockiert jede Änderung an `is_admin`/`banned`, die nicht aus einer Admin-RPC oder dem SQL-Editor (Rolle `postgres`) kommt. Admin-RPCs setzen dafür transaktionslokal `set_config('paukbar.admin_action', '1', true)`; der Trigger prüft das und zusätzlich `is_admin()`. Fehlt beides, ist der Aufrufer nicht `postgres` und ändert `is_admin`/`banned`, schlägt der Trigger fehl. Jede Änderung von `is_admin` schreibt einen Eintrag ins Audit-Log; Akteur ist „SQL-Editor“, wenn kein `auth.uid()` vorhanden ist.
- **Admin-Rechte:** werden **nur** serverseitig geprüft (`require_admin()` in jeder Admin-RPC; Storage-/RLS-Policies über `is_admin()`). Das Frontend blendet den Admin-Bereich nur aus Bequemlichkeit aus; Sicherheit hängt nie daran.

### 2.3 Datenkatalog: Was sieht der Admin?

| Daten | Admin | Begründung |
|---|---|---|
| E-Mail, Registrierungsdatum, letzte Aktivität (`last_active` aus Stand-Updates) | **ja** (Benutzerliste) | Benutzerverwaltung, Kontakt bei Problemen |
| Anzeigename, Klasse (Name/Code), Sperrstatus | **ja** | Moderation |
| Anzahl Uploads / Meldungen gegen die Person / von der Person | **ja** | Missbrauch erkennen |
| Inhalte, die moderiert werden (Material-Dateien, Börsen-Bilder, Meldegründe) | **ja**, nur in der Moderation | Freigabe-Pflicht |
| Noten, Lernfortschritt, Fehler, Planer, XP einzelner Personen | **nein** (wie bisher nur Summen) | Datenschutz-Regel aus `CLAUDE.md` |
| Push-Abo-Daten (Endpoint, Schlüssel) | **nein** | nicht nötig |

`CLAUDE.md` wird bei der Umsetzung präzisiert: „Admin sieht Kontodaten und Moderationsinhalte, nie Lernstände.“

### 2.4 Protokolliert wird (Tabelle `audit_log`, siehe 9.2)
- Freigeben, Ablehnen, „erneut prüfen“, Entfernen, Wiederherstellen und endgültiges Löschen durch den Admin.
- Sperren und Entsperren.
- Änderungen an Moderations- und Benachrichtigungseinstellungen des Admins.
- Änderung von `is_admin`.
- Einrichtung oder Rotation des Push-Schlüssels.
- Endgültiges Löschen durch den Purge-Job.

Das Ansehen eines Inhalts in der Moderation wird **nicht** protokolliert (Aufwand ohne Nutzen).

---

## 3. Datenmodell

Neue SQL-Dateien, idempotent, pglite-getestet, Reihenfolge nach den bestehenden:
1. `supabase/material.sql` (Phase 1)
2. `supabase/benachrichtigungen.sql` (Phase 2)
3. `supabase/admin.sql` (Phase 3)
4. `supabase/push.sql` (Phase 4)

Das **Audit-Log und die Moderations-Einstellungen** stehen schon in `material.sql`, weil Phase 1 sie braucht.

### 3.1 Phase 1 – `material.sql`

```sql
materials (
  id uuid pk default gen_random_uuid(),
  class_id uuid references classes(id) on delete set null,   -- Klasse des Uploaders (Filter + Empfänger), darf leer sein
  cohort text check (cohort ~ '^(fachabi|abi)-[a-z]{2,20}-1[0-3]$'),  -- Bildungsgang + Jahrgang (Filter wie heute in der Börse)
  legacy_public boolean not null default false,              -- übernommene alte Börsen-Bilder (öffentlicher Bucket, siehe 3.3)
  owner uuid references auth.users(id) on delete cascade,
  category text not null check (category in ('mitschrift','lernzettel')),
  title text not null check (char_length(title) between 1 and 80),
  description text check (char_length(description) <= 300),
  subject_id text check (char_length(subject_id) <= 40),
  subject_name text check (char_length(subject_name) <= 60),
  kind text not null check (kind in ('pdf','images')),
  file_path text,                                   -- '<owner>/<id>.pdf' im privaten Bucket (nach Prüfung)
  image_paths text[] not null default '{}' check (cardinality(image_paths) <= 6),
  thumb_path text,                                  -- '<owner>/<id>.thumb.jpg'
  file_name text check (char_length(file_name) <= 120),
  file_size int check (file_size between 1 and 10485760),
  page_count int check (page_count between 1 and 40),
  status text not null default 'uploading'
    check (status in ('uploading','pending','approved','rejected','recheck','deleted')),
  reject_reason text check (char_length(reject_reason) <= 300),
  deleted_at timestamptz, deleted_by uuid, deleted_by_admin boolean not null default false,
  helpful_count int not null default 0, report_count int not null default 0,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  unique (file_path)
);
create index on materials (status, created_at desc);
create index on materials (class_id, subject_id);

material_votes  (material_id uuid references materials on delete cascade, user_id uuid references auth.users on delete cascade, created_at, primary key (material_id, user_id));
material_saves  (material_id uuid references materials on delete cascade, user_id uuid references auth.users on delete cascade, created_at, primary key (material_id, user_id));
material_reports(material_id uuid references materials on delete cascade, reporter uuid references auth.users on delete cascade, reason text check (char_length(reason) <= 200), created_at, primary key (material_id, reporter));

moderation_settings (content_type text primary key check (content_type in ('material','zettel')),
                     mode text not null check (mode in ('aus','erste','alle')), first_n int not null default 2 check (first_n between 1 and 20));
audit_log (id bigserial primary key, actor uuid,  -- null = SQL-Editor/Job
           action text not null, target_type text not null, target_id text, reason text check (char_length(reason) <= 300),
           meta jsonb not null default '{}', created_at timestamptz default now());
storage_purge_queue (path text primary key, bucket text not null, reason text, enqueued_at timestamptz default now(), attempts int default 0, last_error text);
upload_attempts (user_id uuid references auth.users on delete cascade, at timestamptz default now());   -- Ratenlimit
```

**Zentrale Lesefunktion** (eine Quelle für Tabellen-RLS **und** Storage-Policy):
```sql
can_read_material(m materials) returns boolean  -- security definer, stable
  = is_admin()
    or m.owner = auth.uid() and m.status <> 'uploading'
    or auth.uid() is not null and m.status = 'approved'      -- B1: alle angemeldeten Nutzer, nicht anonym
```

**Policies und Grants:**
- `materials`
  - select: `can_read_material(materials)`.
  - **Kein** Client-Insert/Update/Delete; alles über RPCs, Spalten-Grants: keine.
- `material_votes` und `material_saves`
  - select: eigene Zeilen.
  - insert: eigene Zeile **und** `can_read_material` des Materials **und** Status `approved`.
  - delete: eigene Zeile.
- `material_reports`: nur über die RPC `report_material` (eine pro Person, Grund).
- Trigger halten `helpful_count` und `report_count` aktuell.
- `moderation_settings`, `audit_log`, `storage_purge_queue`, `upload_attempts`: `revoke all` von anon/authenticated; Zugriff nur über security-definer-RPCs.

**RPCs:**

| RPC | Wer | Zweck |
|---|---|---|
| `begin_material_upload(meta)` | Schüler | prüft Sperre, Ratenlimit (z. B. 20/10 min), Metadaten; setzt `class_id = my_class_id()` und `cohort` aus dem Profil; legt `materials`-Zeile mit `status='uploading'` an; gibt `id` + Quarantänepfad zurück |
| `list_materials(filter)` | angemeldet | Liste mit Filtern Klasse (meine Klasse / Bildungsgang / alle), Fach, Kategorie; Sortierung neu/hilfreich; `i_voted`, `i_saved` |
| `my_saved_materials()` | Schüler | gespeicherte, mit `available` (false bei gelöscht/abgelehnt/gemeldet) **ohne** Pfade bei `available=false` |
| `toggle_helpful(id)`, `toggle_saved(id)` | Schüler | idempotent, eine Stimme pro Person (Primärschlüssel) |
| `report_material(id, reason)` | angemeldet | 3 Meldungen → `status='recheck'` (unsichtbar für andere), Admin sieht es |
| `update_material_meta(id, title, description, subject)` | Eigentümer | nur Metadaten; keine Datei-Ersetzung (siehe 5.5) |
| `delete_material(id)` / `restore_material(id)` | Eigentümer, Admin | siehe Abschnitt 5 |
| `admin_material_queue(tab)` | Admin | pending / recheck / rejected / gemeldet |
| `admin_moderate(id, action, reason)` | Admin | approve/reject/recheck/remove/restore, Pflicht-Grund bei reject/remove, schreibt `audit_log` |
| `admin_set_moderation(content_type, mode, first_n)` | Admin | Einstellung + Audit |

Die **Service-RPCs** (nur `service_role`, für die Edge Function) sind `finish_material_upload(id, file_path, thumb_path, size, pages, file_name)`, `fail_material_upload(id, reason)` und `purge_due()`.

### 3.3 Übernahme der bestehenden Börse (B7)
- `material.sql` übernimmt einmalig und idempotent alle Zeilen aus `zettel` nach `materials`:
  - `kind='images'`, `category='lernzettel'`;
  - `image_paths = image_path + more_paths`, `cohort`;
  - Status `visible → approved`, `pending → pending`, `hidden → recheck`;
  - Meldungen werden übernommen, `legacy_public=true`.
- **Dateien:** Die alten Bilder bleiben zunächst im öffentlichen Bucket `zettel`; die App zeigt sie wie bisher.
- **Später:** eine Admin-Aktion „Alte Börsen-Bilder sichern“ verschiebt sie in den privaten Bucket und setzt `legacy_public=false`. Bis dahin gilt für diese alten Bilder weiter: öffentlich per Link (wie heute).
- Neue Uploads gehen nur noch in den privaten Bucket. Die alte Tabelle `zettel` bleibt bis zur Bestätigung schreibgeschützt erhalten (Rückweg) und wird in Phase 3 entfernt.

---

## 4. Dateien: Upload, Prüfung, Speicherung, Zugriff

### 4.1 Bucket
- Ein neuer **privater** Bucket `materials` (`public = false`, Größenlimit 10 MB, MIME `application/pdf` und `image/jpeg`).
- **Storage-Policies auf `storage.objects`:**
  - **select:** Die passende `materials`-Zeile (über `file_path`/`thumb_path`/`image_paths`) existiert, und `can_read_material(row)`, also jede angemeldete Person bei freigegebenen Inhalten.
  - **insert/update/delete:** **keine** für Clients. Uploads laufen nur über signierte Upload-URLs, die die Edge Function erzeugt. Verschieben und Löschen macht nur der Server (service_role).

### 4.2 Upload-Ablauf (Quarantäne, Prüfung, Freigabe)
1. **Gerät:**
   - PDF auswählen; pdf.js lädt nach und zählt die Seiten. Zeigt Vorschau, Dateiname und Größe, erzeugt das Vorschau-JPEG der ersten Seite.
   - Prüft die Grenzen (10 MB, 40 Seiten), damit es schnell eine Rückmeldung gibt.
2. **RPC `begin_material_upload`:** Rechte, Ratenlimit und Metadaten; ergibt `id`.
3. **Edge Function `materials` / Aktion `start`** (Nutzer-JWT):
   - ruft `begin` serverseitig auf bzw. prüft die `id`;
   - erzeugt mit service_role **signierte Upload-URLs** für `quarantine/<uid>/<id>.pdf` und `.thumb.jpg`.
4. **Gerät:** lädt per `XMLHttpRequest` (Fortschritt über `upload.onprogress`) direkt in die Quarantäne. **[PRÜFEN]** Format und Header des Uploads auf signierte Upload-URLs (`uploadToSignedUrl`); Fortschritt per XHR.
5. **Edge Function `materials` / Aktion `finish`** (Nutzer-JWT):
   - lädt die Quarantänedatei (service_role) und prüft:
     - **Magic Bytes** `%PDF-` bzw. JPEG `FF D8 FF`;
     - Größe;
     - PDF mit `pdf-lib` öffnen: nicht verschlüsselt, Seitenzahl ≤ 40;
     - das Vorschau-JPEG.
   - Wenn alles stimmt: verschiebt nach `<owner>/<id>.pdf` und ruft `finish_material_upload`. Der Status wird nach `moderation_settings` gesetzt: `pending` oder `approved`.
   - Wenn etwas nicht stimmt: löscht die Quarantänedatei, ruft `fail_material_upload` (Zeile wird gelöscht) und gibt eine klare Fehlermeldung zurück.
6. **Aufräumen:** Quarantänedateien, die älter als 24 h sind, und Zeilen, die länger als 24 h `uploading` bleiben, räumt der Purge-Job weg (5.4).

**Fotos (Material als Bilder):** gleicher Ablauf; das Gerät verkleinert vorher (vorhanden: `logic/image.js`), die Prüfung erfolgt auf JPEG-Magic-Bytes.

**Fehlermeldungen (Beispiele):**
- „Das ist keine PDF-Datei.“
- „Die Datei ist größer als 10 MB.“
- „Mehr als 40 Seiten.“
- „Die PDF ist passwortgeschützt.“
- „Keine Verbindung – nochmal versuchen.“
- „Zu viele Uploads in kurzer Zeit.“

**Begründung Quarantäne vs. Upload durch die Function:**
- Große Dateien laufen nicht durch das Request-Limit der Function **[PRÜFEN: aktuelles Limit für Request-Größe und Laufzeit von Edge Functions]**.
- Der Fortschritt kommt nativ.
- Nichts ist sichtbar, bevor die Prüfung bestanden ist, denn ohne `materials`-Zeile im Status ≥ `pending` greift keine Lese-Policy.

### 4.3 Anzeige
- **PDF:**
  - `pdf.js` (`pdfjs-dist`, exakt gepinnt) wird erst beim Öffnen nachgeladen, als zusätzliche Dateien in `dist/site/pdf/`.
  - Die Seiten werden als Canvas gezeichnet, ohne Ausführen von PDF-Skripten (pdf.js führt kein JavaScript aus; Formulare/Annotationen werden nur angezeigt).
- **Bilder:** im vorhandenen `PageSwiper`.
- **Herunterladen:** Blob aus dem bereits geladenen Speicher als Datei sichern, über das vorhandene `saveBlob` bzw. die Teilen-Funktion.

### 4.4 Zugriffsschutz: signierte URLs vs. authentifizierter Endpunkt

| Kriterium | A: Private Storage + signierte URLs | B: Auth-Download-Endpunkt (Edge Function streamt die Datei) |
|---|---|---|
| Prüfung bei jedem Abruf | nur beim **Erzeugen** der URL (Storage-RLS) **[PRÜFEN: `createSignedUrl` wertet die Select-Policy mit dem Nutzer-JWT aus]** | bei **jedem** Abruf |
| Entzug wirkt | sofort für neue URLs; ausgestellte bleiben bis Ablauf gültig | sofort |
| Ablauf | frei wählbar (Plan: **60 s** für PDFs, **10 min** für Vorschaubilder) | – |
| Performance | direkt vom Storage/CDN, schnell | jede Datei läuft durch die Function (langsamer, Speicher und Laufzeit der Function) |
| Kosten / Limits | Storage-Datenverkehr | Storage-Datenverkehr **plus** ein Function-Aufruf pro Abruf und Function-Datenverkehr |
| Aufwand | gering (supabase-js vorhanden) | höher |

**Empfehlung: A, gehärtet.**
- Signierte URLs nur über die App erzeugen: Das Gerät fordert sie mit dem Nutzer-JWT an, die Storage-RLS prüft.
- **60 Sekunden** Gültigkeit für PDFs; der Viewer lädt die Datei sofort komplett in den Speicher. Ein abgelaufener Link stört die Anzeige also nicht.
- Links werden **nie** geteilt oder gespeichert; „Teilen“ teilt die Datei, nicht den Link.
- Vorschaubilder: 10 min, damit Listen flüssig bleiben (Vorschau = 1. Seite, geringes Risiko).

**Rest-Risiko A:** Wer die Berechtigung verliert, kann eine **in den letzten 60 s** erzeugte URL noch nutzen. Bereits heruntergeladene Dateien kann kein System zurückholen; das gilt auch für B.
- **[PRÜFEN]:** ob das Storage-CDN signierte Antworten über die Gültigkeit hinaus cacht. Falls ja, kürzere `cache-control` beim Ablegen setzen.
- **Ausnahme:** Sollte die Prüfung zeigen, dass `createSignedUrl` die RLS **nicht** mit Nutzerrechten auswertet, wird auf **B** gewechselt (Aktion `download` in derselben Function).

**Entzug im Detail:**
- **Klasse verlassen:** ändert keine Leserechte (B1), nur Filter und Benachrichtigungen.
- **Abmelden:** ohne Anmeldung keine neuen Links.
- **Material gelöscht (vorläufig):** Der Status `deleted` lässt `can_read_material` für andere scheitern (nur Eigentümer und Admin dürfen noch lesen). Endgültig: Die Datei wird gelöscht.
- **Abgelehnt / gemeldet (`rejected`, `recheck`):** sofort unsichtbar für andere.
- **Konto gesperrt:** neue Uploads werden abgelehnt; die bestehenden Inhalte bleiben bis zur Admin-Entscheidung sichtbar (der Admin kann „alle Inhalte der Person verstecken“).

---

## 5. Löschen und Wiederherstellen

### 5.1 Vorläufig löschen (Papierkorb)
- **Durch den Eigentümer:** `delete_material(id)` setzt `status='deleted'`, `deleted_at=now()`, `deleted_by=auth.uid()`.
  - Sichtbar bleibt es nur für Eigentümer und Admin („Papierkorb“ im eigenen Material-Bereich).
- **Durch den Admin:** zusätzlich `deleted_by_admin=true`, **Grund Pflicht**, Eintrag im Audit-Log.
- **Folgen:**
  - **Stimmen und Speicherungen** bleiben erhalten (sie wirken nicht, weil das Material unsichtbar ist).
  - Gespeichertes zeigt „nicht mehr verfügbar“.
  - **Ausstehende Push-Zustellungen** zu diesem Material werden storniert (`push_deliveries.status='cancelled'`).
  - **In-App-Benachrichtigungen** bleiben; ein Klick zeigt „Material nicht mehr verfügbar“.

### 5.2 Wiederherstellen
- **Frist:** keine (B5). Gelöschtes bleibt im Papierkorb, bis der Admin es endgültig löscht.
- **Wer:**
  - Eigentümer (nur, wenn er selbst gelöscht hat, `deleted_by_admin=false`);
  - Admin (immer; Eintrag im Audit-Log).
- **Ergebnis:** Status wird `approved` oder, wenn vorher nicht freigegeben, `pending`. Stimmen und Speicherungen sind sofort wieder wirksam. Es gibt **keine** erneute „Neu“-Benachrichtigung.

### 5.3 Endgültig löschen
- **Wann:**
  - nur durch den Admin: „endgültig löschen“ für einzelne Einträge oder „Papierkorb leeren“, jeweils mit Bestätigung;
  - beim Kontolöschen der Person (Kaskade, Datenschutz).
  - Löschen einer Klasse (letztes Mitglied) löscht **kein** Material: `class_id` wird leer, das Material bleibt für alle sichtbar.
- **Was passiert:**
  - Die `materials`-Zeile wird gelöscht. Stimmen, Speicherungen und Meldungen gehen per `on delete cascade` mit.
  - Ein `AFTER DELETE`-Trigger auf `materials` legt **alle** Pfade (`file_path`, `image_paths`, `thumb_path`) in `storage_purge_queue`. Das gilt auch beim Kaskaden-Löschen über Konto oder Klasse, dadurch entstehen keine verwaisten Dateien.
  - In-App-Benachrichtigungen mit `data.material_id` werden gelöscht. Push-Zustellungen dazu sind bereits storniert.
  - Eintrag im Audit-Log (Akteur: Admin oder „Job“).

### 5.4 Purge-Job und Schutz vor verwaisten Dateien
- Ein **pg_cron**-Job läuft täglich nachts **[PRÜFEN: pg_cron im Free-Projekt aktivierbar]** und ruft per `pg_net` die Function `materials` mit der Aktion `purge` auf (mit einem geheimen Job-Token, siehe 8.1).
- Die Function arbeitet in dieser Reihenfolge:
  1. `purge_due()` löscht nur Zeilen, die länger als 24 h `uploading` stehen (abgebrochene Uploads). Gelöschtes im Papierkorb bleibt (B5). Der Trigger füllt die Queue.
  2. Dateien aus `storage_purge_queue` löschen (service_role). Bei Erfolg wird die Queue-Zeile entfernt, bei Fehler `attempts+1`; ab 5 Versuchen entsteht ein Admin-Ereignis.
  3. Quarantäne-Ordner: Objekte, die älter als 24 h sind, löschen.
  4. **Wöchentlicher Abgleich:** Objekte im Bucket ohne passende Zeile, älter als 24 h, kommen in die Queue.
- **Ohne pg_cron:** Im Admin gibt es den Knopf „Aufräumen jetzt“, der dieselbe Aktion auslöst.
- **Speicheranzeige im Admin:** belegter Speicher gesamt und davon Papierkorb, damit der Betreiber rechtzeitig leert oder aufrüstet.

### 5.5 Versionshistorie
- **Phase 1: keine Datei-Ersetzung.** Änderbar sind nur Titel, Beschreibung und Fach (`update_material_meta`, `updated_at`).
- Eine neue Datei bedeutet: neues Material hochladen, das alte löschen.
- Wer gespeichert hat, bekommt ab Phase 2 optional eine Nachricht bei Metadaten-Änderungen.
- **Später möglich:** `material_versions` (Datei-Historie). Nicht Teil dieses Plans.

---

## 6. Moderation (ab Phase 1)

### 6.1 Einstellungen und Statuswerte
- **Einstellung `moderation_settings`:**
  - Standard für `material`: `erste` mit `first_n = 2`: Die ersten 2 **freigegebenen** Materialien einer Person müssen geprüft werden, danach geht alles sofort live.
  - Börse und Material sind ein System (B7); es gibt eine Einstellung `material` für alles.
  - Umstellbar im Admin.
- **Status und Übergänge:**

| Status | bedeutet | sichtbar für andere |
|---|---|---|
| `pending` | ausstehend | nein |
| `approved` | freigegeben | ja |
| `rejected` | abgelehnt, mit Grund (der Eigentümer sieht den Grund) | nein |
| `recheck` | erneute Prüfung erforderlich (z. B. 3 Meldungen oder durch den Admin gesetzt) | nein |
| `deleted` | gelöscht (siehe 5) | nein |

### 6.2 Admin-Oberfläche in Phase 1
- Die bestehende Freigabe-Liste der Börse (Profil → Admin) wird zur **Material-Moderation** (Börse = Material, B7):
  - Tabs Ausstehend, Gemeldet/Erneut prüfen, Abgelehnt.
  - Pro Eintrag: Bildungsgang/Klasse, Fach, Kategorie, Titel, Uploader-Name, Datum, Meldegründe.
  - **Ansehen:** PDF-Viewer oder Bilder; der Admin darf per `can_read_material` auch nicht freigegebene Inhalte lesen.
  - **Aktionen:** Freigeben, Ablehnen (Grund **Pflicht**, Auswahl oder Freitext), Erneut prüfen, Entfernen, Wiederherstellen.
  - Jede Aktion schreibt das Audit-Log.
- Der Eigentümer sieht seinen Status mit Grund am Material („Abgelehnt: …“).
- **Admin-Hinweis in Phase 1 ohne Push:** Die Zahl offener Moderationsaufgaben steht als Kachel im Admin und als Punkt am Profil-Reiter (nur für Admins, per RPC `admin_open_count()`).

**Phase 3** erweitert das um Börse + Material in **einer** Warteschlange, Nutzer-Meldungen, Ereignisse, Benutzerliste und Filter.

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
  link text check (char_length(link) <= 200),      -- app-interner Hash-Link, z. B. '#material=<id>'
  data jsonb not null default '{}',               -- z. B. {material_id, subject_id}
  dedupe_key text not null,                        -- z. B. 'material:<id>', 'exam:<entry>:d1', 'bundle:<class>:lernzettel:<datum>'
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

**Rechte:**
- Lesen, `read_at` setzen und löschen nur für eigene Zeilen (RPCs `mark_read(ids)`, `mark_all_read()`, `delete_notifications(ids)`).
- **Einfügen nur über die security-definer-Funktion `notify(...)`**, kein Insert-Grant für Clients.
- Einstellungen: nur eigene Zeile (RPCs `get_/save_notification_settings`).

### 7.2 Erzeugung
- **`notify(user, category, type, title, body, link, data, dedupe_key)`:**
  - Prüft die Kategorie-Einstellung.
  - `insert … on conflict (user_id, dedupe_key) do update set group_count = group_count + 1, title = …, read_at = null, updated_at = now()`. Das ist gleichzeitig **Dedupe und Bündelung**.
- **Neues Material** (Trigger beim Übergang zu `approved`, auch nach Moderation):
  - Empfänger (B2): alle `class_members` der Klasse des Uploaders (`materials.class_id`) **außer** `owner`,
    **die das Fach haben** (`subject_id` ∈ `user_state.state.profile.subjects`; ist die Fächerliste leer, zählt es als „hat das Fach“),
    und die die Kategorie in den Einstellungen eingeschaltet haben.
  - Hat der Uploader keine Klasse, wird niemand benachrichtigt (nur sichtbar in der Börse).
  - Dedupe/Bündel-Schlüssel `bundle:<class_id>:<category>:<subject_id>:<YYYY-MM-DD>`.
  - Text: Eine Nachricht nennt Titel, Fach und Kategorie; bei mehreren: „3 neue Lernzettel in Mathe“, Link auf die gefilterte Material-Liste.
  - Fremde Klassen bekommen keine Nachricht, weil die Empfänger nur aus `class_members where class_id = materials.class_id` kommen (pglite-Test). **Sehen** können alle das Material trotzdem in der Börse (B1).
- **Gespeichertes geändert** (`update_material_meta`): Nachricht an Speichernde mit Einstellung `gespeichert`, Schlüssel `saved-update:<id>:<datum>`.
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
  - Ein Klick öffnet den Hash-Link: Material, Thema, Planer oder Klasse.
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
     - Header: `TTL` (Klasse/Lernen 12 h, Prüfung 24 h, Admin 6 h), `Urgency` (normal/high), **`Topic`** = gekürzte Ereignis-ID (der Push-Dienst ersetzt eine noch nicht zugestellte Nachricht mit gleichem Topic).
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
- Texte ohne personenbezogene Daten („Neuer Inhalt wartet auf Freigabe“, „3 Meldungen zu einem Material“).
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
| `content_pending` (Material/Börse) | Statuswechsel zu `pending` | wichtig |
| `content_reported` (3 Meldungen → `recheck`) | Trigger | wichtig |
| `user_reported` | `report_user` | wichtig |
| `upload_burst` (Ratenlimit erreicht) | `begin_material_upload` | wichtig |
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
| **Eine Lesefunktion** | `can_read_material()` wird von Tabellen-RLS, Storage-Policy, `list_materials`, `my_saved_materials`, Vote-/Save-Policies und dem Moderations-Viewer genutzt; keine zweite Wahrheit. |
| **Schreibwege** | `materials`: nur RPCs/Function. Stimmen/Speichern: eigene Zeilen + Lesbarkeit. `notifications`: nur `notify()`. `push_deliveries`: nur Trigger + Dispatcher. `audit_log`/`admin_events`: nur Funktionen. Kein Client-Grant auf diese Tabellen. |
| **Fremdschlüssel / Kaskaden** | `materials.class_id → classes` (cascade) und `owner → auth.users` (cascade) mit Purge-Queue-Trigger. Votes/Saves/Reports → `materials` (cascade). `notifications`/`settings`/`subscriptions` → `auth.users` (cascade). `push_deliveries.subscription_id` → cascade. Benachrichtigungen zu Material: Aufräumen per `data->>'material_id'` beim endgültigen Löschen (kein FK, weil es mehrere Quellentypen gibt). |
| **Eindeutigkeit** | votes/saves/reports per Primärschlüssel (eine pro Person). `notifications (user_id, dedupe_key)`. `push_deliveries (source, source_id, subscription_id)`. `push_subscriptions.endpoint`. `materials.file_path`. `admin_events.dedupe_key`. |
| **Klassenwechsel** | Leserechte hängen nicht an der Klasse (B1). Die Klasse steuert nur Filter und Benachrichtigungen; ein Material behält die Klasse vom Zeitpunkt des Uploads (`on delete set null`, wenn die Klasse verschwindet). |
| **Admin** | überall `is_admin()`/`require_admin()`; Admin liest nicht freigegebene Inhalte nur in Moderations-RPCs und über `can_read_material` (Admin-Zweig). Es gibt keine Admin-RPC, die `user_state` einzeln liefert; die Fächerliste für Benachrichtigungen liest nur die security-definer-Funktion `notify`. |
| **Service-Rolle** | nur in Edge Functions; Service-RPCs (`finish_*`, `purge_due`, `push_*_service`) sind `revoke all from public, anon, authenticated` + `grant to service_role`. |
| **Cron-Aufrufe** | Die Functions prüfen das Job-Token aus Vault; Nutzer-Aktionen brauchen ein gültiges Nutzer-JWT; `setup`/`rotate` brauchen Admin. |
| **Zeitzonen** | Server rechnet mit `Europe/Berlin` und speichert `timestamptz`; das Gerät zeigt deutsch an. |
| **Börse = Material** | eine Tabelle `materials` (B7); alte Börsen-Zeilen übernommen (3.3); alte Bilder bis zur Sicherung im öffentlichen Bucket (`legacy_public`), alles Neue privat; `zettel` bleibt bis Phase 3 schreibgeschützt als Rückweg. |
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
| Supabase Storage (PDFs, Vorschaubilder) | **Im Gratis-Tarif, abhängig von Limits** | Speicher begrenzt (Stand: ca. 1 GB). Größter Verbraucher. 10 MB/PDF-Grenze; Admin-Kachel „Speicher“. |
| Datenverkehr (Downloads) | **Im Gratis-Tarif, abhängig von Limits** | Monatliches Kontingent. Vorschaubilder statt PDFs in Listen; PDF erst beim Öffnen. |
| Edge Functions | **Im Gratis-Tarif, abhängig von Limits** | Aufrufe pro Monat begrenzt. Schätzung: Upload 2 Aufrufe, Purge 1/Tag, Dispatch: Trigger + Cron alle 5 min (≈ 8 600/Monat), also deutlich unter dem Kontingent, das ich kenne (Stand: Hunderttausende). |
| pg_cron, pg_net, Vault | **Im Gratis-Tarif, abhängig von Limits** (Rechenzeit der DB) | Verfügbarkeit **[PRÜFEN]**. |
| Pausieren inaktiver Gratis-Projekte | **Im Gratis-Tarif, abhängig von Limits** | Nach längerer Inaktivität (Stand: 7 Tage) pausiert das Projekt; dann laufen keine Jobs und kein Push. Bei aktiver Klasse unkritisch. |
| Überschreiten der Kontingente | **Potenziell kostenpflichtig** | Im Free-Plan wird nach meinem Wissen nicht automatisch abgerechnet, sondern eingeschränkt. Zahlen würde man erst nach bewusstem Wechsel auf einen bezahlten Plan. |
| Wachstum (viele Klassen/PDFs) | **Erst bei größerer Nutzung kostenpflichtig** | Dann Entscheidung des Betreibers für einen bezahlten Supabase-Plan oder eine Speicher-Begrenzung. |
| OCR über externe Dienste | **Potenziell kostenpflichtig**, daher **nicht** vorgesehen | Später nur kostenlos im Gerät (Tesseract.js) oder gar nicht. |
| Native App (Apple/Google-Store, APNs/FCM) | **Potenziell kostenpflichtig** (Entwicklerkonten) | Nicht Teil dieses Plans. |

**Fazit Kosten:** Mit den eingebauten Grenzen ist der Betrieb für eine Klasse bis einige Klassen **voraussichtlich** im Gratis-Rahmen möglich. **Garantiert ist das nicht**; die Speicher- und Datenverkehrs-Kacheln im Admin machen es früh sichtbar.

---

## 12. Sicherheitsbewertung

| Risiko | Maßnahme | Rest-Risiko |
|---|---|---|
| Nicht angemeldete Personen sehen PDFs | privater Bucket, Storage-RLS mit `can_read_material` (nur angemeldet), kurze signierte URLs, keine öffentlichen Links | ≤ 60 s Gültigkeit erzeugter Links; heruntergeladene Dateien nicht rückholbar; alte Börsen-Bilder bis zur Sicherung öffentlich (3.3) |
| Manipulierte Dateien | Quarantäne, Magic Bytes, PDF-Parsen, Grenzen, Anzeige nur über pdf.js (kein Skript), kein `<embed>` | Unbekannte Schwachstellen in pdf.js; Gegenmittel: gepinnte, aktuelle Version |
| Selbst-Admin | Spalten-Grant nur `newsletter`, Trigger `profiles_guard`, Audit + kritisches Ereignis | Wer Zugang zum Supabase-Dashboard hat, ist faktisch Admin (Betreiber-Konto schützen: starkes Passwort, 2FA) |
| Admin-Daten-Leck | nur RPCs mit `require_admin()`, `revoke all` auf Admin-Tabellen, pglite-Tests „Nicht-Admin bekommt nichts“ | – |
| Datenschutz Lernstände | Admin sieht keine Einzel-Lernstände (Datenkatalog 2.3) | – |
| Spam / Missbrauch | Ratenlimits (Upload, Melden, `notify_self`), Bündelung, Moderation „erste N“, Sperre | Gezielter Missbrauch durch Klassenmitglieder; Gegenmittel: Melden + Admin |
| Push-Inhalte | keine personenbezogenen Daten in Payloads; Topic/Tag ohne Klartext | Sperrbildschirm zeigt Titel (z. B. „Neuer Lernzettel in Mathe“) |
| Geheimnisse | Service-Key nur in Functions; VAPID privat in Vault; Job-Token in Vault; nichts in Code/Chat/Commits | Betreiber-Dashboard-Zugang |
| Verwaiste Dateien | Purge-Queue per Trigger, täglicher Job, wöchentlicher Abgleich | Bis zu 1 Tag Verzögerung |
| Doppelte Push | Outbox mit Unique, Sperre, Topic + Tag + SW-Dedupe | Sehr selten doppelte Anzeige nach Absturz (meist ersetzt) |
| Urheberrecht / Personen in Mitschriften | Pflicht-Bestätigung, nur für angemeldete Nutzer sichtbar, Melden, Moderation „erste 2“; Datenschutz-Text ergänzt | Verantwortung des Uploaders bleibt |

---

## 13. Phasen (überarbeitet)

### Phase 1 – Klassen-Materialien, vollständig abgesichert
**Inhalt:**
- `material.sql` (3.1): Tabellen, `can_read_material`, RLS, privater Bucket + Policies, Stimmen, Speichern, Melden, Ratenlimit, Löschen/Wiederherstellen/Papierkorb, Purge-Queue, `moderation_settings`, `audit_log`, `profiles_guard`.
- Edge Function `materials` (`start`, `finish`, `purge`).
- Fake und Supabase-Anbindung.
- UI:
  - **Börse** (Zettel → Börse) wird zur Material-Ansicht: Filter Klasse/Bildungsgang, Fach, Kategorie (Mitschrift/Lernzettel); Sortierung neu/hilfreich; Karten mit Stern und Lesezeichen; Papierkorb;
  - Upload mit PDF-Vorschau, Fortschritt und Fehlertexten;
  - PDF-Viewer + Download;
  - Gespeichert-Abschnitt;
  - **Admin-Moderation für Material** (6.2);
  - Börsen-Moderation bekommt Audit-Log.
- Täglicher Aufräum-Job (nur abgebrochene Uploads und Queue) oder Admin-Knopf; Papierkorb leert nur der Admin.
- Übernahme der alten Börse (3.3).

**Zuerst prüfen:** die [PRÜFEN]-Punkte zu signierten Upload-URLs, `createSignedUrl` + RLS, Function-Limits, pg_cron, Vault und Dashboard-Deploy.

**Betreiber:**
- `material.sql` ausführen;
- Function `materials` anlegen;
- `pg_cron` einschalten (optional);
- Website-Dateien hochladen: jetzt mehrere (`index.html` + `pdf/…`).

### Phase 2 – In-App-Benachrichtigungen, Einstellungen, Erinnerungen
**Inhalt:** `benachrichtigungen.sql` (7.1/7.2), `notify`, Trigger für Material, `run_reminders` (stündlich), Glocke, Center, Einstellungen, Deep-Links, `notify_self`, `admin_broadcast`.
**Betreiber:** SQL, `pg_cron`.

### Phase 3 – Admin-Ereignisse, gemeinsame Warteschlange, Benutzerverwaltung
**Inhalt:** `admin.sql` (`admin_events`, `user_reports`, Benutzerliste nach Datenkatalog, Sperren mit Audit), gemeinsame Moderations-Warteschlange (Börse + Material), Ereignisliste, Protokoll-Ansicht.
**Betreiber:** SQL.

### Phase 4 – Push (Nutzer und Admin)
**Inhalt:** `push.sql`, Function `push` (`setup`, `rotate`, `dispatch`), Vault-Schlüssel, Outbox, Service Worker, Abo-Verwaltung, Ruhezeiten, Admin-Push, Monitoring.
**Zuerst prüfen:** Web-Push-Bibliothek für Deno.
**Betreiber:** `pg_net`, Function `push`, „Push einrichten“ im Admin antippen, Website-Dateien inkl. `sw.js`.

### Phase 5 – Erweiterungen
Wochenrückblick, „Beliebt in deiner Klasse“, geteilte Karteikarten/Quizze der Klasse (+ Benachrichtigungstypen), Material optional in die öffentliche Börse, OCR (im Gerät, kostenlos) + Volltextsuche, Datei-Versionen, Vorbereitung native App (`push_subscriptions.platform`, FCM/APNs als zweiter Versandkanal).

**Warum diese Reihenfolge:**
- Phase 1 bringt den größten Nutzen und enthält **alle** Sicherheitsmechanismen, die Materialien brauchen: Zugriff, Prüfung, Moderation, Protokoll, Löschen.
- Phase 2 baut auf Materialien auf (Nachrichten zu neuen Uploads) und braucht keinen Push.
- Phase 3 erweitert die in Phase 1 schon funktionierende Moderation.
- Phase 4 hat den meisten Einrichtungsaufwand und nutzt Nachrichten (2) und Ereignisse (3).

---

## 14. Offene Entscheidungen (Betreiber)

| # | Frage | Vorschlag |
|---|---|---|
| E1 | Sichtbarkeit | **entschieden (B1):** alle angemeldeten Nutzer; Klasse nur für Benachrichtigungen/Filter |
| E2 | Grenzen pro Datei | **entschieden:** 10 MB, 40 Seiten; Fotos 6 pro Material |
| E3 | Moderation Material | **entschieden:** „erste 2“ (einstellbar) |
| E4 | Papierkorb | **entschieden (B5):** leert sich nie automatisch, nur durch den Admin |
| E5 | Signierte PDF-Links | **entschieden:** 60 s (Vorschau 10 min) |
| E6 | Push-Schlüssel | serverseitig + Vault (Ausweichweg: Secrets im Dashboard mit Schlüssel vom PC) |
| E7 | Admin sieht | Kontodaten + Moderationsinhalte, keine Lernstände (2.3) |
| E8 | Karteikarten/Quizze der Klasse | Phase 5 |
| E9 | Profilfotos | weiterhin keine (nur Avatare) |
| E10 | Speichern gelesener Nachrichten | 90 Tage, dann automatisch löschen |
| E11 | Website-Upload | ab Phase 1 mehrere Dateien statt einer (Liste kommt bei jeder Auslieferung) |
| E12 | Alte Börsen-Bilder | übernehmen und später per Admin-Aktion in den privaten Bucket sichern (3.3) |

---

## 15. Tests, Doku, Auslieferung (jede Phase)

### Tests
- **SQL (pglite)** mit Stubs für `storage`, `realtime`, `vault`, `cron`/`net` (Aufrufe werden protokolliert statt ausgeführt).
- **Was die Tests abdecken:**
  - Nicht angemeldet: nichts lesbar (Tabelle + Storage-Policy); angemeldet: nur Freigegebenes; fremde Klasse bekommt keine Benachrichtigung.
  - Eine Stimme pro Person.
  - Gelöscht oder verlassen: „nicht verfügbar“.
  - Kaskade füllt die Purge-Queue.
  - Moderation: unsichtbar bis zur Freigabe; Audit-Einträge.
  - Kein Selbst-Admin.
  - Bündelung und Dedupe; Uploader bekommt nichts.
  - Ruhezeit und Sommerzeit.
  - Outbox: Sperre, Backoff, 410 → Abo aus.
- **Fake-Server** spiegelt die Regeln.
- **e2e:** Upload mit Vorschau und Fortschritt, Fehlerfälle, Viewer, Stern, Lesezeichen, Papierkorb, Admin-Freigabe, Center, Einstellungen, Push mit simuliertem Service Worker.
- **Echte Instanz:** Nach Einrichtung prüft Claude die Endpunkte mit einem Testkonto. Die Umgebung „Paukbar-Code“ darf den Supabase-Host erreichen; es werden keine Daten verändert außer Testmaterial, das danach gelöscht wird.

### Review und Doku
- Abschluss jeder Phase: 360 px hell/dunkel, frischer Review.
- Doku aktualisieren:
  - `docs/server-setup.md` (Klick-Wege);
  - `CLAUDE.md` (neue Regeln: Datenkatalog Admin, Material-Zugriff, Push-Geheimnisse);
  - `PROJECT_STATUS.md`, `SESSION_NOTES.md`.

### Auslieferung
Reihenfolge immer:
1. SQL;
2. Functions;
3. Website-Dateien;
4. kurzer Test mit der Klasse.

---

**Empfehlung:** Mit **Phase 1** beginnen (E1–E5 sind entschieden; offen: E6–E12, Vorschläge siehe Tabelle). Davor als erster Arbeitsschritt die [PRÜFEN]-Punkte von Phase 1 gegen die echte Instanz klären; nur lesend, keine Änderungen ohne GO.
