# Profil-Umbau, Avatare & Pauk-Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** Profile with sub-tabs (Dashboard/Profil/Support/Admin), Blitzi avatars with frames and titles unlocked by a permanent XP pass, visible to the class.
**Architecture:** Pure catalog + level logic in `src/logic/pass.js`; look stored in `state.profile.look`; SVG avatar component; ProfileTab split into sub-views; class overview + presence carry the look.
**Tech Stack:** Preact + htm, node --test, Playwright, pglite.
**Spec:** `docs/superpowers/specs/2026-12-01-paukbar-profil-design.md`

## Global Constraints
- German UI, 360 px, light + dark. Everything free (`PREMIUM_ENABLED = false`).
- Look ids `^[a-z0-9-]{1,20}$`; unknown or locked → default (`blitzi`, `none`, no title).
- Class sees only name, week XP/wins, look; never grades/mistakes.

## Review Focus
1. Synced state from an older app version has no `look` → defaults, no crash (Task 1 migrate test).
2. XP lowered by „Fortschritt zurücksetzen“ → chosen avatar now locked → shows default (Task 1).
3. Classmate sends a bogus look via presence/state → rendered as default (Tasks 1, 4).
4. Non-admin never sees the Admin sub-tab (Task 3 e2e).
5. Very long title/name in ranking at 360 px → no side scroll (Task 3 e2e).

### Task 1: `src/logic/pass.js` + state
- Produces: `LEVELS_MAX = 30`, `levelInfo(xp) → { level, into, need, total }`, `AVATARS`, `FRAMES`, `TITLES` (each `{ id, name, level? , badge? }`), `isUnlocked(item, state)`, `lookOf(stateOrLook, state?) → { avatar, frame, title }` (sanitized), `passTrack() → rewards sorted by level`; schema `profile.look` default + migrate; action `setLook(s, patch)`.
- [ ] Tests (thresholds 0→1, 100→2, 2700→10, 12700→30, beyond 30 stays 30; badge frame unlock; lookOf with locked/bogus/missing) → FAIL → implement → PASS → commit.

### Task 2: Avatar UI
- `src/ui/Avatar.js`: `Avatar({ look, size })` (SVG Blitzi variant + frame class), `LookSheet` (choose avatar/frame/title; locked shows „Stufe N“/badge name), `PassView` overlay (track with reached/next/locked).
- [ ] e2e in Task 3 covers it; visual check light/dark.

### Task 3: Profile sub-tabs, Support, Admin
- `ProfileTab` → segment „Dashboard | Profil | Support | Admin(admin only)“; `FeedbackForm` inline; Admin view inline with tiles + subject bars.
- [ ] e2e: sub-tabs and contents; choose unlocked avatar, locked one disabled; pass shows level; support message form; non-admin has no Admin; admin sees tiles. Existing e2e updated where they relied on the old layout.

### Task 4: Class shows the look
- SQL `class_overview` member `look`; fake + supabase map `look`; presence meta `{ name, look }`; ranking, Online jetzt and duel score show `Avatar`.
- [ ] pglite test (look sanitized), fake/supabase unit tests, e2e ranking shows avatar.

### Task 5: Docs + delivery
- [ ] Review (fresh reviewer), fixes, PROJECT_STATUS/SESSION_NOTES, build, `website/`, push, send `klasse.sql` + `index.html`.
