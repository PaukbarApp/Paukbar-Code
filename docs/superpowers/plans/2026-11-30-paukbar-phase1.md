# Paukbar Phase 1 (App + alle Fächer des Auftraggebers) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mobile-first web app "Paukbar" published as a Claude Artifact that the user can share with friends, with all five tabs (Lernen, Planer, Zettel, KI, Profil), onboarding, simulated premium/marketplace, real KI help, a Klausur-Training, and content for all subjects the user sent (FOS Wirtschaft Klasse 12, Niedersachsen). **Version 1 (Tasks 1–17):** app + 7 Mathe stations, published. **Version 2 (Tasks 18–23):** Deutsch, Politik, BVW, Informationsverarbeitung, Religion, republished to the same link. Englisch and other tracks show "Kommt bald".

**Architecture:** Plain ES modules under `src/`, Preact + htm for UI, bundled by esbuild and inlined (JS + CSS) into one `dist/index.html` that is published as the artifact. Pure logic (dates, streak, XP, planner queries, polynomials, Klausur generator, store, markdown) lives in `src/logic`, `src/state`, `src/ai` and is unit-tested with `node --test`; UI flows are smoke-tested with Playwright against a local HTTP server. Per-user data goes to the `db` capability (`data/users/<id>/…`) with localStorage fallback.

**Tech Stack:** Node 22, esbuild, preact, htm, node:test, preinstalled Playwright (`require('playwright')`, chromium, no install).

**Spec:** `/home/user/paukbar/docs/2026-11-30-paukbar-design.md` (German). Executors read both. Source material (teacher worksheets as text, read-only, reference only — never copy wording): Mathe `…/scratchpad/material/text_mathe/*.txt`; Deutsch + Politik `…/scratchpad/material/text/*.txt`; BVW, Informationsverarbeitung, Religion `…/scratchpad/material/text_other/*.txt`, where `…` = `/tmp/claude-0/-home-user/85c10ac0-f13e-5a2f-8e28-ef2380e0dca1`. Never open files named after classmates.

## Release Schedule (overrides task order; driven by the user's exams)

