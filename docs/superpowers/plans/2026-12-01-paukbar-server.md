# Paukbar-Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Website-Nutzer melden sich mit E-Mail + Code an, ihr Stand liegt auf Supabase, und alle sehen eine moderierte Materialbörse.

**Architecture:** Eine schmale Server-Schnittstelle (`src/server/`) mit zwei Umsetzungen: Supabase (echt) und ein Fake im Speicher (Tests). Der Store bekommt einen Modus `cloud`. Die Regeln (Freigabe der ersten 3 Zettel, Verstecken ab 3 Meldungen, Sperren, Admin) liegen im SQL (RLS + Trigger + RPC) und werden vom Fake gespiegelt.

**Tech Stack:** Preact + htm, esbuild, `@supabase/supabase-js@2.119.0`, `@electric-sql/pglite` (nur Tests, Version ≥ 2 Wochen alt pinnen), node --test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-paukbar-server-design.md`

## Global Constraints
- UI-Texte Deutsch, Du-Ansprache.
- Code-Länge: 6 Ziffern. Freigabe nötig, solange `approved_count < 3`. Verstecken ab `reports >= 3`.
- Bilder für die Börse: längste Seite max. 1600 px, JPEG, Ziel ≤ 300 KB.
- Nur `SERVER_URL` und publishable/anon Key im Code (`src/config.js`); niemals Service-/Secret-Key.
- Server nur auf der Website: aus, wenn `window.top !== window` (Claude-Artifact) oder Config leer. Claude-Version verhält sich wie heute.
- Newsletter-Haken nie vorausgewählt; Anmeldung funktioniert ohne Haken.
- Admin sieht nie Einzel-Fortschritt/Noten – nur Aggregate.
- Tests: `?test=1&fakeServer=1` schaltet in e2e den Fake ein; im Fake ist der Code immer `123456`.

## Review Focus
1. Server schläft/offline beim Start → App öffnet nach max. 8 s mit lokalem Cache und Hinweis "Offline", kein Hänger (Test in Task 3 + 4).
2. Falscher/abgelaufener Code, Tippfehler in der Mail → klare Meldung, "Code neu senden", Eingabe bleibt erhalten (Test in Task 4).
3. Zwei Geräte: veralteter lokaler Cache darf neueren Server-Stand beim Start nicht überschreiben (Test in Task 3).
4. Gesperrte Person / ohne Anmeldung versucht hochzuladen → abgewiesen mit Meldung, nichts gespeichert (Test in Task 1 + 2 + 6).
5. Riesiges Handyfoto (z. B. 4000×3000) oder Nicht-Bild → verkleinert unter 300 KB bzw. abgelehnt (Test in Task 6).

---

### Task 1: Server-Schnittstelle + Fake

**Files:**
- Create: `src/server/fake.js`, `src/server/index.js`
- Test: `tests/unit/server-fake.test.js`

**Interfaces:**
- Produces `createFakeServer({ latencyMs = 0, offline = false } = {}) -> Server` and `getServer(config, env) -> Server | null` (index.js: `null` wenn Config leer oder gerahmt; Fake wenn `env.fake`).
- `Server` (alle Methoden async, Fehler als `Error` mit `.code`):
  - `sendCode(email)`; `verifyCode(email, code) -> { userId, email }` (Fehler `bad_code`); `currentUser() -> {userId,email}|null`; `signOut()`; `deleteAccount()`
  - `getProfile() -> { newsletter, isAdmin, banned, approvedCount }`; `setNewsletter(on: boolean)`
  - `getState() -> { state, updatedAt } | null`; `putState(state) -> { updatedAt }`; `getThumb(id) -> string|null`; `putThumb(id, dataUrl)`
  - `listZettel({ subjectId } = {}) -> [{ id, title, subjectId, imageUrl, status, mine, createdAt }]` (sichtbare + eigene)
  - `uploadZettel({ title, subjectId, blob }) -> { id, status }` (Fehler `not_signed_in`, `banned`)
  - `reportZettel(id)` (pro Person einmal zählt); `deleteZettel(id)` (nur eigene)
  - `adminStats() -> { users, active7, xpTotal, quizTotal, topSubjects: [{ subjectId, n }] }`; `adminPending()`; `adminSetStatus(id, 'visible'|'hidden')`; `adminDelete(id)`; `adminBan(userId, banned)`; `adminNewsletterList() -> [email]` (Fehler `forbidden` für Nicht-Admins)
  - Fake-Extras nur für Tests: `fake._as(email)`, `fake._makeAdmin(email)`.

- [ ] **Step 1: Failing tests** – `tests/unit/server-fake.test.js`:
  - `verifyCode` mit `'000000'` wirft `bad_code`; mit `'123456'` liefert `{ email }`.
  - Neuer Nutzer: 1.–3. Upload `status: 'pending'`; nach `adminSetStatus(...,'visible')` dreimal ist der 4. Upload sofort `'visible'`.
  - Drei verschiedene Melder → Zettel `hidden`; dieselbe Person dreimal → bleibt `visible`.
  - Ohne Anmeldung `uploadZettel` → `not_signed_in`; gesperrt → `banned`.
  - `adminStats` als Nicht-Admin → `forbidden`; als Admin enthält keine E-Mails/Einzelwerte.
  - `listZettel` ohne Anmeldung zeigt nur `visible`.
  - `offline: true` → jede Methode wirft `offline`.
- [ ] **Step 2:** `node --test tests/unit/server-fake.test.js` → FAIL (Modul fehlt).
- [ ] **Step 3:** Fake + `getServer` implementieren (Daten in Maps; `imageUrl` = Data-URL des Blobs).
- [ ] **Step 4:** Test → PASS; `npm test` grün.
- [ ] **Step 5:** Commit `feat(server): Schnittstelle und Fake`.

### Task 2: Datenbank-Schema (SQL) mit Tests

**Files:**
- Create: `supabase/schema.sql`, `supabase/storage.sql`, `tests/unit/schema.test.js`, `tests/unit/support/supabase-stub.sql`
- Modify: `package.json` (devDependency `@electric-sql/pglite`)

**Interfaces:**
- Produces Tabellen `profiles`, `user_state`, `user_thumbs(user_id, id, data_url, primary key(user_id,id))`, `zettel`, `zettel_reports`; Trigger `on auth.users insert → profiles`; RPCs `admin_stats()`, `admin_pending()`, `admin_set_status(zettel_id uuid, new_status text)`, `admin_delete(zettel_id uuid)`, `admin_ban(target uuid, is_banned boolean)`, `admin_newsletter()`, `delete_my_account()`; Spaltennamen wie im Spec. Task 5 ruft genau diese RPC-Namen.
- Stub für Tests: Schema `auth` mit `users(id uuid, email text)` und `auth.uid()` aus `current_setting('request.jwt.claim.sub', true)`; Rollen `anon`, `authenticated`.

- [ ] **Step 1: Failing tests** in `schema.test.js` (pglite, Stub + schema.sql laden, Rolle per `set role` + `set request.jwt.claim.sub`):
  - Nutzer A sieht `user_state` von B nicht (0 Zeilen) und kann es nicht ändern.
  - `anon` sieht nur `zettel.status = 'visible'`; Insert als `anon` schlägt fehl.
  - 1.–3. Zettel eines Nutzers bekommen per Trigger `pending`, ab `approved_count >= 3` `visible`.
  - 3 Meldungen verschiedener Nutzer → `hidden`; Doppelmeldung derselben Person wird abgewiesen (unique).
  - `admin_stats()` als Nicht-Admin → Fehler; als Admin Zahlen korrekt.
  - Gesperrter Nutzer: Insert in `zettel` schlägt fehl.
  - `delete_my_account()` entfernt profiles/user_state/user_thumbs/zettel des Aufrufers.
- [ ] **Step 2:** `node --test tests/unit/schema.test.js` → FAIL.
- [ ] **Step 3:** `schema.sql` schreiben (idempotent: `create … if not exists`, `drop policy if exists`); `storage.sql` (Bucket `zettel` public read, Insert nur `(storage.foldername(name))[1] = auth.uid()::text`, Delete eigener Ordner oder Admin) – Storage wird nicht in pglite getestet. Unterstützt pglite `set role` nicht, RLS per `force row level security` + Policy-Prüfung mit `current_setting` testen und das im Commit vermerken.
- [ ] **Step 4:** PASS; `npm test` grün.
- [ ] **Step 5:** Commit `feat(server): SQL-Schema mit RLS, Triggern, Admin-RPCs`.

### Task 3: Store-Modus `cloud`

**Files:**
- Modify: `src/state/store.js`
- Test: `tests/unit/store-cloud.test.js`

**Interfaces:**
- Consumes `Server` (Task 1).
- Produces `createStore({ server, local, … })` mit `mode: 'cloud'` wenn `server` gesetzt; `store.load() -> state`; `store.syncStatus -> 'ok'|'offline'|'saving'`; `store.onStatus(fn)`; export `chooseInitial(local, remote) -> 'local'|'remote'|'ask'`.
  - `chooseInitial`: remote fehlt → `'local'`; local fehlt/leer (keine Uploads, xp 0, kein Fortschritt) → `'remote'`; beide mit Inhalt → `'ask'`.

- [ ] **Step 1: Failing tests:**
  - `chooseInitial` für alle drei Fälle.
  - Start mit Server-Stand (updatedAt neuer) und älterem lokalem Cache → `load()` liefert Server-Stand, lokaler Cache wird damit überschrieben (Review Focus 3).
  - `save()` → nach Entprellen `putState` genau einmal mit letztem Stand; lokale Kopie auch geschrieben.
  - Server `offline` → `load()` liefert lokalen Cache in < 8 s, `syncStatus === 'offline'` (Review Focus 1, Fake mit `latencyMs: 20000` + Fake-Timer oder kurzer Timeout-Parameter `cloudTimeoutMs`).
  - `saveThumb/loadThumb` gehen im Cloud-Modus über `putThumb/getThumb`, mit lokaler Kopie als Fallback.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementieren; bestehende Modi `db/local/memory` unverändert.
- [ ] **Step 4:** PASS; `npm test` grün.
- [ ] **Step 5:** Commit `feat(store): Cloud-Sync mit lokalem Cache`.

### Task 4: Anmeldung (Boot + Login-Schirm)

**Files:**
- Create: `src/ui/Login.js`, `src/ui/Privacy.js`
- Modify: `src/main.js`, `src/app.js`, `src/config.js` (`SERVER_URL = ''`, `SERVER_KEY = ''`), `src/styles.css`
- Test: `tests/e2e/login.test.mjs`

**Interfaces:**
- Consumes `getServer` (Task 1), `createStore` cloud + `chooseInitial` (Task 3).
- Produces App-Kontext `app.server` (`Server|null`), `app.account` (`{ email, isAdmin, newsletter } | null`), `app.openPrivacy()`.

- [ ] **Step 1: Failing e2e** (`?test=1&fakeServer=1`):
  - Website-Start ohne Konto zeigt Dialog "Anmelden"; E-Mail eingeben → "Code senden" → Feld "6-stelliger Code"; falscher Code `000000` → Meldung "Der Code stimmt nicht" und Knopf "Code neu senden", E-Mail bleibt (Review Focus 2).
  - Haken "News und Infos zu Paukbar per Mail" ist nicht angehakt; Anmeldung mit `123456` klappt ohne Haken.
  - Vorher lokal Onboarding gemacht + XP gesammelt, Server leer → nach Login gleicher Stand, Fake-`getState` enthält ihn.
  - Lokal Stand UND Server Stand → Frage "Welchen Stand behalten?" mit "Diesen Handy-Stand" / "Stand vom Konto".
  - Fake offline beim Start mit vorhandener Sitzung → App öffnet mit Cache, Hinweis "Offline – wird später gespeichert".
  - Link "Datenschutz" öffnet Dialog "Datenschutz" (Inhalt: was gespeichert wird, Server Frankfurt, wozu, Löschen, Kontakt `CONTACT_EMAIL`).
  - Ohne `fakeServer` (bisherige Tests) erscheint kein Login.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementieren: `main.js` wählt Server, zeigt Login vor Onboarding, danach Store `cloud`.
- [ ] **Step 4:** `npm run e2e` grün (alle alten Tests unverändert grün).
- [ ] **Step 5:** Commit `feat: Anmeldung mit E-Mail-Code, Datenschutz-Hinweis`.

### Task 5: Supabase-Umsetzung + Konto im Profil

**Files:**
- Create: `src/server/supabase.js`
- Modify: `src/server/index.js`, `src/ui/ProfileTab.js`, `package.json` (`@supabase/supabase-js@2.119.0` exakt)
- Test: `tests/unit/server-supabase.test.js`, `tests/e2e/account.test.mjs`

**Interfaces:**
- Consumes RPC-/Tabellennamen aus Task 2; `Server` aus Task 1.
- Produces `createSupabaseServer({ url, key, client? }) -> Server` (Auth: `signInWithOtp({ email, options: { shouldCreateUser: true } })`, `verifyOtp({ email, token, type: 'email' })`; Storage-Pfad `<uid>/<uuid>.jpg`; `imageUrl` via `getPublicUrl`).

- [ ] **Step 1: Failing tests:**
  - Unit mit gemocktem `client` (Objekt, das Aufrufe aufzeichnet): `verifyCode` ruft `verifyOtp` mit `type: 'email'`; Fehler 'Token has expired or is invalid' → `bad_code`; `uploadZettel` lädt nach `<uid>/…jpg` hoch und legt Zeile an; RPC-Fehler `42501` → `forbidden`; Netzwerkfehler → `offline`.
  - e2e (Fake): Profil-Karte "Konto" zeigt E-Mail, Schalter "News per Mail" (speichert via `setNewsletter`), "Abmelden" → zurück zum Login, "Konto löschen" mit Bestätigung → `deleteAccount` + lokaler Stand leer.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementieren; supabase-js nur im Website-Pfad importieren (dynamisches `import()` in `index.js`), damit `dist/index.html` (Claude) nicht wächst – Build prüft Größe.
- [ ] **Step 4:** PASS, `npm test && npm run e2e` grün.
- [ ] **Step 5:** Commit `feat(server): Supabase-Anbindung, Konto im Profil`.

### Task 6: Materialbörse

**Files:**
- Create: `src/ui/Boerse.js`
- Modify: `src/ui/ZettelTab.js`, `src/logic/image.js` (`downscaleImage` mit `maxBytes`), `src/styles.css`
- Test: `tests/e2e/boerse.test.mjs`, `tests/unit/image.test.js` (falls Logik außerhalb des Canvas testbar)

**Interfaces:**
- Consumes `app.server.listZettel/uploadZettel/reportZettel/deleteZettel`.
- Produces `downscaleImage(file, maxSide = 1024, quality = 0.7, maxBytes = Infinity) -> dataUrl` (senkt Qualität schrittweise bis `≤ maxBytes`).

- [ ] **Step 1: Failing e2e** (Fake):
  - Zettel-Tab hat Reiter "Meine" / "Börse"; Börse ohne Anmeldung zeigt sichtbare Zettel, Filter nach Fach.
  - Hochladen mit Haken "In der Börse teilen" verlangt Bestätigung "Selbst erstellt – keine Arbeitsblätter/Klausuren von Lehrkräften, keine Namen oder Gesichter"; ohne Haken kein Upload.
  - Erster Upload zeigt "Wartet auf Freigabe" und ist für andere (`fake._as`) unsichtbar.
  - 4000×3000-PNG (im Test per Canvas erzeugt) → hochgeladenes Bild ≤ 300 KB, längste Seite 1600 (Review Focus 5); `.txt`-Datei → Meldung "Das ist kein Bild".
  - "Melden" → Bestätigung → Knopf zeigt "Gemeldet"; nach 3 Meldern verschwindet der Zettel.
  - Gesperrt → Upload zeigt "Dein Konto ist gesperrt" (Review Focus 4).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** PASS; alle Tests grün.
- [ ] **Step 5:** Commit `feat: Materialbörse mit Melden und Freigabe`.

### Task 7: Admin-Bereich

**Files:**
- Create: `src/ui/Admin.js`
- Modify: `src/ui/ProfileTab.js`
- Test: `tests/e2e/admin.test.mjs`

**Interfaces:**
- Consumes `adminStats/adminPending/adminSetStatus/adminDelete/adminBan/adminNewsletterList`, `app.account.isAdmin`.

- [ ] **Step 1: Failing e2e** (Fake):
  - Nicht-Admin sieht keinen Eintrag "Admin".
  - Admin sieht Zahlen (Nutzer, aktiv 7 Tage, XP gesamt, Quizze gesamt, Top-Fächer) und keine E-Mails/Einzelstände in der Statistik.
  - Warteliste: "Freigeben" → Zettel in der Börse sichtbar; "Löschen" mit Bestätigung → weg.
  - Versteckte Zettel: "Wieder zeigen".
  - "Sperren" an einem Zettel sperrt dessen Besitzer.
  - "Newsletter-Liste kopieren" kopiert nur Eingewilligte (Clipboard im Test per `page.evaluate` lesen) und zeigt Anzahl.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** PASS; alle Tests grün.
- [ ] **Step 5:** Commit `feat: Admin-Bereich`.

### Task 8: Einrichtungs-Anleitung + Auslieferung

**Files:**
- Create: `docs/server-setup.md`
- Modify: `src/config.js` (echte URL + publishable Key, sobald vom Betreiber geliefert), `build.mjs` (falls nötig)

- [ ] **Step 1:** `docs/server-setup.md` (Deutsch, Schritt für Schritt): Projekt Frankfurt; `schema.sql` + `storage.sql` im SQL-Editor ausführen; Gmail 2-Faktor + App-Passwort, Supabase SMTP (`smtp.gmail.com`, 465, Absender `paukbar.feedback@gmail.com`); Vorlage "Magic Link" auf `{{ .Token }}` umstellen; Site-URL `https://paukbarapp.github.io`; eigenes Konto zum Admin (`update profiles set is_admin = true where id = (select id from auth.users where email = '…')`); Hinweis Projekt-Pause nach 7 Tagen.
- [ ] **Step 2:** Config eintragen, `npm test && npm run e2e` grün, Build, `website/` aktualisieren.
- [ ] **Step 3:** Live-Probe durch Betreiber (Anmeldung, Upload, Freigabe) – Ergebnis notieren.
- [ ] **Step 4:** Commit + Push `feat: Server live`.
