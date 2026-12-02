# Börse Phase 1 (Mitschriften, PDFs, Klassen-Zuordnung, Stern, Speichern, Moderation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die bestehende Börse (Tabelle `zettel`) wird erweitert: Mitschriften/Lernzettel, PDF-Upload über Quarantäne + Edge Function, optionale Mehrfach-Klassen (nur Einordnung/Filter), Stern + Speichern, Papierkorb, Admin-Moderation mit Audit-Log.

**Architecture:** SQL bleibt in `supabase/schema.sql` (Börse) und `supabase/storage.sql` (Buckets), damit erneutes Ausführen nichts zurückdreht (Abweichung von „boerse.sql“, Begründung in IMPLEMENTATION_PLAN.md §16). Eine Edge Function `materials` (JS, per esbuild zu einer Datei gebündelt) prüft Uploads und räumt auf. Client: neue Server-Methoden in `fake.js` + `supabase.js`, pdf.js (legacy build, nachgeladen aus `pdf/`), UI in der bestehenden Börse.

**Tech Stack:** Postgres/RLS (pglite-Tests), Supabase Storage + Edge Functions (Deno), Preact+htm, pdfjs-dist 6.4.299 (exakt), pdf-lib 1.17.1 (exakt, nur Function + Tests).

**Spec:** `IMPLEMENTATION_PLAN.md` (Version 4), Abschnitte 3–6, 10, 12, 13 (Phase 1), 15.

## Global Constraints
- Zugriff: `can_read_zettel(owner, status, bucket)` = admin **or** (owner = uid and status ≠ 'uploading') **or** (status = 'visible' and (uid is not null or bucket = 'zettel')). `cohorts` kommt in keiner Policy/Lese-Regel vor.
- Alte Zeilen: `bucket='zettel'`, Lesbarkeit exakt wie heute; alte Bilder bleiben im öffentlichen Bucket `zettel`; nichts wird verschoben.
- Statuswerte: `uploading, pending, visible, rejected, hidden, deleted` (alte Werte bleiben).
- Grenzen: PDF ≤ 10 485 760 Bytes, ≤ 40 Seiten; Bilder ≤ 6 pro Eintrag, je ≤ 1 MB; Vorschau ≤ 300 KB; `cohorts` ≤ 3, Muster `^(fachabi|abi)-[a-z]{2,20}-1[0-3]$`; Titel 1–80, Beschreibung ≤ 300, Grund ≤ 300 (Meldung ≤ 200).
- Moderation Standard: `erste`, `first_n = 2`. Ratenlimit: 20 Upload-Starts / 10 min.
- Links: PDFs/Bild-Seiten 60 s, Vorschaubilder 600 s; Viewer lädt sofort als Blob.
- Klasse-Reiter bleibt unverändert. Claude-Version: kein Server, Börse aus.
- Keine Secrets im Code; nur URL + publishable Key in `src/config.js`. Keine Modell-IDs in Commits.
- UI-Texte Deutsch, Du-Ansprache; 360 px; hell/dunkel.

## Review Focus
1. Ältere App-Version nach dem SQL-Update: Lesen geht, Teilen/Löschen gibt klaren Fehler statt Absturz → Task 1 (Test: Client-Insert verweigert, alte Admin-RPCs laufen).
2. Upload bricht mittendrin ab (Netz weg nach `start`): Zeile bleibt `uploading`, ist unsichtbar, wird beim Aufräumen gelöscht → Task 1 (Test `svc_purge_collect` > 24 h) + Task 2.
3. Kaputte/verschlüsselte PDF oder falsche Endung (`.pdf` ist JPEG) → Function lehnt ab, Quarantäne gelöscht, Zeile weg → Task 2.
4. Eigentümer löscht alten öffentlichen Eintrag → sofort endgültig (kein Papierkorb, Datei weg) → Task 1 + Task 4.
5. Filter „Klasse“ mit Einträgen ohne Klasse → erscheinen in jedem Klassen-Filter (wie heute) → Task 1 + Task 3.

