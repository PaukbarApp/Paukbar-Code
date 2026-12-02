# Paukbar-Server einrichten (Supabase) – Schritt für Schritt

Dauer: ca. 20 Minuten. Alles im Browser. Reihenfolge einhalten.

## 0. Sicherheit zuerst
- **Secret Key** (`sb_secret_…`) niemals teilen. Wurde er irgendwo gezeigt: *Project Settings → API Keys → Secret keys →
  … → Delete/Roll*. Paukbar braucht ihn nicht.
- In der App stehen nur die **Project URL** und der **Publishable Key** – die sind öffentlich gedacht.

## 1. Datenbank anlegen (SQL)
1. Supabase-Dashboard → dein Projekt → links **SQL Editor** → **New query**.
2. Inhalt von `supabase/schema.sql` komplett einfügen → **Run**. Es muss „Success" kommen.
3. Neue Query, Inhalt von `supabase/storage.sql` einfügen → **Run**.
   (Beide Dateien darf man später nochmal ausführen, z. B. nach einem Update.)

## 2. Gmail zum Mail-Versand vorbereiten
Der Gratis-Server darf selbst nur ca. 2 Mails pro Stunde senden. Darum gehen die Codes über deine Gmail.
1. Mit `paukbar.feedback@gmail.com` bei Google anmelden → **Google-Konto verwalten → Sicherheit**.
2. **Bestätigung in zwei Schritten** einschalten (Pflicht für App-Passwörter).
3. Oben suchen: **App-Passwörter** → Name „Paukbar Supabase" → **Erstellen**.
4. Das 16-stellige Passwort kopieren. **Nirgends schicken**, nur gleich bei Supabase eintragen.

## 3. Supabase: Mails über Gmail senden
**Authentication → Emails → SMTP Settings** (in manchen Versionen: *Project Settings → Authentication → SMTP*):
- Enable Custom SMTP: **an**
- Sender email: `paukbar.feedback@gmail.com` · Sender name: `Paukbar`
- Host: `smtp.gmail.com` · Port: `465`
- Username: `paukbar.feedback@gmail.com` · Password: das App-Passwort aus Schritt 2
- **Save**

Danach **Authentication → Rate Limits**: „emails sent per hour" auf z. B. **100** stellen.

## 4. Code statt Link in der Mail
**Authentication → Emails → Templates**. In **beiden** Vorlagen „**Magic Link**" und „**Confirm signup**"
den Text ersetzen durch z. B.:

```
<h2>Dein Paukbar-Code</h2>
<p>Gib diesen Code in der App ein:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
<p>Der Code gilt eine Stunde. Wenn du dich nicht anmelden wolltest, ignorier diese Mail.</p>
```
Betreff z. B. „Dein Paukbar-Code". Speichern.

Unter **Authentication → Sign In / Providers → Email** prüfen: Email **an**, **Email OTP Length = 6**.

## 5. Adresse der Website eintragen
**Authentication → URL Configuration** → Site URL: `https://paukbarapp.github.io` → Save.

## 6. Website hochladen und testen
1. Die neuen Dateien (`index.html` usw.) wie immer bei `PaukbarApp.github.io` hochladen.
2. Website öffnen → Anmelden mit deiner Mail → Code aus der Mail eintippen.
   Kommt keine Mail: Spam-Ordner prüfen; im Dashboard unter **Authentication → Users** sehen, ob du angelegt wurdest;
   SMTP-Daten aus Schritt 3 prüfen.

### Kurz-Test nach dem Einrichten
- Anmelden auf Handy **und** Laptop mit derselben Mail → auf einem Gerät etwas lernen → auf dem anderen neu laden: gleicher Stand.
- In der Börse einen Zettel teilen → als Admin freigeben → wieder löschen → der Bild-Link darf danach nicht mehr gehen.
- Mit einem Test-Konto, das einen Zettel geteilt hat, „Konto löschen" ausprobieren.
- Klappt etwas nicht: Screenshot von der Meldung an Claude schicken.