| Publish by | Release | Tasks | Exam |
|---|---|---|---|
| Tue 2026-12-01 evening | **R1**: core app (onboarding, Lernen path, quiz, Lernzettel, KI tab, minimal Profil) + **BVW/LG 4** content (`bv-schaubild`, `bv-kreislauf`, `bv-bip`, `bv-preis`) | 1, 2, 4, 5, 8, 9, 10, 11 (paywall may stay simulated-simple), 15, LG4 part of 20, 17 (publish) | LG 4 Wed 12-02 |
| Wed 12-02 evening | **R2**: **Biologie** (topics from the user's Bio material, still to be sent) | new Task 24 (same pattern as 18–22) | Bio Thu 12-03 |
| Sat 12-05 | **R3**: **Mathe** + Klausur-Training | 3, 6, 12 | Mathe Mon 12-07 |
| Tue 12-08 | **R4**: **LG 2** (material still to be sent) + **LG 5** (`info`) | 21, new Task 25 | LG 2 Thu 12-10, LG 5 Fri 12-11 |
| afterwards | **R5**: Planer, Zettel/Premium, full Profil + backup, Deutsch, Politik, Religion, `bv-projekt` | 7, 13, 14, 16, 18, 19, 22, 23 | — |

Every release: `npm test && npm run e2e` green, content reviewer pass for the new subject, republish same file path (same URL), and also publish the source (`src/**`, `tests/**`, `build.mjs`, `package.json`, `docs/**`) as supporting files under `source/…` so a later session can restore the project with `Artifact read` (`path`). `biologie` joins `TRACK_SUBJECTS.wirtschaft` for this user's class; LG 2 becomes a BVW topic group once its material arrives.

## Global Constraints

- App language German, "du"-form; tone loose and motivating, not childish (age 14–19).
- Brand: name **Paukbar**; primary strong purple, accent neon yellow; mascot = small lightning bolt with face, moods `neutral | happy | encourage`. Nothing resembling Knowunity or Duolingo (no owl, no green, no copied layout).
- Artifact rules: `<title>Paukbar</title>`; scripts only inline (everything bundled); stylesheets only Google Fonts; color tokens on `:root`, dark mode under `@media (prefers-color-scheme: dark)` guarded by `:root:not([data-theme="light"])` and again under `:root[data-theme="dark"]`; `body` has explicit background; 16px side gutter; no horizontal page scroll at 320–430px width; page ≤ 16 MB. Load the `artifact-design` skill before Task 9.
- Mobile: tap targets ≥ 44px; inputs font-size ≥ 16px; `viewport-fit=cover` + `env(safe-area-inset-*)`; respect `prefers-reduced-motion`.
- Math notation exactly as in class: Unicode superscripts (x², x³, x⁴), real minus "−", decimal comma ("0,25"), points as `T(0|1)`, `H(2|5)`, `W(2|4)`, Scheitelpunkt as `SP(−3|−4)`, units `ME`, `GE`, `GE/ME`, domain `D_ök = [0; 9]`. Rechenwege use the class scheme "Schritt 1: … / Schritt 2: …", "Ansatz: f'(x) = 0", pq-Formel with "p = … und q = …". No LaTeX anywhere (UI or KI output).
- Every purchase/premium screen shows: „Prototyp – es wird kein echtes Geld abgebucht“.
- Free vs premium: quizzes + planner + Klausur-Training free; Lernzettel section 1 free, rest premium; KI 5 questions/day free (`KI_FREE_PER_DAY = 5`), unlimited premium; selling requires premium; premium price „4,99 € pro Monat“; marketplace prices 0,99–2,99 €, seller share 70 %.
- Quiz: 6 questions per topic; passed when `correct >= 4` (of 6); XP: `XP_PER_CORRECT = 10`, `PERFECT_BONUS = 20`; no lives/hearts.
- Planner starts empty (no sample entries). User data is never pre-filled.
- Do not copy teacher material verbatim; write own wording and own numbers for Lernzettel and quiz questions.
- No personal data of the user (name, school) is hard-coded anywhere; the app is shared with friends, each of whom onboards separately.
- Capabilities at publish: `{ sample: { images: true }, db: {}, user: {}, downloads: true }`.
- Song lyrics and literary texts under copyright are never quoted beyond a short line; public-domain poems (Goethe, Eichendorff) may be quoted.

## Review Focus

1. **A viewer without db write access (a friend opening the link, or db not granted)** → app works fully on localStorage; nothing throws. Test: Task 4 `store falls back to local when db write rejects`.
2. **Date boundaries**: week strip and month grid across 31.12.2026 → 2027; streak when today has no activity yet; exam date in the past. Tests: Task 2 `weekOf crosses year boundary`, `streak counts yesterday when today inactive`, `daysUntil negative for past`.
3. **Huge phone photos** (12 MP) in Sell flow and KI → downscaled to max 1024px JPEG before storing/sending; stored thumbs ≤ 200 KB; PDFs only stored as name + placeholder. Test: Task 14 e2e uploads a 4000×3000 PNG and asserts stored thumb length < 270 000 chars.
4. **KI failures** (`not_granted`, `rate_limited`, `cancelled`, unknown code) → friendly message, input re-enabled, daily quota **not** consumed on failure. Test: Task 8 `failed ask does not consume quota`.
5. **KI/HTML injection**: KI answers or user-entered planner/upload titles containing `<img onerror>` render as text. Test: Task 8 `renderMarkdown escapes html`, Task 13 e2e entry titled `<b>x</b>` shows literally.

---

## File Structure

```
/home/user/paukbar/
  package.json, build.mjs, .gitignore
  src/index.html                 template (title, fonts link, /*CSS*/, //JS placeholders)
  src/styles.css                 tokens, base, components
  src/main.js                    bootstrap: capabilities → store.load → render <App>
  src/app.js                     App root: tab state, sheets/overlays, action dispatch
  src/logic/dates.js             date keys & calendar helpers
  src/logic/streak.js            streak
  src/logic/progress.js          XP, pass, station status
  src/logic/planner.js           planner queries
  src/logic/polynomial.js        polynomial math + German formatting
  src/logic/klausur.js           Klausur task generator + answer check
  src/logic/markdown.js          safe mini-markdown
  src/logic/image.js             browser image downscale (not unit-tested)
  src/state/schema.js            defaultState, migrate
  src/state/actions.js           pure state transitions
  src/state/store.js             db/local/memory persistence
  src/ai/capabilities.js         getCap(name)
  src/ai/tutor.js                prompt building, ask wrapper, quota
  src/content/catalog.js         subjects, tracks, planner subjects, validateSubject
  src/content/mathe.js           7 Mathe topics
  src/content/market.js          sample student sheets
  src/ui/*.js                    one file per screen/component (named in tasks)
  tests/unit/*.test.js
  tests/e2e/helpers.mjs, tests/e2e/*.test.mjs
```

---

### Task 1: Project skeleton and single-file build

**Files:** Create `package.json`, `.gitignore`, `build.mjs`, `src/index.html`, `src/styles.css`, `src/main.js`, `tests/unit/build.test.js`

**Interfaces:** Produces `npm run build` → `dist/index.html` (single file); `npm test` (unit); `npm run e2e`.

- [ ] **Step 1:** `cd /home/user/paukbar && git init`; `npm init -y`; set `"type": "module"`; `npm i preact htm` and `npm i -D esbuild`. Scripts: `"build": "node build.mjs"`, `"test": "node --test tests/unit/"`, `"e2e": "npm run build && node --test tests/e2e/"`. `.gitignore`: `node_modules`, `dist`.
- [ ] **Step 2: failing test** `tests/unit/build.test.js` → `build produces one self-contained html`: runs `node build.mjs`, reads `dist/index.html`, asserts it contains `<title>Paukbar</title>`, contains no `<script src=`, no `<link rel="stylesheet"` except `fonts.googleapis.com`, and size < 16 MB.
- [ ] **Step 3:** Run `npm test` → FAIL (no build.mjs).
- [ ] **Step 4:** Implement `build.mjs`: esbuild bundle `src/main.js` (`bundle: true, format: 'iife', minify: true, target: 'es2020'`, write: false), read `src/styles.css`, replace `/*CSS*/` and `//JS` in `src/index.html` (JS inside `<script>`; escape `</script` in bundle as `<\/script`), write `dist/index.html`. `src/main.js` renders `Paukbar` into `#app` for now.
- [ ] **Step 5:** `npm test` → PASS. Commit `chore: project skeleton and single-file build`.

### Task 2: Dates, streak, progress

**Files:** Create `src/logic/dates.js`, `src/logic/streak.js`, `src/logic/progress.js`, `tests/unit/dates.test.js`, `tests/unit/progress.test.js`

**Interfaces (Produces):**
- `todayKey(d?: Date): string` local `YYYY-MM-DD`; `addDays(key, n): string`; `daysUntil(fromKey, toKey): number`; `weekOf(key): string[7]` Mon→Sun; `monthGrid(key): string[][]` weeks Mon→Sun covering the month (leading/trailing days included); `formatDE(key, style?: 'short'|'long'): string` → short `"Mo, 7. Dez."`, long `"Montag, 7. Dezember 2026"`.
- `currentStreak(activeDays: string[], today: string): number`
- `XP_PER_CORRECT = 10`, `PERFECT_BONUS = 20`, `PASS_MIN = 4`; `quizXp(correct, total): number`; `isPassed(correct, total): boolean` (`correct >= Math.ceil(total * 2 / 3)`; 4 of 6); `stationStatuses(topicIds: string[], progress): ('done'|'current'|'locked')[]` — done = passed; first not-done = current; rest locked.

- [ ] **Step 1: failing tests**: `weekOf('2026-12-31')` → `['2026-12-28', …, '2027-01-03']`; `monthGrid('2027-02-10')[0][0] === '2027-02-01'` (Feb 2027 starts Monday); `daysUntil('2026-12-01','2026-11-30') === -1`; `formatDE('2026-12-07')` → `'Mo, 7. Dez.'`; `currentStreak(['2026-11-28','2026-11-29'], '2026-11-30') === 2` (today inactive, still counts); `currentStreak(['2026-11-27','2026-11-29','2026-11-30'], '2026-11-30') === 2`; `currentStreak([], x) === 0`; `quizXp(6,6) === 80`; `quizXp(3,6) === 30`; `isPassed(4,6) === true`, `isPassed(3,6) === false`; `stationStatuses(['a','b','c'], {a:{passed:true}})` → `['done','current','locked']`; all passed → all `'done'`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement (local-time math via `new Date(y, m-1, d)`; never parse keys as UTC). **Step 4:** PASS. **Step 5:** commit `feat: date, streak and progress logic`.

### Task 3: Polynomials and Klausur-Training generator

**Files:** Create `src/logic/polynomial.js`, `src/logic/klausur.js`, `tests/unit/polynomial.test.js`, `tests/unit/klausur.test.js`

**Interfaces (Produces):** coefficients are lowest-degree first, `[c0, c1, c2, …]`.
- `evalPoly(c, x)`, `derive(c)`, `mulPoly(a, b)`, `fromRoots(roots: number[], a = 1)`, `divideLinear(c, r): { q: number[], rest: number }` (synthetic division by `(x − r)`), `fmtNum(n): string` (round to 2 decimals, comma, real minus, no trailing zeros), `fmtPoly(c, name = 'f', prime = 0): string`, `fmtPoint(label, x, y): string` → `'H(2|5)'`.
- `mulberry32(seed): () => number`
- `generateTask(type: 'extrem4'|'polydiv3'|'wende3', seed: number): KlausurTask` where `KlausurTask = { type, seed, coeffs, title, prompt, steps: {title, lines: string[]}[], answer: { roots?: number[], points?: {kind:'H'|'T'|'W', x:number, y:number}[] } }`
- `checkAnswer(task, input: { roots?: number[], points?: {x:number,y:number}[] }): { correct: boolean, feedback: string[] }` (order-insensitive, tolerance 0.01).
- `KLAUSUR_TYPES = [{ id:'extrem4', label:'Extrempunkte (4. Grad)', nr:1 }, { id:'polydiv3', label:'Polynomdivision (3. Grad)', nr:2 }, { id:'wende3', label:'Wendepunkt (3. Grad)', nr:3 }]`

Generation rules (all numbers "glatt"):
- `polydiv3`: distinct integer roots in [−4, 4], at least one in {−2,−1,1,2} (findable by Raten), leading factor `a ∈ {1, 2, −1}`; steps: „Schritt 1: Erste Nullstelle durch Ausprobieren (Teiler des Absolutglieds)“, „Schritt 2: Polynomdivision“ (show quotient), „Schritt 3: pq-Formel“ (show p and q; divide by a first if a ≠ 1), result line `x₁ = …; x₂ = …; x₃ = …`.
- `extrem4`: `f'(x) = k·x·(x − r)(x − s)` with integers `0 < |r|, |s| ≤ 6`, `r ≠ s`, `k ∈ {1, −1}`, chosen so that `f` = antiderivative + integer constant has coefficients with at most 2 decimals; steps follow the class scheme (Schritt 1 Ableitungen bilden, Schritt 2 f'(x)=0 mit Ausklammern + pq-Formel, Schritt 3 f''(xᵢ) Vorzeichen → Hoch-/Tiefpunkt, Schritt 4 y-Koordinaten); answer = 3 points with kind.
- `wende3`: `f(x) = a x³ + b x² + c x + d` with `a ∈ {1, −1, 0.5, 2}`, `b` such that `x_W = −b/(3a)` is an integer in [−3, 3], `c, d` integers in [−9, 9]; steps: Ableitungen, `f''(x) = 0`, `f'''(x_W) ≠ 0`, y-Koordinate; answer = 1 point kind `W`.

- [ ] **Step 1: failing tests**: `fmtPoly([1,0,4,-2,0.25])` → `'f(x) = 0,25x⁴ − 2x³ + 4x² + 1'`; `fmtPoly([-6,11,-6,1],'g')` → `'g(x) = x³ − 6x² + 11x − 6'`; `fmtPoly([0,8,-6,1],'f',1)` → `"f'(x) = x³ − 6x² + 8x"`; `divideLinear([-6,11,-6,1], 1)` → `{q:[6,-5,1], rest:0}`; `fmtNum(-12.5)` → `'−12,5'`; `fmtPoint('T', -2, -12.5)` → `'T(−2|−12,5)'`; for seeds 1..300 and each type: generated `answer` satisfies its definition (`evalPoly(coeffs, root) ≈ 0`; `evalPoly(derive(coeffs), x) ≈ 0` and second-derivative sign matches kind for extrema; `evalPoly(derive(derive(coeffs)), x_W) ≈ 0` and third derivative ≠ 0), all coeffs have ≤ 2 decimals, and `steps.length >= 3`; same seed → identical task; `checkAnswer(task, task.answer).correct === true`; a wrong root → `correct === false` and non-empty feedback.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5:** commit `feat: polynomial helpers and Klausur task generator`.

### Task 4: State schema, actions, store

**Files:** Create `src/state/schema.js`, `src/state/actions.js`, `src/state/store.js`, `tests/unit/actions.test.js`, `tests/unit/store.test.js`

**Interfaces (Produces):**
- `defaultState(): State`, `migrate(raw: unknown): State` (unknown/older → merged onto default; never throws). 
  `State = { v: 1, profile: { onboarded: false, name: '', school: '', schoolType: '', grade: null, degree: null /*'fachabi'|'abi'*/, track: null /*'wirtschaft'|'technik'|'soziales'|'allgemein'*/, bundesland: '', examDate: '', subjects: [] }, progress: { [topicId]: { best, passed, attempts } }, xp: 0, activeDays: [], premium: false, purchased: [], saved: [], uploads: [ { id, title, subjectId, topic, price, kind: 'image'|'pdf', fileName, status: 'review'|'live', createdAt } ], planner: { entries: [ { id, kind: 'homework'|'exam'|'event', subjectId, title, date, time: '', note: '', done: false, topicIds: [] } ], customSubjects: [ { id, name, color } ] }, ki: { day: '', count: 0 } }`
- actions (all pure, return new state): `completeOnboarding(s, profile)`, `updateProfile(s, patch)`, `recordQuiz(s, topicId, correct, total, today) → { state, xp, passed, newlyPassed }`, `addEntry(s, entry) ` (assigns id), `updateEntry(s, id, patch)`, `deleteEntry(s, id)`, `toggleDone(s, id)`, `addCustomSubject(s, name, color)`, `buySheet(s, id)`, `toggleSaved(s, id)`, `setPremium(s, bool)`, `addUpload(s, meta)` (status `'review'`), `markUploadLive(s, id)`, `consumeKi(s, today)`, `resetProgress(s)` (clears progress, xp, activeDays; keeps profile, planner, purchases).
- `createStore({ db, userId, local }): Store` where `local` is a Storage-like object or null; `Store = { mode: 'db'|'local'|'memory', load(): Promise<State>, save(state): void /* debounced 500 ms */, flush(): Promise<void>, saveThumb(id, dataUrl): Promise<void>, loadThumb(id): Promise<string|null> }`. db paths: state doc `data/users/${userId}/state` with body `{ state, updatedAt }`; thumbs `data/users/${userId}/thumb_${id}` with `{ dataUrl }`. localStorage keys `paukbar:v1` and `paukbar:thumb:${id}`. Always mirror state into local (try/catch). On any db write rejection → `mode = 'local'`, keep going. db load timeout 10 s → local.

- [ ] **Step 1: failing tests** (actions): `recordQuiz` with 6/6 adds 80 XP, marks passed, adds today to `activeDays` once (twice same day → once), keeps best score max; `recordQuiz` 3/6 not passed, `newlyPassed false`; second pass → `newlyPassed false`; `toggleDone` flips; `deleteEntry` removes; `resetProgress` keeps `planner.entries`; `migrate(null)` equals `defaultState()`; `migrate({ xp: 5, foo: 1 }).xp === 5` and has `planner`.
- [ ] **Step 2: failing tests** (store, with a fake db whose `doc(path)` returns `{ get, set }` and a Map-backed fake Storage): load from db when doc exists; load from local when db is null (`mode 'local'`); `store falls back to local when db write rejects` (`set` rejects `{code:'invalid_argument'}` → after `flush()` `mode === 'local'` and local holds state); both null → `mode 'memory'`, load returns default; local throwing on `setItem` does not throw from `save`.
- [ ] **Step 3:** FAIL → implement → PASS. **Step 4:** commit `feat: state schema, actions and persistence`.

### Task 5: Subject catalog and content validation

**Files:** Create `src/content/catalog.js`, `tests/unit/catalog.test.js`

**Interfaces (Produces):**
- Topic schema: `{ id, title, short, klausurNr?: 1|2|3, sheet: { overview: { text, merksatz }, mustKnow: string[], example: { task, steps: string[], result }, traps: string[], checklist: string[] }, quiz: Question[] }`; `Question = { type:'mc', q, options: string[4], answer: number, explain } | { type:'tf', q, answer: boolean, explain } | { type:'order', q, items: string[] /* correct order, 3–6 */, explain }`. Text fields may use `**bold**` only.
- `SUBJECTS: Subject[]` with `Subject = { id, name, color, emoji, topics: Topic[], comingSoon: string[] }` for: `mathe` (topics from `mathe.js`; comingSoon `['Integralrechnung','Exponentialfunktionen & Wachstum','Stochastik','Vektoren & Geraden (Abi)']`), `deutsch`, `politik`, `bvw` (name „Betriebs- und Volkswirtschaft“), `info` („Informationsverarbeitung“), `religion` — each importing its topics from `src/content/<id>.js` (exporting `[]` until its Version 2 task, then `comingSoon` lists the spec titles) — and `englisch`, `physik`, `technik`, `paedagogik` („Pädagogik & Psychologie“), `gesundheit` („Gesundheit & Soziales“), `biologie` — all non-Mathe with `topics: []` and `comingSoon` = the topic titles from spec §9.2.
- `TRACK_SUBJECTS = { wirtschaft: ['mathe','deutsch','englisch','bvw','politik','info','religion'], technik: ['mathe','deutsch','englisch','physik','technik'], soziales: ['mathe','deutsch','englisch','paedagogik','gesundheit'], allgemein: ['mathe','deutsch','englisch','biologie','physik'] }`; `TRACKS_FOR_DEGREE = { fachabi: ['wirtschaft','technik','soziales'], abi: ['wirtschaft','technik','soziales','allgemein'] }`.
- `SCHOOL_SUBJECTS` (planner): the learning subjects plus `Werte und Normen, Sport, Geschichte, Chemie, Erdkunde, Kunst, Musik, Spanisch, Französisch, Rechnungswesen`, each `{ id, name, color }`.
- `getSubject(id)`, `getTopic(topicId) → { subject, topic, index }`, `plannerSubjects(state) → {id,name,color}[]` (profile subjects first, then other school subjects, then custom), `validateSubject(subject): string[]` (list of problems; empty = ok).
- `validateSubject` rules: unique topic ids; each topic has all sheet parts non-empty; exactly 6 questions; mc has 4 distinct options and `answer` in range; order has 3–6 items; every question has `explain`; no `$`, `\frac`, `^` in any text; no `<` characters.

- [ ] **Step 1: failing tests**: every `SUBJECTS` entry passes `validateSubject`; a broken fixture (mc with 3 options, `$x$` in text) returns ≥ 2 problems; `TRACK_SUBJECTS` ids all exist; `plannerSubjects` of a wirtschaft profile starts with `mathe` and contains `religion`, `sport` and custom subjects.
- [ ] **Step 2:** FAIL → implement with `mathe.js` temporarily exporting `[]` → PASS. **Step 3:** commit `feat: subject catalog and content validation`.

### Task 6: Mathe content (7 stations)

**Files:** Create/replace `src/content/mathe.js`, create `tests/unit/mathe.test.js`, scratch `tools/check-math.mjs` (not shipped)

**Interfaces:** Consumes the Topic schema (Task 5). Produces `export const MATHE_TOPICS: Topic[]` with ids, in this order:
1. `ma-quad` Quadratische Funktionen (pq-Formel, Scheitelpunkt aus Nullstellen, Polynomform → Scheitelpunktform `f(x) = a(x − x_S)² + y_S`, Schnittpunkte Parabel/Gerade)
2. `ma-ganzrational` Ganzrationale Funktionen: Globalverhalten, Symmetrie (alle Exponenten gerade → achsensymmetrisch zur y-Achse; alle ungerade → punktsymmetrisch zum Ursprung; gemischt → keine), Schnittpunkt mit der y-Achse `S_y(0|…)`
3. `ma-polydiv` Polynomdivision & Nullstellen (`klausurNr: 2`)
4. `ma-ableitung` Ableitungen, Steigung & Tangente (Potenzregel, Faktorregel, Summenregel; Steigung `f'(x₀)`; Tangente `t(x) = m·x + n` durch einen Punkt)
5. `ma-extrem` Extrempunkte (`klausurNr: 1`; notwendige Bedingung, Ausklammern von x bei 4. Grad, hinreichende Bedingung mit f'')
6. `ma-wende` Wendepunkte (`klausurNr: 3`; f''(x)=0, f'''(x_W) ≠ 0; Wendepunkt der Kostenfunktion = Übergang degressiv → progressiv, geringster Kostenanstieg)
7. `ma-oekonomie` Kosten, Erlös, Gewinn (E(x) = p·x bzw. E(x) = p(x)·x; G(x) = E(x) − K(x) mit Klammern; Gewinnschwelle/Gewinngrenze = Nullstellen von G; Gewinnmaximum = Hochpunkt von G; D_ök; Polypolist vs. Monopolist, Höchstpreis, Sättigungsmenge)

Per topic: Lernzettel with own example (different numbers than the teacher files), Rechenweg in the class scheme, 3–5 traps (e.g. Vorzeichen beim Subtrahieren in der Polynomdivision, Klammern bei G(x) = E(x) − K(x), negative Lösungen außerhalb D_ök), 3–5 checklist items; 6 questions mixing mc/tf/order (Polynomdivision and Extrempunkte each contain one `order` question with the Schritt-sequence).

- [ ] **Step 1: failing test** `tests/unit/mathe.test.js`: `MATHE_TOPICS.length === 7`, ids in the order above, `validateSubject` of mathe passes, topics 3/5/6 have `klausurNr` 2/1/3.
- [ ] **Step 2:** FAIL. **Step 3:** write content; before writing each worked example or numeric answer, compute it in `tools/check-math.mjs` with the Task 3 helpers and paste the printed result (keep the script; it documents every number). **Step 4:** PASS + `node tools/check-math.mjs` prints all checks ✓. **Step 5:** commit `content: Mathe stations for FOS Wirtschaft`.

### Task 7: Marketplace sample data

**Files:** Create `src/content/market.js`, `tests/unit/market.test.js`

**Interfaces (Produces):** `MARKET_SHEETS: { id, title, subjectId, topic, author /* invented handle like 'mathe_mia07' */, rating /* 3.8–5.0 */, sales, price /* 0.99|1.49|1.99|2.49|2.99 */, preview: string, body: string[] /* 3–8 short paragraphs or bullet lines, **bold** allowed */ }[]` — 16 entries: 8 Mathe (matching the 7 stations), 2 each for Deutsch, BVW, Politik, Englisch. `OFFICIAL_SHEET_ID = (topicId) => 'off-' + topicId`; `fmtPrice(n) → '1,49 €'`.

- [ ] **Step 1: failing test**: 16 entries, unique ids, all prices in allowed set, every `subjectId` exists in `SUBJECTS`, no `<` in text, `fmtPrice(2.99) === '2,99 €'`. **Step 2:** FAIL → implement → PASS. Mathe sheet bodies must be mathematically correct (check with `tools/check-math.mjs`). **Step 3:** commit `content: marketplace sample sheets`.

### Task 8: Safe markdown, KI tutor module, quota

**Files:** Create `src/logic/markdown.js`, `src/ai/capabilities.js`, `src/ai/tutor.js`, `tests/unit/markdown.test.js`, `tests/unit/tutor.test.js`

**Interfaces (Produces):**
- `escapeHtml(s)`; `renderMarkdown(s): string` (escape first; then `**bold**`, lines starting `- ` → `<ul><li>`, `1. ` → `<ol><li>`, blank line → paragraph; `` `code` ``; strips `$` delimiters and converts `^2`/`^3`/`^4` after a letter or `)` into ², ³, ⁴).
- `getCap(name): Promise<object|null>` — returns null if `window.claude?.use` missing or rejects.
- `KI_FREE_PER_DAY = 5`; `kiRemaining(state, today): number` (`Infinity` if premium; resets when `state.ki.day !== today`).
- `tutorInstructions(ctx: { degree, track, topicTitle? }): string` (German; Fachabi/Abi-Niveau; kurz; Schritt für Schritt mit „Schritt 1: …“; Unicode-Formeln, Komma, Punkte als H(2|5); kein LaTeX; bei Übungsaufgaben erst nur die Aufgabe, Lösung erst auf Nachfrage; beim Rechenweg-Prüfen den ersten Fehler nennen und erklären; bei Fotos zuerst kurz beschreiben, was erkannt wurde).
- `buildTurns(history: {role:'user'|'assistant', text}[], ctx): {role, content}[]` — instructions prefixed to the FIRST user turn; ends on a user turn; keeps the last 12 turns.
- `buildCheckTurns(task: KlausurTask, studentText: string): {role, content}[]` — includes the generated Musterlösung (task.steps) and asks for step-by-step correction.
- `ask(sample, turns, { images?, onText?, signal? }): Promise<{ ok: true, text } | { ok: false, reason: 'unavailable'|'declined'|'limit'|'cancelled'|'error', text? }>` — calls `sample(turns, { onText, signal, images, cache: false })`; maps `not_granted`→declined, `rate_limited`→limit, `cancelled`→cancelled, others→error; `sample == null` → unavailable.

- [ ] **Step 1: failing tests**: `renderMarkdown escapes html` (`'<img src=x onerror=alert(1)>'` → contains `&lt;img` and no `<img`); `**a**` → `<strong>a</strong>`; `x^2` → `x²`; list rendering; `buildTurns` first content starts with the instructions and last role is `user`; history of 30 → ≤ 12 turns + still starts with user; `kiRemaining` 5 → after `consumeKi` 4; next day 5; premium Infinity; `failed ask does not consume quota` (fake sample rejecting `{code:'rate_limited'}` → `ask` resolves `{ok:false, reason:'limit'}`; caller contract: quota consumed only when `ok` — assert via a small `askAndCount(state, …)` helper exported from tutor.js returning `{ state, result }`).
- [ ] **Step 2:** FAIL → implement → PASS. **Step 3:** commit `feat: safe markdown and KI tutor module`.

### Task 9: App shell, design system, mascot, onboarding

**Files:** Create `src/app.js`, `src/ui/Mascot.js`, `src/ui/TabBar.js`, `src/ui/Sheet.js` (bottom sheet), `src/ui/Onboarding.js`, update `src/main.js`, `src/styles.css`, `src/index.html`; create `tests/e2e/helpers.mjs`, `tests/e2e/onboarding.test.mjs`

**Interfaces:** Consumes store/actions/catalog. `main.js` bootstrap: `const [db, user, sample, downloads] = await Promise.all(['db','user','sample','downloads'].map(getCap))`; `userId = await user?.id() ?? null`; `store = createStore({ db, userId, local: safeLocalStorage() })` (`safeLocalStorage()` returns `window.localStorage` or null if access throws); render a loading mascot until `store.load()` resolves. Test hook: when `location.search` contains `test=1`, set `window.__PAUKBAR_TEST__ = { getTopic, lastTask: null }` (Task 12 writes `lastTask`). Produces `App` props `{ store, initialState, caps: { sample, user, downloads } }`; `dispatch(actionFn, ...args)` pattern in `app.js` (applies pure action, sets state, `store.save`); `openSheet(node)` / `closeSheet()`; `goTab(id)`; global `toast(text)`. `tests/e2e/helpers.mjs` exports `startServer(): Promise<{url, close}>` (serves `dist/`) and `newPhone(browser): Promise<Page>` (Playwright `devices['iPhone 13']`), `finishOnboarding(page)`.

- [ ] **Step 1:** Load the `artifact-design` skill; choose fonts (Google Fonts) and exact purple/yellow tokens with ≥ 4.5:1 text contrast in light and dark.
- [ ] **Step 2: failing e2e** `onboarding.test.mjs`: fresh page → sees mascot + „Los geht's“; fills Name, Schule (free text), Schulform „Fachoberschule“, Klasse 12, Fachabi, Wirtschaft, Bundesland Niedersachsen, keeps suggested exam date, subjects preselected = Mathe, Deutsch, Englisch, BVW, Politik → lands on tab „Lernen“ with header showing 🔥 0, ⭐ 0 and a countdown; reload → stays on „Lernen“ (persisted via localStorage, since no `window.claude`); `document.documentElement.scrollWidth <= 390`.
- [ ] **Step 3:** FAIL → implement (7 onboarding steps per spec §9.1; Allgemein only for Abi; suggested exam date `2027-05-03`; tab bar with 5 tabs Lernen · Planer · Zettel · KI · Profil; tabs other than Lernen may be placeholders until their task) → PASS. **Step 4:** commit `feat: app shell, mascot and onboarding`.

### Task 10: Lernen tab, station sheet, quiz

**Files:** Create `src/ui/LearnTab.js`, `src/ui/StationSheet.js`, `src/ui/Quiz.js`, `tests/e2e/quiz.test.mjs`

**Interfaces:** Consumes `stationStatuses`, `recordQuiz`, `getTopic`, `MATHE_TOPICS`. Produces `openStation(topicId)` and `startQuiz(topicId)` callable from Planer/KI.

- [ ] **Step 1: failing e2e**: after onboarding, Mathe path shows 7 stations, first `current`, others locked; tapping locked station → confirm „Springen?“ → station sheet; start quiz on `ma-polydiv`; answer all 6 using the known correct answers (read from the bundled content via a test-only `window.__PAUKBAR_TEST__ = { getTopic }` exposed only when `location.search` contains `test=1`); result screen shows „6 von 6“ and „+80 XP“; header XP shows 80; streak shows 1; non-Mathe subject in switcher shows „Kommt bald“ list.
- [ ] **Step 2:** FAIL → implement: subject switcher chips; winding path; quiz with progress bar, ✕, „Prüfen“ fixed above tab bar safe area, feedback colors + mascot mood + explanation + „Weiter“; order questions = tap items to append, tap again to remove; result with confetti (skipped under reduced motion) → PASS. **Step 3:** commit `feat: learning path and quiz`.

### Task 11: Lernzettel view, paywall, premium

**Files:** Create `src/ui/SheetView.js`, `src/ui/Paywall.js`, `tests/e2e/premium.test.mjs`

**Interfaces:** Produces `openPaywall(reason: 'sheet'|'sell'|'ki'|'profile')`, `openOfficialSheet(topicId)`.

- [ ] **Step 1: failing e2e**: open Lernzettel of `ma-polydiv` without premium → section „Auf einen Blick“ readable, rest blurred + „Mit Premium freischalten“ → paywall shows „4,99 € pro Monat“ and „Prototyp – es wird kein echtes Geld abgebucht“ → „Premium holen (Test)“ → all 5 sections readable, save button works, footer „Prototyp – Inhalte ohne Gewähr“.
- [ ] **Step 2:** FAIL → implement (sections per spec §9.5) → PASS. **Step 3:** commit `feat: Lernzettel view and simulated premium`.

### Task 12: Klausur-Training

**Files:** Create `src/ui/KlausurTraining.js`, `tests/e2e/klausur.test.mjs`

**Interfaces:** Consumes `generateTask`, `checkAnswer`, `KLAUSUR_TYPES`, `buildCheckTurns`, `ask`. Entry: button „Klausur-Training“ above the Mathe path.

- [ ] **Step 1: failing e2e**: open Klausur-Training → 3 type cards → pick „Polynomdivision (3. Grad)“ → a function in class notation is shown → enter the three roots from `window.__PAUKBAR_TEST__.lastTask.answer` → „Prüfen“ → „Richtig!“ and the full Musterlösung steps visible; „Neue Aufgabe“ gives a different function; entering one wrong root → feedback lists which is wrong; „Rechenweg von der KI prüfen lassen“ is hidden when `sample` is null.
- [ ] **Step 2:** FAIL → implement: answer inputs accept comma decimals and „−“/„-“; points entered as x and y fields per point; KI check (text area + photo) when `sample` available, counts against KI quota → PASS. **Step 3:** commit `feat: Klausur-Training`.

### Task 13: Planer tab

**Files:** Create `src/ui/PlannerTab.js`, `src/ui/EntryEditor.js`, `tests/e2e/planner.test.mjs`

**Interfaces:** Consumes `planner.js` (below), `addEntry`, `updateEntry`, `deleteEntry`, `toggleDone`, `addCustomSubject`, `plannerSubjects`, `openStation`. Create `src/logic/planner.js` with `entriesOn(entries, key) → { homework, exam, event }` (each sorted by time then title), `upNext(entries, today) → { overdue, tomorrow, nextExam }`, `markedDays(entries) → Set<string>`, plus `tests/unit/planner.test.js` (overdue excludes done; nextExam is the soonest exam ≥ today; exam date from profile appears as a synthetic exam entry `{ id:'exam-profile', kind:'exam', title:'Fachabi' | 'Abi' }`).

- [ ] **Step 1: failing unit tests** for `planner.js` as listed → implement → PASS.
- [ ] **Step 2: failing e2e**: empty state text „Tippe auf +, um deine erste Hausaufgabe einzutragen“; add homework (Mathe, „S. 184 Nr. 6a“, tomorrow) → appears under tomorrow and in „Als Nächstes“; check off → greyed; add exam (Mathe, „Klausur“, in 5 days, topics Polynomdivision + Extrempunkte) → entry shows „Jetzt üben“ → opens station sheet of `ma-polydiv`; title `<b>x</b>` renders literally; add custom subject „Projektmanagement“ with color; month view shows dots; reload → all entries persist.
- [ ] **Step 3:** FAIL → implement (week strip with swipe + arrows, month toggle, FAB +, editor sheet with kind segmented control, subject picker incl. „Eigenes Fach…“, date/time native inputs, topic checklist only for subjects with topics) → PASS. **Step 4:** commit `feat: planner`.

### Task 14: Zettel tab (marketplace, buy, sell)

**Files:** Create `src/ui/MarketTab.js`, `src/ui/SellFlow.js`, `src/logic/image.js`, `tests/e2e/market.test.mjs`

**Interfaces:** `downscaleImage(file: File, maxSide = 1024, quality = 0.7): Promise<string /* jpeg dataURL */>`; consumes `buySheet`, `toggleSaved`, `addUpload`, `markUploadLive`, `store.saveThumb`, `openPaywall`, `openOfficialSheet`.

- [ ] **Step 1: failing e2e**: tab shows „Paukbar-Lernzettel“ and „Von Schülern“; search „Polynom“ filters; buy a student sheet → confirm sheet shows price + prototype note → body readable, listed under Profil → Gekauft; „Zettel verkaufen“ without premium → paywall; with premium: upload a generated 4000×3000 PNG, title, Mathe, price 1,49 € → status „In Prüfung“ → after ≤ 6 s „Live“, „Verkäufe: 0“, „Du bekommst 70 %“ shown; stored thumb (`localStorage['paukbar:thumb:<id>']`) length < 270 000.
- [ ] **Step 2:** FAIL → implement (PDF: store file name only, placeholder preview) → PASS. **Step 3:** commit `feat: marketplace with simulated buy and sell`.

### Task 15: KI tab

**Files:** Create `src/ui/KiTab.js`, `tests/e2e/ki.test.mjs`

**Interfaces:** Consumes `getCap('sample')` result passed via `caps.sample`, `buildTurns`, `ask`, `askAndCount`, `kiRemaining`, `renderMarkdown`, `downscaleImage`. Produces `openKi({ topicId?, prefill? })`.

- [ ] **Step 1: failing e2e** (inject a fake sample with `page.addInitScript` defining `window.claude = { use: async n => n === 'sample' ? fakeSample : null }`, fakeSample streams „**Schritt 1:** …“ via `onText`): chips visible; tap „Gib mir eine Übungsaufgabe“ → streamed answer rendered with bold; counter shows „4 von 5 Fragen heute“; after 5 questions → paywall; fake sample rejecting `rate_limited` → friendly message, counter unchanged; without `window.claude` → card „KI ist in dieser Ansicht nicht verfügbar“ and the rest of the app works; topic chip from „KI fragen“ on station sheet is shown and removable; photo button visible only when `sample.limits()` reports images.
- [ ] **Step 2:** FAIL → implement (stop button via AbortController; images via `downscaleImage` → Blob) → PASS. **Step 3:** commit `feat: KI tutor tab`.

### Task 16: Profil tab

**Files:** Create `src/ui/ProfileTab.js`, `tests/e2e/profile.test.mjs`

**Interfaces:** Consumes `store.mode`, `getCap('downloads')`. Produces `exportBackup(state): string` (JSON `{ app:'paukbar', v:1, exportedAt, state }`) and `importBackup(text): State` (validates `app === 'paukbar'`, runs `migrate`, throws `Error('Keine Paukbar-Sicherung')` otherwise) in `src/state/backup.js` with `tests/unit/backup.test.js` (round-trip equals; garbage throws).

- [ ] **Step 1: failing e2e**: shows name, school, „Klasse 12“, XP, streak, countdown, per-subject progress (Mathe x/7); all onboarding fields editable and persisted; „Meine Zettel“ tabs gespeichert/gekauft/verkauft with simulated Einnahmen „0,00 €“; premium cancel/obtain toggles; „Fortschritt zurücksetzen“ asks confirmation, resets XP to 0, keeps planner entries; prototype note lists what is simulated; when `store.mode !== 'db'` a hint „Dein Fortschritt wird nur auf diesem Gerät gespeichert“ with buttons „Fortschritt sichern“ (uses `downloads.save({ filename: 'paukbar-sicherung.json', data })`, hidden when downloads is null) and „Wiederherstellen“ (file input → `importBackup` → state replaced, toast „Wiederhergestellt“).
- [ ] **Step 2:** FAIL → implement → PASS. **Step 3:** commit `feat: profile and settings`.

### Task 17: Content review, mobile QA, publish

**Files:** Modify as findings require; create `docs/content-review.md`

- [ ] **Step 1:** Dispatch an independent reviewer (fresh subagent, prompt: "You are a German FOS mathematics teacher (Niedersachsen, Fachrichtung Wirtschaft). Review `src/content/mathe.js`, `src/content/market.js` (Mathe entries) and `src/logic/klausur.js` step texts for mathematical errors, wrong terminology, and deviations from this notation: Unicode superscripts (x², x³, x⁴), real minus, decimal comma, points as T(0|1)/H(2|5)/W(2|4), Scheitelpunkt SP(−3|−4), units ME/GE/GE/ME, D_ök = [0; 9], Rechenwege as 'Schritt 1: … / Schritt 2: …' with 'Ansatz: …', pq-Formel with 'p = … und q = …'. Report each error with topic id, quote, correction."). Fix every confirmed error; record findings + fixes in `docs/content-review.md`.
- [ ] **Step 2:** `npm test && npm run e2e` → all PASS (paste summary).
- [ ] **Step 3:** Screenshots (deviceScaleFactor 1) of each tab at iPhone SE (375×667) and iPhone 13, light and dark (`page.emulateMedia({ colorScheme: 'dark' })`); inspect for overflow, clipped buttons, contrast; fix.
- [ ] **Step 4:** Publish `dist/index.html` with the Artifact tool: `icon: "book"`, description „Lern-App fürs Fachabi: Lernpfad, Quiz, Planer, KI-Hilfe“, `capabilities: { sample: { images: true }, db: {}, user: {}, downloads: true }`. Then load `ArtifactData`, run `list` on `data/users` (expect nothing visible to others), and report in one line what was exercised. Tell the user how to share (Teilen-Menü) and what friends can/can't do (spec §12a).
- [ ] **Step 5:** Commit `chore: content review fixes and publish (Version 1)`.

### Tasks 18–22: Version 2 content, one task per subject

Same pattern for each subject; each task is independent of the others (can run in parallel).

| Task | File | Topics (ids → spec §9.2 titles) | Source folder |
|---|---|---|---|
| 18 | `src/content/deutsch.js` | `de-gedicht` Gedichtanalyse nach Schema · `de-epochen` Lyrik-Epochen (Sturm und Drang, Klassik, Romantik) · `de-sachtext` Sachtextanalyse & Lesestrategien · `de-physiker` „Die Physiker“ (Dramenanalyse) · `de-eroerterung` Erörterung · `de-sprache` das/dass & Zitieren | `text/Deutsch__*` |
| 19 | `src/content/politik.js` | `po-meinung` Meinungsfreiheit und ihre Grenzen · `po-karikatur` Karikaturinterpretation (AFB I–III) · `po-demokratie` Demokratie & Wahlen (Kommunalwahl Niedersachsen) | `text/Politik__*` |
| 20 | `src/content/bvw.js` | `bv-projekt` Projektmanagement · `bv-schaubild` Schaubilder auswerten · `bv-kreislauf` Wirtschaftskreislauf · `bv-bip` Bruttoinlandsprodukt · `bv-preis` Angebot, Nachfrage & Preisbildung | `text_other/lg1__*`, `text_other/lg4__LG 4_*` |
| 21 | `src/content/info.js` | `in-access` Access-Formulare & Steuerelemente · `in-vba-basis` VBA-Grundlagen · `in-vba-if` VBA-Verzweigungen | `text_other/lg4__LG 5_*` |
| 22 | `src/content/religion.js` | `re-werte` Werte & Normen · `re-gerechtigkeit` Gerechtigkeit · `re-zukunft` Zukunftsvorstellungen & Hoffnung | `text_other/lg4__Religion*` (skip `Ergebnisse`, `pers. Werteräder`) |

**Interfaces:** Consumes the Topic schema (Task 5); produces `export const TOPICS: Topic[]` (catalog imports it; the subject's `comingSoon` becomes `[]`). Operators and AFB I–III wording as in the source worksheets (nennen, beschreiben, erläutern, analysieren, beurteilen, diskutieren). VBA code examples in `example.steps` as plain lines; no HTML.

- [ ] **Step 1: failing test** `tests/unit/<id>.test.js`: topic count and ids in the order above; `validateSubject` passes.
- [ ] **Step 2:** FAIL. **Step 3:** read the source folder (skip classmates' files), write content in own words aligned to it. **Step 4:** PASS. **Step 5:** commit `content: <subject>`.
- [ ] Add 2 marketplace sample sheets for Informationsverarbeitung and Religion to `market.js` in Task 21/22 (test count → 20).

### Task 23: Version 2 review and republish

- [ ] **Step 1:** Independent reviewer per subject (fresh subagent; persona: FOS-Lehrkraft des Fachs in Niedersachsen) checks factual errors, terminology, operator use, and that no source wording or lyrics are copied; fix and append to `docs/content-review.md`.
- [ ] **Step 2:** `npm test && npm run e2e` all PASS; spot-check each new subject's path + one quiz at iPhone SE width.
- [ ] **Step 3:** Republish the same `dist/index.html` path (same URL; omit `capabilities` and `icon`). Commit `chore: Version 2 content and republish`.
