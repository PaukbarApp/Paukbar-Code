# Live-Quiz-Duelle (Phase B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two members of the same class play a live quiz duel (same questions, same time), started from the Klasse tab ("Online jetzt", open duels) or via a `#duel=<id>` link.

**Architecture:** Duels live in Postgres (`duels`, `duel_answers`, security-definer RPCs in `supabase/klasse.sql`); points are computed by the server. Live flow over private Supabase Realtime channels (`duel:<id>` broadcast + presence, `class:<id>` presence + invites). The host's client drives the questions (`q` → `a` → `r` → … → `end`); the database is the source of truth and is re-read on every reveal and when messages go missing. A pure controller `createDuelGame` runs the protocol for both roles, so it can be unit-tested with two fake-server views.

**Tech Stack:** Preact + htm, supabase-js 2.119.0 (Realtime), pglite tests, node --test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-paukbar-klasse-duelle-design.md` (Phase B + "Entscheidungen nach der Prüfung").

## Global Constraints
- Only inside one class: every duel has `class_id`; link works only for signed-in members of that class while `guest` is free and status `lobby`. Message for others: „Dieses Duell ist nur für die Klasse – tritt erst mit dem Klassen-Code bei.“
- 20 s per question; points: right = 100 + round(50 · (1 − ms/20000)), ms clamped 0–20000; wrong/none = 0. Only the first answer per person and question counts.
- Length 5 / 10 / 15; level leicht/mittel/schwer (`pickRandomQuestions` levels); scope Thema / Fach / „Für die nächste Arbeit“ (host's planner; disabled when no exam with topics).
- Visible in the class: display name, week XP, duel results/wins, shared dates. No user ids leave the server (presence keys are random per app start).
- Duels in `lobby`/`running` for more than 15 min count as `cancelled`. Opponent 30 s out of presence → remaining person calls `finish_duel` (missing answers 0, winner by points). Always a way out („Aufgeben“/„Abbrechen“).
- `settings.build` = website build id; guest with a different id (or a missing question) gets „Bitte erst aktualisieren“.
- Claude version (no server): no duels, unchanged.
- German UI copy, Du-Ansprache; 360 px wide; light + dark.

## Review Focus
1. Guest misses a broadcast (tab in background, short offline) → must not hang: watchdog re-reads `duel_state` and jumps to `cur_idx` or the result. Test in Task 5.
2. Opponent closes the app mid-duel → after 30 s (test: short) the remaining player sees the result, not an endless „Warte …“. Test in Task 5.
3. Both answer at the same moment → reveal exactly once per question (no double advance). Test in Task 5 (guard per idx).
4. Opening a duel link that is already taken/over/in another class → clear message, no crash. Tests in Tasks 1 and 7.
5. Topic with fewer questions than the chosen length (e.g. 6 questions, 15 chosen) → duel uses what exists and says so. Test in Task 2.

---

### Task 1: Database – duels in `supabase/klasse.sql`

**Files:** Modify `supabase/klasse.sql`, `tests/unit/support/supabase-stub.sql` (realtime stub: schema `realtime`, table `realtime.messages(topic, extension, payload, event, private)`, `realtime.topic()` reading setting `realtime.topic`); Create `tests/unit/duel-schema.test.js`.

**Interfaces – Produces (all `security definer`, granted to `authenticated` only):**
- tables `duels(id, class_id, host, guest, status lobby|running|done|cancelled, settings jsonb, questions jsonb 1–15 × {topicId, qi}, cur_idx int default -1, winner uuid, ended_reason text, created_at, started_at, ended_at)`, `duel_answers(duel_id, user_id, idx, correct, ms, points, at, pk(duel_id,user_id,idx))`; no direct grants.
- `create_duel(settings jsonb, questions jsonb) → uuid` (needs class; cancels my other lobby duels)
- `join_duel(duel_id uuid) → jsonb` duel state; errors `not_your_class`, `duel_taken`, `duel_over`
- `duel_state(duel_id uuid) → jsonb` `{id, status, settings, questions, cur_idx, role, host_name, guest_name, answers:[{idx, who:'me'|'them', correct, points}], totals:{me, them}, result:'win'|'loss'|'tie'|null, ended_reason}`; participants only (`forbidden`)
- `start_duel(duel_id)` host, lobby, guest set → running, cur_idx 0
- `set_question(duel_id, idx int)` host, running, idx = cur_idx + 1
- `submit_answer(duel_id, idx int, correct bool, ms int) → jsonb {count}` (answers for that idx)
- `finish_duel(duel_id, reason text default 'normal') → jsonb` duel state; running → done + winner; lobby → cancelled
- `cancel_duel(duel_id)` lobby: host → cancelled, guest → guest = null; running → done, winner = other, ended_reason 'forfeit'
- `class_duels() → jsonb {open:[{id, host_name, settings}], recent:[{id, opponent, mine, theirs, result, ended_at}]}` (open = lobby, guest null, not mine; recent = my last 5 done)
- `class_overview()` members gain `week_wins`; `leave_class()` cancels my open duels
- `can_use_topic(topic text) → boolean` + policies `paukbar_rt_read` (select) / `paukbar_rt_write` (insert) on `realtime.messages`: `class:<my class id>`; `duel:<id>` for host/guest

- [ ] Write tests: full duel A vs B (points 100–150 for right, 0 wrong, first answer counts, ms clamp), `class_duels` open/recent, `class_overview` week_wins, stranger C cannot join/read (`not_your_class`, `forbidden`), taken duel `duel_taken`, cancel in running → forfeit winner, stale duel (created_at − 16 min) reads `cancelled`, realtime policy: member sees `class:` / `duel:` messages, stranger sees 0, file runs twice.
- [ ] Run `node --test tests/unit/duel-schema.test.js` → FAIL.
- [ ] Implement SQL (duels table before `class_overview`).
- [ ] Run → PASS; `npm test` green; commit `feat(duelle): Datenbank für Live-Duelle`.

### Task 2: Pure logic – `src/logic/duel.js`

**Files:** Create `src/logic/duel.js`, `tests/unit/duel.test.js`; Modify `src/logic/insights.js` (`pickRandomQuestions` takes `topicIds`).

**Interfaces – Produces:**
- `DUEL_ANSWER_MS = 20000`; `duelPoints(correct, ms) → number`
- `nextExamTopics(state, today) → { entry, topicIds } | null` (first exam ≥ today with known topics)
- `buildDuel(state, today, { scope:'topic'|'subject'|'exam', id, count, level, build }) → { settings:{scope, id, label, count, level, build}, questions:[{topicId, qi}] }` (`questions.length` may be < count)
- `duelPlayable(duel, build) → 'ok' | 'update'`

- [ ] Tests: points (0 ms → 150, 20000 → 100, 30000 → 100, −5 → 150, wrong → 0); exam scope picks only exam topics; topic scope with 15 → 6 or fewer; `duelPlayable` with other build / unknown question → 'update'.
- [ ] FAIL → implement → PASS; commit.

### Task 3: Fake server – duels, channels, views

**Files:** Modify `src/server/fake.js`; Create `tests/unit/server-fake-duel.test.js`.

**Interfaces – Produces (same names on the Supabase server in Task 4):**
`createDuel({settings, questions}) → id` · `joinDuel(id) → DuelState` · `duelState(id)` · `startDuel(id)` · `setQuestion(id, idx)` · `submitAnswer(id, idx, correct, ms) → {count}` · `finishDuel(id, reason?) → DuelState` · `cancelDuel(id)` · `classDuels() → {open:[{id, hostName, settings}], recent:[{id, opponent, mine, theirs, result, endedAt}]}` · `classOverview()` members gain `weekWins` · `channel(name, {key, meta, onMessage, onPresence, onStatus}) → {send(msg), leave()}` (no self-echo, async delivery, presence list `[{key, ...meta}]`, `forbidden` like `can_use_topic`) · test helper `_view(email) → api bound to that user`.
DuelState = `{id, status, settings, questions, curIdx, role, hostName, guestName, answers:[{idx, who, correct, points}], totals:{me, them}, result, endedReason}`.

- [ ] Tests mirror Task 1 rules through two views + channel delivery/presence.
- [ ] FAIL → implement → PASS; commit.

### Task 4: Supabase server – RPC wrappers + channel

**Files:** Modify `src/server/supabase.js`, `tests/unit/server-supabase.test.js`.
- `toError`: `duel_taken`, `duel_over`, `not_your_class`.
- `channel`: `sb.channel(name, {config:{private:true, broadcast:{self:false}, presence:{key, enabled:true}}})`, broadcast event `msg`, presence `sync` → list; `await sb.realtime.setAuth()` before `subscribe`; `track(meta)` on `SUBSCRIBED`; `leave` = `sb.removeChannel`.
- [ ] Tests with the mock client (rpc names/args, snake → camel, channel wiring) → FAIL → implement → PASS; commit.

### Task 5: Duel controller – `src/logic/duelGame.js` + fake bot

**Files:** Create `src/logic/duelGame.js`, `tests/unit/duel-game.test.js`; Modify `src/server/fake.js` (`_bot({name, correct, delayMs})`: joins my class, online in `class:` presence, accepts invites; `bot.host(settings, questions)`, `bot.quit()`, `bot.vanish()`).

**Interfaces – Produces:**
- `DUEL_TIMING = { answerMs: 20000, revealMs: 3500, graceMs: 1500, goneMs: 30000, watchMs: 6000 }`
- `createDuelGame({ server, duel: DuelState, name, timing, onChange }) → { view(), start(), answer(correct), quit(), dispose() }`
- view = `{ phase:'lobby'|'question'|'reveal'|'done', idx, qStart, answeredMe, answeredThem, themOnline, duel, mine:{correct}|null, timeUp }`
- Messages `{t:'q'|'a'|'r'|'end'|'bye', idx}`; host reveals once per idx (both answered via `submitAnswer().count ≥ 2` or `a`, or answerMs + graceMs); local timeout submits `answer(false)`; guest watchdog re-reads `duelState`.

- [ ] Tests (fast timing, two views): full 3-question game → both `done`, totals match, winner right; nobody answers → reveal after timeout, 0 points; guest `quit` → host done, result win, endedReason forfeit; guest vanishes → host done after goneMs; guest misses `q` (drop one message) → watchdog catches up; simultaneous answers → `setQuestion` called once per idx.
- [ ] FAIL → implement → PASS; commit.

### Task 6: UI – duel screens, class live, Klasse tab

**Files:** Create `src/ui/Duel.js` (`DuelView({ join?: id, opponent?: {key, name} })`: setup → lobby → play → result), `src/ui/classLive.js` (`useClassLive(server, account, name) → { classId, online, invite, refresh(), invite(key, duelId, label), dismiss() }`), `tests/e2e/duel.test.mjs`; Modify `src/app.js` (`openDuel(opts)`, `classLive` in ctx, invite banner, `#duel=` on start + `hashchange`), `src/ui/KlasseTab.js` (replace "kommen bald": „Quiz-Duelle“ card with „Neues Duell“, „Online jetzt“, „Offene Duelle“ „Mitmachen“, „Letzte Ergebnisse“; ranking shows wins), `src/styles.css`, `tests/e2e/klasse-server.test.mjs` (no "kommen bald").
- Test switch `&duelFast=1` → short timing; `window.__PAUKBAR_TEST__.duelQ` = current question.
- Result: XP +10 per right answer (`rewardXp`), wrong ones into Fehler-Training (`recordMistake`).
- [ ] e2e: online bot → „Duell“ → setup (Fach, 5, Leicht) → lobby → bot joins → start → answer all right → „Du gewinnst!“, ranking „1 Sieg“; link `#duel=` as guest vs bot host; link without class → class message; bot gives up → „hat aufgegeben“; 360 px no side scroll, dark mode screenshot check.
- [ ] FAIL → implement → PASS; `npm run e2e` green; commit.

### Task 7: Docs + delivery
- [ ] `docs/server-setup.md` §8: run `klasse.sql` again (adds duels + realtime rules); `PROJECT_STATUS.md`, `SESSION_NOTES.md`.
- [ ] Fresh reviewer over the branch; fix findings.
- [ ] `npm run build`, publish artifact, copy `dist/site/*` to `website/`, commit, push; tell the operator: SQL first, then `index.html`.