---

### Task 1: SQL – Börse erweitern (`schema.sql`, `storage.sql`)

**Files:**
- Modify: `supabase/schema.sql` (Börsen-Teil, Profile-Guard, Admin-RPCs), `supabase/storage.sql` (Bucket `materials`, Upload-Policy `zettel` entfernen)
- Modify: `tests/unit/support/supabase-stub.sql` (Rolle `service_role`, `storage.objects.metadata/created_at`)
- Create: `tests/unit/support/schema-before-boerse.sql` (Kopie des jetzigen `schema.sql`), `tests/unit/boerse-schema.test.js`
- Modify: `tests/unit/schema.test.js` (Tests über Client-Insert → RPC-Weg)

**Interfaces – Produces (SQL):**
- Spalten an `zettel`: `category`, `description`, `kind`, `bucket`, `cohorts text[]`, `file_path` (unique), `thumb_path`, `file_name`, `file_size`, `page_count`, `helpful_count`, `reject_reason`, `prev_status`, `deleted_at`, `deleted_by`, `deleted_by_admin`, `updated_at`; `image_path` nullable; Check `kind/paths`.
- Tabellen: `zettel_votes`, `zettel_saves` (PK zettel_id,user_id; kein Client-Grant), `zettel_reports.reason`, `moderation_settings` (Zeile `boerse/erste/2`), `audit_log`, `storage_purge_queue (bucket,path)`, `upload_attempts`.
- `can_read_zettel(z_owner uuid, z_status text, z_bucket text) returns boolean`.
- Client-RPCs (alle `security definer`, `auth.uid()`):
  - `list_boerse(p_subject text, p_category text, p_cohort text, p_sort text, p_offset int) returns setof jsonb` (nur `visible`, Seite 30, Felder: id,title,description,subject_id,category,kind,cohorts,status,mine,created_at,helpful,i_voted,i_saved,page_count,file_name,file_size,bucket,image_path,more_paths,thumb_path,file_path)
  - `my_zettel() returns setof jsonb` (eigene, ohne `uploading`, + reject_reason, deleted_by_admin)
  - `my_saved_zettel() returns setof jsonb` (+ `available`; Pfade null wenn nicht verfügbar)
  - `toggle_helpful(p_id uuid) returns jsonb {on,count}` (nur visible, nicht eigener)
  - `toggle_saved(p_id uuid) returns jsonb {on}` (Hinzufügen nur wenn lesbar+visible; Entfernen immer)
  - `report_zettel(p_id uuid, p_reason text)` (visible, nicht eigener, einmal)
  - `update_zettel_meta(p_id uuid, p_title text, p_description text, p_subject text, p_category text, p_cohorts text[])`
  - `delete_zettel(p_id uuid) returns jsonb {final, paths}` (bucket zettel → endgültig + Pfade; materials → Papierkorb)
  - `restore_zettel(p_id uuid)` (nur eigener Papierkorb ohne Admin-Löschung)
  - Admin: `admin_queue(p_tab text) returns setof jsonb` (tab pending|recheck|rejected|trash; + owner, owner_name, reports, report_reasons), `admin_moderate(p_id uuid, p_action text, p_reason text)` (approve|reject|recheck|remove|restore|purge), `admin_set_cohorts(p_id uuid, p_cohorts text[])`, `admin_get_moderation() returns jsonb`, `admin_set_moderation(p_mode text, p_first_n int)`, `admin_open_count() returns int`, `admin_storage_usage() returns jsonb {total_bytes, trash_bytes}`, `admin_empty_trash() returns int`