## 7. Dich selbst zum Admin machen
Nachdem du dich einmal angemeldet hast: **SQL Editor** → neue Query (eigene Mail einsetzen):

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'DEINE-MAIL@beispiel.de');
```
Danach in der App einmal abmelden und neu anmelden → im Profil erscheint **Admin**.

## Gut zu wissen
- **Projekt schläft** nach 7 Tagen ohne Nutzung (z. B. Ferien). Dann im Dashboard auf **Restore/Resume** klicken.
  Die App funktioniert in der Zeit mit dem Stand auf dem Handy weiter und speichert später nach.
- **Newsletter:** Im Admin-Bereich „Newsletter-Liste kopieren" → in Gmail ins **BCC**-Feld einfügen (nie ins „An"-Feld).
  In jede Mail: „Abmelden: In der App unter Profil → News per Mail den Haken entfernen."
- **Kostenlos-Grenzen:** 500 MB Datenbank, 1 GB Bilder (ca. 3000 Zettel), 50.000 Nutzer im Monat.
- **Rechtliches:** Der Datenschutz-Hinweis ist in der App. Ob du wegen der Bitte um Unterstützung ein Impressum
  brauchst, lass im Zweifel kurz prüfen (z. B. Lehrkraft fragen) – das hier ist keine Rechtsberatung.

## 8. Klasse, Duelle, Stundenplan einrichten
1. **SQL Editor** → **+ New** → kompletten Inhalt von `supabase/schema.sql` → **Run**. Dann **+ New** → `supabase/klasse.sql` → **Run**. Beide „Success". (Schon mal ausgeführt? Einfach nochmal – schadet doppelt nicht; neu sind Börsen-Klasse, Duelle, Avatare, Stundenplan.)
2. Erst danach die neue `index.html` hochladen.
3. In der App unten auf **Klasse** → **Klasse gründen** (z. B. „FOW12") → **Einladung kopieren** → in die WhatsApp-Gruppe.
4. Mitschüler: App öffnen → **Klasse** → Code eingeben → **Beitreten**.
5. Duelle: **Klasse** → **Neues Duell** (oder bei „Online jetzt" auf **Duell**) → Thema/Fach/nächste Arbeit, Länge, Schwierigkeit → **Duell erstellen** → jemanden **einladen** oder **Link teilen** → **Duell starten**. Live-Verbindung (Supabase Realtime) ist bei Supabase schon an, dafür musst du nichts einstellen.

## 9. Kurzes Update vom 02.12. (Börse: Klasse + mehrere Seiten)
Hast du `schema.sql` vor dem 02.12. ausgeführt? Dann reicht die kurze Datei `supabase/update-2026-12-02.sql` (57 Zeilen): **SQL Editor** → **+ New** → einfügen → **Run** → „Success". Danach `index.html` hochladen.

## 10. Börse-Update (Phase 1): Mitschriften, PDFs, Klassen, Stern, Papierkorb
Reihenfolge wichtig: **erst SQL, dann Function, dann Website.** Alte Börsen-Einträge bleiben, und alle sehen sie wie vorher.

1. **SQL:** Supabase → **SQL Editor** → **+ New** → ganze `supabase/schema.sql` einfügen → **Run** → „Success“. Danach genauso `supabase/storage.sql` → **Run**.
   - Das legt auch den privaten Speicher „materials“ an. Neue Dateien sehen nur angemeldete Nutzer.
2. **Function anlegen** (einmalig):
   - Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
   - Name genau: `materials`.
   - Inhalt der Datei `index.ts` (kommt von Claude, aus `dist/functions/materials/index.ts`) komplett einfügen → **Deploy**.
   - In der Function unter **Details** den Schalter **„Verify JWT“** (heißt evtl. „Enforce JWT verification“ / „Verify JWT with legacy secret“) **ausschalten** → speichern. Die Function prüft die Anmeldung selbst.
   - Sonst nichts eintragen: Adresse und Server-Schlüssel gibt Supabase der Function selbst. **Nie** einen Schlüssel in den Chat kopieren.
3. **Website:** bei GitHub `PaukbarApp/PaukbarApp.github.io` → **Add file** → **Upload files** → `index.html` **und den Ordner `pdf`** (2 Dateien: `pdf.min.js`, `pdf.worker.min.js`) hineinziehen → **Commit changes**.
4. **Test:** Zettel → Börse → **Material teilen** → kleine PDF wählen → Haken setzen → **Teilen**. Dann Profil → Admin → **Freigeben**.
   - „Keine Verbindung“ beim Teilen? Dann fehlt die Function oder der JWT-Schalter ist noch an.

**Ab und zu:** Profil → Admin → **„Aufräumen jetzt“** löscht Dateien von gelöschten Einträgen und abgebrochenen Uploads. Den Papierkorb leerst nur du („Papierkorb leeren“), er leert sich nie von selbst.
