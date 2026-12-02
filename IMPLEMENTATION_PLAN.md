# Paukbar – Großes Update: Klassen-Materialien (PDF), Bewerten & Speichern, Benachrichtigungen, Push, Admin-Moderation

**Stand:** 2026-12-02 · **Status:** Plan zur Freigabe. Bis zum ausdrücklichen „GO“ wird kein Code geändert.
**Grundlage:** Analyse des aktuellen Codes (Commit `422677b`), `CLAUDE.md`, `PROJECT_STATUS.md`, `SESSION_NOTES.md`, `supabase/*.sql`.

---

## 0. Kurzfassung

- **Was:** Paukbar bekommt einen klassen-privaten Material-Bereich (Mitschriften und Lernzettel als PDF oder Fotos), Sterne („hilfreich“) und Lesezeichen („gespeichert“), ein Benachrichtigungscenter mit Einstellungen, echte Web-Push-Nachrichten und ein Admin-System mit Ereignissen, Moderation und Protokoll.
- **Wie:** Es baut auf dem vorhandenen Stack auf: Supabase mit Postgres, RLS, Storage, Realtime, und neu Edge Functions plus pg_cron. Preact und htm bleiben, ebenso der bestehende Upload-Bildschirm, die Börse, das Klassen-System und das Admin-Panel. Kosten: **0 €**, alles im Gratis-Rahmen von Supabase und der Browser-Push-Dienste.
- **Reihenfolge, 5 Phasen:**
  1. Materialien mit PDF
  2. Benachrichtigungscenter (In-App)
  3. Admin-Ereignisse und Moderation
  4. Web-Push
  5. Erweiterungen
- **Jede Phase** ist einzeln nutzbar und auslieferbar und hat eigene Tests und einen eigenen Review.
- **Wichtigste Risiken:**
  - Web-Push auf dem iPhone geht nur, wenn die App auf dem Home-Bildschirm installiert ist (ab iOS 16.4).
  - Echte Dateiprüfung und Push brauchen Supabase Edge Functions. Die muss der Betreiber einmalig im Dashboard anlegen; die Klick-Anleitung kommt mit.
  - Der Gratis-Speicher (1 GB) reicht für etwa 300 bis 1000 PDFs.

---

## 1. Analyse: Was es heute schon gibt

| Bereich | Bestand (Datei) | Nutzbar für das Update |
|---|---|---|
| **Klassen** | `supabase/klasse.sql`: `classes`, `class_members` (eine Klasse pro Person), `my_class_id()`, `class_overview()`, `class_entries`, `duels`, `class_timetable`, private Realtime-Kanäle `class:<id>`; UI `src/ui/KlasseTab.js` mit Unterreitern Duelle/Rangliste/Stundenplan/Kalender | Klassen-Zugehörigkeit und RLS-Muster (`class_id = my_class_id()`). Der neue Unterreiter **„Material“** kommt dazu. |
| **Uploads** | `src/ui/ZettelTab.js` `UploadSheet` (bis 6 Fotos, Verkleinern `logic/image.js`, Titel, Fach, Klasse/Kohorte, Bestätigung „selbst erstellt“); Börse `zettel` (öffentlich, `image_path` + `more_paths`, Status `pending/visible/hidden`, erste 3 Zettel brauchen Freigabe, 3 Meldungen → versteckt); Bucket `zettel` **öffentlich**, nur JPEG ≤ 600 KB | Upload-Bildschirm wird erweitert (PDF, Kategorie, Beschreibung). Melde- und Freigabe-Logik dient als Vorbild. Die Börse bleibt, siehe Entscheidung E1. |
| **Ansicht** | `src/ui/Boerse.js` `PageSwiper` (Seiten wischen), `ZettelViewer`; Lernzettel als Bilder `logic/sheetImage.js` | Der Viewer bleibt für Bilder, neu kommt ein PDF-Viewer im selben Stil. |
| **Gespeichert** | `state.saved` (lokal synchronisiert, nur für offizielle Paukbar-Lernzettel), Zettel-Reiter „Gespeichert“ | Wird erweitert: Server-Lesezeichen für Klassen-Materialien. Die bestehenden Lesezeichen bleiben. |
| **Toasts** | `app.toast()` (2,6 s, verschwindet von selbst) | Bleibt so. Neue Aktionen nutzen es mit. |
| **Benachrichtigungen** | **keine** (kein Center, kein Service Worker, keine Push-API). Es gibt nur den Update-Banner und den Einladungs-Banner (Realtime). | Wird neu gebaut. |
| **Admin** | `profiles.is_admin/banned/approved_count`; RPCs `admin_stats`, `admin_pending`, `admin_set_status`, `admin_delete`, `admin_ban`, `admin_newsletter`; UI `src/ui/Admin.js` (Profil → Admin: Kacheln, Freigaben, Newsletter) | Wird erweitert: Ereignisse, Moderations-Warteschlange, Protokoll, Einstellungen. |
| **Registrierung** | `handle_new_user()`-Trigger auf `auth.users` legt `profiles` an; Anmeldung per E-Mail-Code, automatisch (keine Freigabe) | Der Trigger erzeugt zusätzlich ein Admin-Ereignis. |
| **Profilbilder** | **keine Foto-Uploads**: Avatare sind Blitzi-Vorlagen (`logic/pass.js`) | „Neues Profilbild“ braucht keine Moderation (siehe E6). |
| **Zeit/Planer** | Planer-Einträge (Klausuren mit Themen) liegen in `user_state.state.planner.entries` (JSON, synchronisiert); Klassen-Termine in `class_entries` | Klausur-Erinnerungen werden serverseitig aus diesen Daten berechnet. |
| **Build** | `build.mjs`: zwei Ausgaben aus einem Code. Die Website (`dist/site/index.html`, eine Datei) wird vom Betreiber zu GitHub Pages hochgeladen. Die Claude-Version hat keinen Server. | Neu kommen **zusätzliche Dateien** im Website-Ordner: `sw.js` (Service Worker) und ein PDF-Modul, das erst bei Bedarf lädt. |
| **Tests** | node --test (inkl. pglite für SQL), Playwright e2e, Fake-Server `src/server/fake.js` (Spiegel der SQL-Regeln) | Jede neue Server-Funktion kommt in den Fake und in die Supabase-Anbindung und bekommt Tests (Projektregel). |