- Service-RPCs (nur `service_role`): `svc_begin_upload(p_user uuid, p_meta jsonb) returns jsonb {id, kind, pages}`, `svc_upload_row(p_user uuid, p_id uuid) returns jsonb`, `svc_finish_upload(p_user uuid, p_id uuid, p_files jsonb) returns jsonb {status}`, `svc_fail_upload(p_id uuid)`, `svc_is_admin(p_user uuid) returns boolean`, `svc_purge_collect() returns setof jsonb {bucket,path}`, `svc_purge_done(p_items jsonb)`.
- Fehlercodes (raise exception): `not_signed_in`, `banned`, `rate_limited`, `bad_meta`, `not_found`, `forbidden`, `reason_required`, `bad_paths`.
- Trigger: Kohorten-Sync (`cohort = cohorts[1]`, Muster/Anzahl prüfen → `bad_meta`), Stern-Zähler, After-Delete → Purge-Queue (alle Pfade, mit Bucket), `profiles_guard` (is_admin/banned nur ohne `auth.uid()` oder mit `paukbar.admin_action`=1 + admin; is_admin-Änderung → audit_log).
- Alte RPCs bleiben: `admin_pending` (nur pending/hidden), `admin_set_status`, `admin_delete`.
- Storage: Bucket `materials` (privat, 10 MB, pdf+jpeg), Select-Policy über `can_read_zettel`; keine Client-Insert/Update/Delete-Policy; Policy „zettel upload own folder“ entfernt.

- [ ] **Step 1: Stub + Snapshot + failing tests.** `cp supabase/schema.sql tests/unit/support/schema-before-boerse.sql`. Stub: `create role service_role nologin bypassrls`, Schema-Grants, `storage.objects` + `metadata jsonb default '{}'`, `created_at timestamptz default now()`. Tests in `boerse-schema.test.js` (pglite, Helfer wie `schema.test.js`, `svc()` = `set role service_role` ohne sub):
  - `upgrade keeps old notes exactly as readable as before`: altes Schema laden, Zeilen A(visible), B(pending), C(hidden) über alten Client-Insert, neues `schema.sql`+`storage.sql` 2× ausführen; für anon/B-Fremder/Eigentümer/Admin gleiche Sichtbarkeit wie vorher; `bucket='zettel'`, `category='lernzettel'`, `kind='images'`, `cohorts = array[cohort]`.
  - `clients cannot insert or delete notes directly` (Fehler permission denied).
  - `upload flow: begin → finish → visible for every signed-in user regardless of class` (Profil-Klassen verschieden/leer; anon sieht neuen Eintrag nicht).
  - `moderation erste 2: first two pending, approve counts, third visible`.
  - `cohorts: max 3, pattern checked, list filter includes untagged notes`.
  - `votes/saves: one per person, count via trigger, own note cannot be starred`.
  - `report with reason: 3 reports → hidden`.
  - `delete: materials → trash, restore; zettel bucket → final with paths; purge queue filled`.
  - `admin moderate requires reason for reject/remove; writes audit_log; non-admin forbidden`.
  - `profiles_guard: admin_ban works, user rpc cannot set is_admin, SQL editor can (audit row)`.
  - `svc rpcs not callable by authenticated`; `svc_purge_collect deletes uploading rows older than 24 h and orphan objects`.
  - `storage policy: materials object readable when note readable, never anon`.
- [ ] **Step 2:** `node --test tests/unit/boerse-schema.test.js` → FAIL (Funktionen fehlen).
- [ ] **Step 3:** SQL implementieren (Interfaces oben). `schema.sql`-Kopf-Kommentar aktualisieren.
- [ ] **Step 4:** `schema.test.js` auf RPC-Weg anpassen; `npm test` → alles grün.
- [ ] **Step 5:** Commit `feat(sql): Börse erweitern – Kategorien, PDF, Klassen, Stern, Papierkorb, Moderation`.

### Task 2: Edge Function `materials`