**Teilweise vorhanden:**
- Hochladen von Fotos, Melden, Freigeben, Admin-Freigabe und Toasts.
- Lesezeichen, aber nur lokal und nur für Paukbar-Lernzettel.
- Klassen-Zugriffsrechte.

**Fehlt komplett:**
- PDF, private Dateien, Sterne, Beschreibung, Kategorie.
- Benachrichtigungen jeder Art.
- Service Worker und Push.
- Admin-Ereignisse und Protokoll.
- Moderations-Einstellungen.

---

## 2. Entscheidungen, die der Betreiber vor dem GO treffen sollte

| # | Frage | Vorschlag (Claude) | Warum |
|---|---|---|---|
| **E1** | Börse und Klassen-Materialien: zusammenlegen oder getrennt? | **Getrennt:** Die Börse bleibt öffentlich (Fotos, nach Bildungsgang). Neu kommt **„Material“** im Klasse-Reiter, privat für die eigene Klasse, mit PDF. Später lässt sich ein Material optional „auch in die Börse“ teilen. | Die Anforderung verlangt private PDFs nur für Klassenmitglieder. Die Börse ist absichtlich öffentlich, ein Umbau würde Bestehendes brechen. |
| **E2** | Grenzen pro PDF | **10 MB, höchstens 40 Seiten** | Bei 1 GB Gratis-Speicher sind das etwa 100 große oder 1000 kleine PDFs. Handy-Scans liegen meist bei 1 bis 5 MB. |
| **E3** | Moderation (Standard) | Klassen-Material: **„erste 2 Uploads einer neuen Person prüfen“**. Börse wie bisher: „erste 3“. Pro Inhaltstyp im Admin umstellbar: `aus` / `erste N` / `alle`. | So kommt kein Spam von Fremden durch, ohne dass jeder Upload Arbeit macht. |
| **E4** | Push-Einrichtung | Der Betreiber legt einmal in Supabase an: 2 Edge Functions (Code zum Einfügen kommt mit), 2 Erweiterungen einschalten (`pg_cron`, `pg_net`) und 1 Geheimnis (VAPID-Schlüssel, erzeugt **im Gerät** über eine Admin-Seite, nie im Chat). Zeit: etwa 15 Minuten nach Anleitung. | Ohne Server-Teil gibt es keinen echten Push bei geschlossener App. |
| **E5** | „Neue Karteikarten / Quizze“ der Klasse | **Später (Phase 5).** Heute teilt die Klasse keine Karten oder Quizze. Die Benachrichtigungstypen werden aber schon angelegt. | Kein Inhalt, keine Nachricht. |
| **E6** | „Neues Profilbild“ | **Entfällt vorerst.** Es gibt nur Avatar-Vorlagen, also nichts zu moderieren. Erst wenn eigene Fotos kommen, wird der Typ aktiv. | Datenschutz: Bei Minderjährigen sind keine Fotos besser. |
| **E7** | Admin-Benutzerprofil | Admin sieht **Konto-Daten** (E-Mail, Datum, Klasse, Uploads, Meldungen, Sperre), **keine Noten oder Lernstände**. | Bestehende Regel aus `CLAUDE.md`: Admin sieht nur Summen. |

---

## 3. Zielbild für den Nutzer (UI)

### 3.1 Klasse → neuer Unterreiter „Material“ (Reiter: Duelle · Rangliste · **Material** · Stundenplan · Kalender)

Wenn 5 Reiter auf 360 px zu eng sind: „Stundenplan“ wird zu „Plan“.

```
[ Alle | Mitschriften | Lernzettel ]   Fach ▾   Sortierung: Neu ▾ (Neu · Hilfreich)
┌──────────────────────────────────────────┐
│ [PDF-Vorschau 1. Seite]  Zinsrechnung      │
│  Lernzettel · Mathe · 12 Seiten · 2,4 MB   │
│  von Noel · 02.12.  ★ 7   🔖               │
└──────────────────────────────────────────┘
[ + Material hochladen ]
```

- **Material-Karte:** Vorschaubild (1. Seite oder 1. Foto), Titel, Kategorie, Fach, Seiten und Größe, Uploader (Anzeigename), Datum, Sterne-Zahl, Stern-Knopf, Lesezeichen-Knopf, „⋯“ für Melden oder Löschen (eigene).
- **Öffnen:**
  - PDF-Viewer (Seiten wischen oder scrollen, Zoom per Pinch, „Herunterladen“, „Teilen“).
  - Fotos öffnen im vorhandenen `PageSwiper`.
- **Upload (erweitertes `UploadSheet`):**
  - Felder: Kategorie (Mitschrift oder Lernzettel), Titel, Beschreibung (optional, ≤ 300 Zeichen), Fach.
  - Datei: **PDF** oder Fotos.
  - Vorschau aller Seiten vor dem Veröffentlichen, Dateiname und Größe.
  - Fortschrittsbalken, klare Fehlermeldungen.
  - Bestätigung „selbst erstellt / keine fremden Arbeitsblätter“ wie in der Börse.
- **Hinweis bei Moderation:** „Wartet auf Freigabe – erst danach sieht deine Klasse es.“

### 3.2 Gespeichert (persönlich)
- Ort: Zettel-Reiter → „Gespeichert“. Der Bereich existiert schon und bekommt einen zweiten Abschnitt „Aus deiner Klasse“.
- Filter: Fach, Mitschrift/Lernzettel. Sortierung: neu gespeichert oder Beliebtheit. Öffnen, Entfernen.
- Gelöschtes oder nicht mehr erreichbares Material (gelöscht, versteckt, Klasse verlassen) erscheint als ausgegraute Karte „Nicht mehr verfügbar“ mit „Entfernen“.

### 3.3 Glocke und Benachrichtigungscenter
- Im Kopf (`src/ui/Header.js`) kommt ein Glocken-Symbol mit roter Zahl für ungelesene Nachrichten dazu, neben den Serien- und XP-Kacheln.
- **Center (Overlay):**
  - Filter-Chips: Alle · Lernen · Prüfungen · Motivation · Klasse · System.
  - Liste mit Symbol, Titel, Text, „vor 5 Min.“ (Tooltip: genaues Datum und Uhrzeit).
  - Ungelesene sind fett mit Punkt.
  - Wischen oder „⋯“ zum Löschen, „Alle als gelesen“.
  - Ein Tipp auf eine Nachricht öffnet das Ziel (Material, Thema, Planer-Eintrag, Klasse).
- **Einstellungen** (Profil → Profil → „Benachrichtigungen“):
  - Push an/aus (mit Erklärung; die Erlaubnis wird **erst nach Tipp** abgefragt).
  - Schalter pro Kategorie: Lernerinnerung, Prüfungen, Motivation, neue Mitschriften, neue Lernzettel, neue Karteikarten (bald), neue Quizze (bald), Änderungen gespeicherter Materialien.
  - Erinnerungszeit (z. B. 17:00), Ruhezeit (z. B. 21:30–07:00).

### 3.4 Admin (Profil → Admin, erweitert)
- **Unterreiter im Admin:** Übersicht · Moderation · Ereignisse · Nutzer · Protokoll · Einstellungen.
- **Moderation:** Warteschlange mit Tabs:
  - Ausstehend · Gemeldet · Erneut prüfen · Abgelehnt.
  - Inhalte: Material (PDF oder Bilder), Börse-Zettel, gemeldete Nutzer, neue Klassen.
  - Aktionen: Ansehen, Freigeben, Ablehnen (Grund aus Liste oder Freitext), Entfernen, Sperren.
- **Ereignisse:** Liste mit Schwere (Info, Wichtig, Kritisch), Filter und „erledigt“-Haken.
- **Nutzer:** Liste (neueste zuerst) mit E-Mail, Registrierungsdatum, Klasse, Uploads und Meldungen; Aktion: sperren oder entsperren.
- **Protokoll:** Wer hat wann was entschieden, mit Grund.
- **Einstellungen:** Moderationsmodus pro Inhaltstyp; welche Ereignisse als Admin-Push kommen.
- Klare optische Trennung: Der bestehende lila Admin-Kopf „Admin-Zentrale“ bleibt.

---