**Files:**
- Create: `supabase/functions/materials/check.js` (`checkPdf(bytes) → {pages}|throws code`, `checkJpeg(bytes, maxBytes) → true|throws`), `supabase/functions/materials/handler.js` (`createHandler(deps) → (Request) → Promise<Response>`, `quarantinePaths(uid,id,kind,pages)`, `finalPaths(uid,id,kind,pages)`), `supabase/functions/materials/main.js` (Deno.serve, echte deps)
- Modify: `build.mjs` (bündelt `main.js` → `dist/functions/materials/index.ts`, `npm:@supabase/supabase-js@2.119.0`, `npm:pdf-lib@1.17.1` extern), `package.json` (devDependency `pdf-lib` 1.17.1 exakt)
- Test: `tests/unit/materials-function.test.js`

**Interfaces:**
- deps: `{ rpc(name, args) → Promise<any>, userId(jwt) → Promise<string|null>, signUpload(path) → Promise<string>, download(path) → Promise<Uint8Array|null>, move(from,to) → Promise<void>, remove(bucket, paths) → Promise<void>, checkPdf, checkJpeg }`
- Requests (POST JSON, Header `Authorization: Bearer <jwt>`): `{action:'start', meta}` → `{id, uploads:[{key:'file'|'p1'..'p6'|'thumb', url}]}`; `{action:'finish', id}` → `{status}`; `{action:'purge'}` (nur Admin) → `{deleted}`. Fehler: HTTP 400/401/403 mit `{error:<code>}`; Codes `not_signed_in, forbidden, bad_pdf, pdf_encrypted, too_big, too_many_pages, bad_image, missing_file` + SQL-Codes. OPTIONS → CORS.
- Pfade: Quarantäne `q/<uid>/<id>/file.pdf|p<n>.jpg|thumb.jpg`; final `<uid>/<id>.pdf`, `<uid>/<id>-p<n>.jpg`, `<uid>/<id>.thumb.jpg`.

- [ ] **Step 1: failing tests:** `checkPdf` (echte 2-Seiten-PDF aus pdf-lib → pages 2; 41 Seiten → too_many_pages; JPEG-Bytes → bad_pdf; > 10 MB → too_big; verschlüsselt (Trailer mit `/Encrypt`) → pdf_encrypted), `checkJpeg`; Handler mit Stub-deps: start ruft `svc_begin_upload` mit Nutzer-ID und signiert alle Pfade; finish ok → move + `svc_finish_upload`; finish mit kaputter PDF → remove Quarantäne + `svc_fail_upload` + 400 `bad_pdf`; ohne JWT → 401; purge ohne Admin → 403; purge → remove je Bucket + `svc_purge_done`.
- [ ] **Step 2:** Tests rot.
- [ ] **Step 3:** Implementieren; `npm install --save-dev --save-exact pdf-lib@1.17.1`; Build-Schritt.
- [ ] **Step 4:** `npm test` grün; `npm run build` erzeugt `dist/functions/materials/index.ts` (ohne `from '@supabase` / `from 'pdf-lib'` – nur `npm:`-Importe).
- [ ] **Step 5:** Commit `feat(function): materials – Upload prüfen, Aufräumen`.

### Task 3: Server-Schnittstelle (Fake + Supabase)

**Files:**
- Create: `src/logic/boerse.js` (`CATEGORIES`, `CATEGORY_LABEL`, `MAX_COHORTS=3`, `LIMITS`, `REPORT_REASONS`, `REJECT_REASONS`, `cleanCohorts(list)`, `uploadError(meta)`, `formatBytes(n)`, `STATUS_LABEL`)
- Modify: `src/server/fake.js`, `src/server/supabase.js` (alte `listZettel/uploadZettel/reportZettel/deleteZettel/adminPending/adminSetStatus/adminDelete` ersetzt)
- Test: `tests/unit/boerse-logic.test.js`, `tests/unit/server-fake-boerse.test.js`, `tests/unit/server-supabase.test.js` (Börsen-Teil neu)