## 4. Datenbank (neu: `supabase/material.sql`, `supabase/benachrichtigungen.sql`, `supabase/admin.sql`)

Alle Dateien sind idempotent (wiederholbar), werden mit pglite getestet und vom Betreiber im SQL-Editor ausgeführt, in fester Reihenfolge nach `schema.sql`, `storage.sql` und `klasse.sql`.

### 4.1 Materialien
```sql
materials(
  id uuid pk, class_id uuid → classes on delete cascade, owner uuid → auth.users on delete cascade,
  category text check in ('mitschrift','lernzettel'),
  title text 1–80, description text ≤ 300, subject_id text ≤ 40, subject_name text ≤ 60,
  kind text check in ('pdf','images'),
  file_path text,            -- PDF: <class_id>/<material_id>.pdf (privater Bucket)
  image_paths text[] ≤ 6,    -- Fotos
  thumb_path text,           -- Vorschau 1. Seite (JPEG, klein)
  file_name text ≤ 120, file_size int ≤ 10 MB, page_count int 1–40,
  status text check in ('pending','approved','rejected','recheck') default 'approved' (Trigger setzt je nach Moderation),
  reject_reason text, helpful_count int default 0, reports int default 0,
  created_at, updated_at
)
material_votes(material_id, user_id, created_at, pk(material_id,user_id))      -- Stern, eine Stimme pro Person
material_saves(material_id, user_id, created_at, pk(material_id,user_id))      -- Lesezeichen (Verknüpfung, keine Kopie)
material_reports(material_id, reporter, reason text ≤ 200, created_at, unique(material_id,reporter))
```

**RLS / Rechte:**
- `materials` lesen nur bei `class_id = my_class_id()` und (`status = 'approved'` oder `owner = auth.uid()` oder Admin).
- Einfügen nur über die Edge Function (Service-Rolle). Löschen: eigenes oder Admin.
- Spalten `helpful_count`, `reports` und `status` darf der Client nicht schreiben (Spalten-Rechte wie bei `zettel`).
- `material_votes` und `material_saves`: nur eigene Zeilen einfügen und löschen. Einfügen nur, wenn das Material für mich lesbar ist (Policy mit `exists(... materials ...)`). `helpful_count` hält ein Trigger aktuell.
- Gespeichertes Material, das ich nicht mehr lesen darf, liefert die RPC `my_saved_materials()` mit `available = false` und **ohne** Datei-Pfade. Zeilen werden nicht gelöscht, damit der Hinweis „nicht mehr verfügbar“ möglich ist.

**Storage:** neuer **privater** Bucket `materials` (`public = false`, `allowed_mime_types` PDF und JPEG, `file_size_limit` 10 MB). Leserecht per Storage-Policy: Der erste Ordner im Pfad ist die `class_id`, und sie muss gleich `my_class_id()` sein, das Material muss freigegeben sein, Ausnahme eigene Dateien oder Admin. Die App lädt Dateien über **signierte URLs** (1 h gültig) oder einen authentifizierten Download, nie über öffentliche Links.

### 4.2 Benachrichtigungen
```sql
notifications(
  id bigserial pk, user_id uuid → auth.users on delete cascade,
  category text check in ('lernen','pruefung','motivation','klasse','system'),
  type text,                      -- z. B. 'material_new', 'exam_reminder', 'streak', 'system'
  title text ≤ 120, body text ≤ 300, link text ≤ 200 (App-interner Pfad, z. B. '#material=<id>'),
  data jsonb, group_key text, count int default 1,      -- Bündelung
  dedupe_key text, unique(user_id, dedupe_key),          -- keine Doppelten
  created_at, read_at timestamptz, pushed_at timestamptz
)
notification_settings(
  user_id pk, push boolean default false,
  cats jsonb default {lernen:true, pruefung:true, motivation:true, mitschrift:true, lernzettel:true, karteikarten:true, quiz:true, gespeichert:true},
  remind_at time default '17:00', quiet_from time default '21:30', quiet_to time default '07:00',
  tz text default 'Europe/Berlin', updated_at
)
push_subscriptions(id, user_id, endpoint text unique, p256dh text, auth text, user_agent text ≤ 200, created_at, last_ok_at, failures int)
```

**RLS:**
- Nur eigene Zeilen lesen, als gelesen markieren und löschen.
- Einfügen von `notifications` **nur** über `security definer`-Funktionen und Trigger. So kann niemand anderen Nachrichten schicken.
- Push-Abos: nur eigene anlegen und löschen.

**Bündelung:** Funktion `notify(user, category, type, title, body, link, group_key, dedupe_key)`. Gibt es für `(user, group_key)` heute schon eine ungelesene Nachricht, wird sie hochgezählt, statt eine neue anzulegen. Beispiel: „3 neue Lernzettel in Mathe“.