**Interfaces – Produces (beide Server gleich):**
- `Entry = { id, title, description, subjectId, category, kind, cohorts, status, mine, createdAt, helpful, iVoted, iSaved, pageCount, fileName, fileSize, legacy, thumbUrl, rejectReason, deletedByAdmin, available? , ownerId?, ownerName?, reports?, reportReasons? }`
- `listBoerse({subjectId, category, cohort, sort, offset}) → {items: Entry[], more}`; `myEntries() → Entry[]`; `savedEntries() → Entry[]`
- `entryFiles(entry) → {pages: string[]} | {pdf: Blob}`
- `uploadEntry({title, description, subjectId, category, cohorts, pdf?: Blob, fileName?, images?: Blob[], thumb: Blob, pageCount, onProgress?(0..1)}) → {id, status}`
- `toggleHelpful(id) → {on, count}`, `toggleSaved(id) → {on}`, `reportEntry(id, reason)`, `updateEntry(id, {title, description, subjectId, category, cohorts})`, `deleteEntry(id) → {final}`, `restoreEntry(id)`
- Admin: `adminQueue(tab) → Entry[]`, `adminModerate(id, action, reason)`, `adminSetCohorts(id, cohorts)`, `adminModeration() → {mode, firstN}`, `adminSetModeration(mode, firstN)`, `adminOpenCount() → number`, `adminStorage() → {totalBytes, trashBytes}`, `adminEmptyTrash() → number`, `adminCleanup() → {deleted}`
- Supabase: Upload per `put(url, blob, contentType, onProgress)` (Standard: XHR PUT, Header `content-type`, `x-upsert: false`, `apikey`); Function-Aufruf `sb.functions.invoke('materials', {body})`, Fehler-Code aus `error.context.json().error`; Listen-Vorschau per `createSignedUrls(paths, 600)` (Bucket materials) bzw. `getPublicUrl` (Bucket zettel); `entryFiles` per `createSignedUrls(paths, 60)` + `fetch` → Blob.
- Fake: gleiche Regeln (Moderation, Papierkorb, Stern, Meldungen 3 → hidden, PDF-Magic `%PDF-`, Seiten ≤ 40, Größe), `_setProfileCohort(email, cohort)` nicht nötig – Filter nur nach `cohorts`.

- [ ] **Step 1:** failing tests: Logik (`cleanCohorts` dedupe/max 3/ungültige raus; `uploadError` für jede Grenze), Fake (Upload → pending; Admin approve → für andere sichtbar; Klasse egal; Filter ohne Klasse; Stern/Speichern; Papierkorb + Restore; alter Eintrag endgültig; Melden 3× → hidden), Supabase-Mock (`listBoerse` ruft `rpc list_boerse` mit Parametern + signiert Vorschauen; `uploadEntry` ruft invoke start → put je Datei → invoke finish; Fehler `bad_pdf` aus Function wird `code`).
- [ ] **Step 2:** rot. **Step 3:** implementieren. **Step 4:** `npm test` grün.
- [ ] **Step 5:** Commit `feat(server): Börsen-Schnittstelle (Einträge, Stern, Speichern, Papierkorb, Moderation)`.

### Task 4: Börse-Oberfläche (Liste, Filter, Viewer, Upload, Meine, Gespeichert)

**Files:**
- Create: `src/logic/pdf.js` (`loadPdfJs()`, `pdfPageCount(blob)`, `pdfThumb(blob, width=480) → Blob`, `renderPdfPages(blob, width, onPage(i, url))`), `src/ui/BoerseUpload.js` (`BoerseUpload({onDone, cohort})`), `src/ui/BoerseViewer.js` (`EntryViewer({entry, onChange})`, `ReportSheet`)
- Modify: `src/ui/Boerse.js` (`BoersePanel`: Unterteilung „Entdecken | Meine“, Filter Klasse/Kategorie/Fach, Sortierung Neu/Hilfreich, Karten mit Klassen-Chips/Stern/Lesezeichen, „Mehr laden“; `MyEntries`), `src/ui/ZettelTab.js` (Gespeichert: Abschnitt „Aus der Börse“; `UploadSheet` nur noch lokal), `src/styles.css`, `build.mjs` (pdf.js-Dateien nach `dist/pdf/` und `dist/site/pdf/`), `package.json` (`pdfjs-dist` 6.4.299 exakt)
- Test: `tests/e2e/boerse.test.mjs` (neu geschrieben)

**Interfaces:** Consumes Task 3. pdf.js aus `new URL('pdf/pdf.min.mjs', location.href)` (Worker `pdf/pdf.worker.min.mjs`), legacy build.

- [ ] **Step 1:** e2e-Tests (fakeServer): Upload Fotos mit 2 Klassen → „wartet auf Freigabe“ in „Meine“; Admin gibt frei → andere Person (andere Klasse) sieht ihn; Filter Kategorie/Klasse/Fach; Stern zählt; Speichern → erscheint in Zettel → Gespeichert; PDF-Upload (pdf-lib-Datei, 2 Seiten) → Vorschau + „2 Seiten“, Viewer zeigt 2 Seiten; Fehler: Datei kein PDF; Löschen → Papierkorb → Wiederherstellen; 360 px ohne horizontales Scrollen.
- [ ] **Step 2:** rot. **Step 3:** implementieren. **Step 4:** `npm run e2e` grün (inkl. alter Tests).
- [ ] **Step 5:** Commit `feat(ui): Börse mit Mitschriften, PDFs, Klassen, Stern, Speichern, Papierkorb`.

### Task 5: Admin-Moderation

**Files:**
- Create: `src/ui/AdminBoerse.js` (`AdminBoerse({onCount})`: Reiter Ausstehend/Erneut prüfen/Abgelehnt/Papierkorb, Aktionen mit Grund-Sheet, Klassen korrigieren, Einstellung Moderation, Speicher-Kachel, „Papierkorb leeren“, „Aufräumen jetzt“)
- Modify: `src/ui/Admin.js` (alte Listen raus, `AdminBoerse` rein, Kachel offene Aufgaben), Profil-Reiter-Punkt für Admins (`adminOpenCount`)
- Test: `tests/e2e/admin.test.mjs` (angepasst)

- [ ] **Step 1:** e2e: Ablehnen ohne Grund nicht möglich; mit Grund → Eigentümer sieht „Abgelehnt: …“; Erneut prüfen → unsichtbar; Entfernen → Papierkorb; Wiederherstellen; Moderation auf „aus“ → nächster Upload sofort sichtbar; Punkt am Profil-Reiter bei offenen Aufgaben.
- [ ] **Step 2–4:** rot → implementieren → `npm run e2e` grün.
- [ ] **Step 5:** Commit `feat(admin): Börsen-Moderation mit Grund, Papierkorb, Einstellungen`.

### Task 6: Doku, Review, Auslieferung

**Files:** `docs/server-setup.md` (§10 Börse Phase 1: SQL, Bucket, Function anlegen, JWT-Prüfung, Test), `IMPLEMENTATION_PLAN.md` (§16 Abweichungen), `CLAUDE.md` (Börsen-Regeln, Datenkatalog), `PROJECT_STATUS.md`, `SESSION_NOTES.md`, `website/` (index.html + pdf/)

- [ ] **Step 1:** Screenshots 360 px hell/dunkel (Börse, Upload, Viewer, Admin) ansehen und Fehler beheben.
- [ ] **Step 2:** Frischer Review (ganzer Branch), Funde beheben, Tests grün.
- [ ] **Step 3:** Doku; `npm run build`; `cp -r dist/site/* website/`; Claude-Artifact neu veröffentlichen.
- [ ] **Step 4:** Commit + Push; Dateien an Betreiber: `schema.sql`, `storage.sql`, `dist/functions/materials/index.ts`, `website/index.html` + `website/pdf/*`; Reihenfolge nennen.