**Trigger:**
- Material freigegeben → `notify` an alle Klassenmitglieder **außer** dem Uploader, nur an die mit passender Kategorie-Einstellung. Keine fremden Klassen, weil die Mitglieder per `class_id` gewählt werden.
- Material geändert → Nachricht an Personen, die es gespeichert haben, wenn sie das eingeschaltet haben.

### 4.3 Erinnerungen (serverseitig, pg_cron)
- Ein Job **stündlich**: `run_reminders()` (security definer).
  - **Prüfung:** Klausuren aus `user_state.state.planner.entries` und übernommene Klassen-Termine, 3 Tage, 1 Tag und am Morgen vorher. Dedupe-Schlüssel `exam:<entry-id>:d<n>`.
  - **Lernen:** zur `remind_at`-Zeit in der Zeitzone der Person, wenn heute noch keine XP im Log stehen oder ein Tagesziel offen ist. Dedupe pro Tag.
  - **Wochenrückblick:** sonntags (Phase 5).
  - Ruhezeiten werden beachtet; was in die Ruhezeit fällt, wird auf deren Ende verschoben.
- **Motivation** (Serie, Level, Abzeichen) entsteht **im Gerät** bei der Aktion (Toast) und wird per RPC `notify_self(type, …)` eingetragen, begrenzt auf 10 pro Tag. Push dafür nur, wenn eingeschaltet. Standard: nur im Center, weil man es ja gerade selbst sieht.

### 4.4 Admin
```sql
admin_events(id bigserial, kind text, severity text check in ('info','wichtig','kritisch'),
  subject_type text, subject_id text, data jsonb (keine E-Mails/Inhalte), created_at, handled_at, handled_by)
moderation_settings(content_type text pk check in ('material','zettel','klasse','profilbild'), mode text check in ('aus','erste','alle'), first_n int default 2)
moderation_log(id bigserial, admin uuid, action text check in ('approve','reject','recheck','remove','ban','unban','restore'),
  target_type text, target_id text, reason text ≤ 300, created_at)
user_reports(reported uuid, reporter uuid, reason text ≤ 200, created_at, unique(reported, reporter))
client_errors(id, user_id, kind text, detail text ≤ 300, created_at)  -- z. B. Upload-Fehler; RPC mit Ratenlimit
```

**Ereignisquellen (Trigger und Funktionen):**
- `handle_new_user` → `user_signed_up` (info).
- Häufung von mehr als 10 Registrierungen pro Stunde → `signups_burst` (wichtig).
- `create_class` → `class_created` (info).
- Neues Material oder neuer Börse-Zettel mit Moderation → `needs_review` (wichtig).
- 3 Meldungen → `reported_hidden` (wichtig).
- Mehr als 20 Uploads einer Person in 10 min → `upload_burst` (wichtig).
- `too_many_attempts` beim Klassen-Code → `join_bruteforce` (wichtig).
- Upload-Fehler aus der App → `upload_error` (info; kritisch ab 10 pro Stunde).
- Fehler in der Edge Function → `tech_error` (kritisch).

**Rechte:**
- Alle `admin_*`-Funktionen prüfen `require_admin()` serverseitig, das gibt es schon. Normale Nutzer bekommen auf `admin_events`, `moderation_log` und die Einstellungen **keinen** Zugriff: `revoke all`, nur RPCs.
- Jede Moderations-RPC schreibt in `moderation_log`, in derselben Transaktion.

---

## 5. Server-Logik außerhalb von Postgres (Supabase Edge Functions, Deno)

| Function | Aufgabe | Sicherheit |
|---|---|---|
| `material-upload` | Nimmt Datei und Metadaten (multipart) entgegen. Prüft: angemeldet, nicht gesperrt, in einer Klasse; Größe ≤ 10 MB; **echtes Format** über die ersten Bytes (`%PDF-`, JPEG `FF D8 FF`); PDF öffnen und Seiten zählen (≤ 40, nicht verschlüsselt) mit `pdf-lib`. Speichert mit der Service-Rolle unter `<class_id>/<id>.pdf` und legt die Zeile an. Status nach Moderations-Einstellung. Fehler gehen in `admin_events`. | Der JWT der Person wird geprüft. Der Service-Schlüssel existiert nur als Secret in der Function. Der Client kann den Bucket nicht direkt beschreiben, weil die Insert-Policy fehlt. |
| `push-dispatch` | Ein Cron-Aufruf jede Minute über `pg_net` (oder ein DB-Webhook beim Einfügen): holt Nachrichten mit `pushed_at is null`, die außerhalb der Ruhezeit liegen und für die Push eingeschaltet ist. Sendet per **Web-Push (VAPID)** an alle Abos der Person, setzt `pushed_at`, zählt Fehler und löscht tote Abos (HTTP 404/410). Admin-Push läuft gleich, aus `admin_events` an Admin-Abos. | Der Push-Text enthält nur Titel und kurzen Text, **keine E-Mails oder Inhalte**. Die Admin-Payload sagt z. B. „Neuer Inhalt wartet auf Freigabe“. Der VAPID-Privatschlüssel ist nur ein Function-Secret. |

**Warum Edge Functions?**
- Postgres kann weder in Storage-Dateien hineinschauen noch Web-Push verschlüsseln.
- Der Bucket-MIME-Check von Supabase prüft nur den vom Client gesendeten Typ, also nicht den echten Inhalt.

**Kosten:** Der Gratis-Plan enthält 500 000 Function-Aufrufe pro Monat. Paukbar braucht etwa 45 000 (1 Cron pro Minute) plus Uploads.

---

## 6. Browser und App

- **Service Worker `sw.js`** (neue Datei in `dist/site/`, im selben Ordner wie `index.html` auf GitHub Pages):
  - empfängt `push`, zeigt eine Benachrichtigung (Icon `icon-192.png`, `tag` = group_key, so werden mehrere Nachrichten zusammengefasst);
  - bei `notificationclick` öffnet oder fokussiert er die App mit dem Link (`/#material=…`, `/#notifications`).
  - Kein Offline-Cache, damit sich der Update-Mechanismus nicht ändert.
- **Push aktivieren:** erst nach Tipp in den Einstellungen. Ablauf: `Notification.requestPermission()`, dann `pushManager.subscribe(VAPID public key)`, dann RPC `save_push_subscription`.
  - **iPhone:** Hinweis „Nur wenn Paukbar auf dem Home-Bildschirm liegt (iOS 16.4+)“; die vorhandene Install-Anleitung im Profil wird verlinkt.
- **PDF-Ansicht:** `pdf.js` (`pdfjs-dist`, gepinnt) wird **erst beim Öffnen eines PDFs** nachgeladen, als eigene Dateien `dist/site/pdf/pdf.min.mjs` und `pdf.worker.min.mjs`. Die Haupt-App bleibt so klein wie heute.
  - Viewer: Seiten als Canvas (Lazy, nur sichtbare Seiten), Zoom, Herunterladen (Blob aus signierter URL), Teilen.
  - Upload-Vorschau: Seiten zählen und alle Seiten zeigen, bevor man veröffentlicht; Vorschau der 1. Seite als JPEG, wird mit hochgeladen.
  - **Claude-Version:** Dort gibt es keine Klassen-Materialien, also kein pdf.js.
- **Upload-Fortschritt:** `XMLHttpRequest` mit `upload.onprogress` zur Edge Function (fetch kann keinen Upload-Fortschritt).
- **Deep-Links:** `#material=<id>`, `#notifications`, `#topic=<id>`, `#exam=<entryId>`. Das passt zum vorhandenen Muster `#duel=<id>` in `src/app.js`.
- **Realtime (optional):** Neue Nachricht erhöht die Glocken-Zahl live über `postgres_changes` auf `notifications` (eigene Zeilen, RLS). Ohne Realtime prüft die App beim Öffnen und alle 60 s im Vordergrund.

---

## 7. Betroffene und neue Dateien

**Neu:**
- **SQL:** `supabase/material.sql`, `supabase/benachrichtigungen.sql`, `supabase/admin.sql`
- **Edge Functions:** `supabase/functions/material-upload/index.ts`, `supabase/functions/push-dispatch/index.ts`
- **Logik:** `src/logic/materials.js` (Filter, Sortierung, Formatierung), `src/logic/notify.js` (Gruppierung, Ruhezeit, Textbausteine), `src/logic/pdf.js` (lädt pdf.js nach; Vorschau, Seitenzahl)
- **UI:** `src/ui/Materials.js` (Liste, Karte, Upload-Erweiterung), `src/ui/PdfViewer.js`, `src/ui/Notifications.js` (Center, Glocke), `src/ui/NotifySettings.js`, `src/ui/AdminModeration.js` (Moderation, Ereignisse, Nutzer, Protokoll, Einstellungen), `src/sw.js`
- **Tests:** `tests/unit/material-schema.test.js`, `notify-schema.test.js`, `admin-events-schema.test.js`, `materials.test.js`, `notify.test.js`, `server-materials.test.js`; e2e `materials.test.mjs`, `notifications.test.mjs`, `admin-moderation.test.mjs`, `push.test.mjs` (Playwright mit Push-Mock und Service Worker)

**Geändert:**
- `src/server/supabase.js` und `src/server/fake.js` (neue Funktionen, Fake spiegelt alle Regeln samt Bündelung)
- `src/app.js` (Overlays, Deep-Links, Glocken-Zähler)
- `src/ui/Header.js` (Glocke)
- `src/ui/KlasseTab.js` (Reiter „Material“)
- `src/ui/ZettelTab.js` (UploadSheet: PDF, Kategorie, Beschreibung, Fortschritt; Gespeichert: zweiter Abschnitt)
- `src/ui/ProfileTab.js` (Einstellungen-Eintrag)
- `src/ui/Admin.js` (Unterreiter)
- `src/ui/Privacy.js` (Texte zu Materialien, Push, Admin-Protokoll)
- `build.mjs` (kopiert `sw.js` und pdf.js-Dateien nach `dist/site`)
- `tests/unit/support/supabase-stub.sql` (Stub für pg_cron/pg_net-Aufrufe; Storage-Stub erweitern)
- `docs/server-setup.md` (neue Abschnitte mit Klick-Wegen)
- `CLAUDE.md`, `PROJECT_STATUS.md`, `SESSION_NOTES.md`

**Neue Abhängigkeiten** (exakt gepinnt, nur Website):
- `pdfjs-dist` (Anzeige und Vorschau).
- In den Edge Functions per Deno-Import: `pdf-lib` (Seiten zählen) und eine Web-Push-Bibliothek. Die genaue Bibliothek wird vor dem Einbau geprüft: Sie muss in Deno laufen und gepflegt sein.

**Keine neuen kostenpflichtigen Dienste.**

---

## 8. Probleme, Risiken, Kosten

| Thema | Risiko | Gegenmaßnahme |
|---|---|---|
| **iPhone-Push** | Nur als Home-Bildschirm-App ab iOS 16.4; im normalen Safari kein Push | Klarer Hinweis, Install-Anleitung; das In-App-Center funktioniert überall. |
| **Gratis-Projekt pausiert** | Supabase pausiert nach 7 Tagen ohne Nutzung, dann laufen kein Cron und kein Push | Bei aktiver Klasse kein Problem; im Admin Hinweis „letzter Cron-Lauf“. |
| **Speicher 1 GB** | Viele große Scans füllen ihn | 10 MB pro PDF, Admin-Kachel „Speicher belegt“, später Upgrade-Entscheidung des Betreibers. |
| **Datenverkehr 5 GB/Monat** | PDFs werden oft geöffnet | Vorschaubilder statt Volldatei in der Liste; die Datei lädt erst beim Öffnen; signierte URLs mit Browser-Cache. |
| **Manipulierte Uploads** | Gefälschter Typ, präparierte PDFs | Server-Check der ersten Bytes, Parsen mit pdf-lib, Grenzen; Anzeige nur über pdf.js (kein `<embed>`, kein Ausführen von PDF-JavaScript); Content-Type `application/pdf` mit Download-Header. |
| **Urheberrecht / Datenschutz** | Fremde Arbeitsblätter, Namen und Gesichter in Mitschriften | Pflicht-Bestätigung, Melden, Moderation, nur klassenintern sichtbar; Datenschutz-Text wird ergänzt. |
| **Doppelte Nachrichten** | Cron läuft doppelt, mehrere Geräte | `unique(user_id, dedupe_key)`, `pushed_at`, Push-`tag`. |
| **Spam** | Viele Uploads auf einmal | Bündelung über `group_key`, Ratenlimit für Uploads (20 pro 10 min) mit Admin-Ereignis. |
| **Zeitzonen / Sommerzeit** | Erinnerung zur falschen Stunde | Alles serverseitig mit `timezone(tz, now())`; Tests für den Umstellungstag. |
| **Admin-Sicherheit** | Normale Nutzer sehen Admin-Daten | Nur RPCs mit `require_admin()`, `revoke all` auf Tabellen, pglite-Tests „Nicht-Admin bekommt nichts“; keine E-Mails in Push-Texten. |
| **Betreiber-Aufwand** | Edge Functions und Secrets im Dashboard sind neu für ihn | Schritt-für-Schritt-Anleitung mit Klick-Wegen; Admin-Seite „Einrichtung prüfen“ (Funktionen erreichbar? Cron aktiv? Schlüssel gesetzt?). |
| **Single-File-Build** | `sw.js` und pdf.js sind zusätzliche Dateien | Der Betreiber lädt künftig 3 bis 5 Dateien statt einer hoch; Anleitung und eine Datei-Liste beim Ausliefern. |
| **Laufende Kosten** | – | **0 €** (Supabase Free, Browser-Push-Dienste gratis, GitHub Pages gratis). Erst bei viel Wachstum: Supabase Pro etwa 25 $/Monat. |

---

## 9. Phasen und Reihenfolge

Jede Phase ist ein eigener Plan in `docs/superpowers/plans/` mit TDD, frischem Review am Ende und eigener Auslieferung.

### Phase 1 – Klassen-Materialien mit PDF (größter Nutzen, zuerst)

**Inhalt:**
- `material.sql`: Tabellen, privater Bucket, RLS, Sterne, Lesezeichen, Meldungen, `my_saved_materials()`.
- Edge Function `material-upload`.
- Fake und Supabase-Anbindung.
- UI: Klasse → Material (Filter, Sortierung, Karten), Upload mit PDF-Vorschau, Fortschritt und Fehlermeldungen, PDF-Viewer mit Download, Gespeichert-Abschnitt.
- Moderations-Basis: Status und die Einstellung „erste N“ (nur DB-Seite, die Admin-Ansicht dafür kommt in Phase 3; bis dahin nutzt der Admin die vorhandene Freigabe-Liste, die um Materialien erweitert wird).

**Betreiber:** SQL ausführen, eine Edge Function anlegen, Secret (Service-Key) ist in Supabase-Functions automatisch verfügbar.
**Aufwand:** groß (1 Session).

### Phase 2 – Benachrichtigungscenter (In-App), Einstellungen, Erinnerungen

**Inhalt:**
- `benachrichtigungen.sql`: Tabellen, `notify()`, Bündelung, Trigger für neue Materialien, `run_reminders()` und pg_cron-Job.
- Glocke, Center, Einstellungen, Deep-Links, Motivation-Einträge.

**Betreiber:** SQL, Erweiterung `pg_cron` einschalten.
**Aufwand:** mittel.

### Phase 3 – Admin-Ereignisse und Moderation

**Inhalt:**
- `admin.sql`: Ereignisse, Moderations-Einstellungen, Protokoll, Nutzer-Meldungen, Fehler-Log.
- Admin-Unterreiter (Moderation, Ereignisse, Nutzer, Protokoll, Einstellungen), Ablehnen mit Grund, „erneut prüfen“.

**Betreiber:** SQL.
**Aufwand:** mittel.

### Phase 4 – Web-Push (Nutzer und Admin)

**Inhalt:**
- `sw.js`, Abo-Verwaltung, Edge Function `push-dispatch`, VAPID-Schlüssel-Seite im Admin (Erzeugung im Gerät), Ruhezeiten, Admin-Push-Auswahl.
- Build kopiert die Zusatzdateien.

**Betreiber:** Erweiterung `pg_net`, zweite Function, 2 Secrets (VAPID), künftig mehrere Dateien hochladen.
**Aufwand:** mittel bis groß.

### Phase 5 – Erweiterungen (nach Bedarf)

- Wochenrückblick.
- „Beliebt in deiner Klasse“.
- Geteilte Karteikarten und Quizze der Klasse samt Benachrichtigungen (E5).
- Optional: Material zusätzlich in die öffentliche Börse.
- **OCR-Vorbereitung:** Spalte `materials.text` (leer); später entweder Texterkennung im Gerät (Tesseract.js, gratis, langsam) oder in einer Edge Function. Danach Volltextsuche (`tsvector`, deutsch).
- **Native App später:** `notifications` bleibt die Quelle; der Push-Versand bekommt einen zweiten Kanal (FCM/APNs) neben Web-Push. `push_subscriptions` erhält eine Spalte `platform`.

**Warum diese Reihenfolge:**
- Materialien sind die Basis für „neue Mitschriften/Lernzettel“-Nachrichten und für Moderation.
- Das In-App-Center funktioniert ohne Einrichtungsaufwand und auf jedem Gerät.
- Push kommt zuletzt, weil es den meisten Einrichtungsaufwand braucht und auf Center und Einstellungen aufbaut.

---

## 10. Tests und Qualität (pro Phase)

- **SQL (pglite):**
  - Fremde Klasse sieht nichts (Material, Datei-Policy, Stimme, Speichern).
  - Eine Stimme pro Person, Zurücknehmen geht.
  - Gelöscht oder verlassen ergibt „nicht verfügbar“.
  - Bündelung und Dedupe; Uploader bekommt keine Nachricht.
  - Ruhezeit und Zeitzone.
  - Nicht-Admin bekommt keine Admin-Daten; jede Moderation landet im Protokoll.
- **Fake-Server** spiegelt alle Regeln. e2e mit Fake: Upload mit Vorschau und Fortschritt, Viewer, Stern, Lesezeichen, Center, Einstellungen, Admin-Ablauf, Push mit simuliertem Service Worker.
- **Edge Functions:** Deno-Tests für die Format-, Größen- und Seitenprüfung und den Push-Versand (mit Mock), soweit lokal möglich. Gegen die echte Instanz prüft Claude die Endpunkte nach dem Einrichten (Umgebung „Paukbar-Code“ darf den Supabase-Host erreichen), mit einem Testkonto des Betreibers.
- **Abschluss jeder Phase:** 360 px hell und dunkel per Screenshot, frischer Review, Doku-Update (`CLAUDE.md`, `PROJECT_STATUS.md`, `SESSION_NOTES.md`, `docs/server-setup.md`).

---

## 11. Was nach dem GO als Erstes passiert

1. Entscheidungen E1–E7 bestätigen oder ändern (eine Nachricht reicht).
2. Phase 1 als eigenen Plan schreiben (`docs/superpowers/plans/…-material.md`), dann mit TDD bauen.
3. Nach Phase 1: Auslieferung (SQL, Function-Anleitung, Website-Dateien) und kurzer Test mit der Klasse, bevor Phase 2 startet.
