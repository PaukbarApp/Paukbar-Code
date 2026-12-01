import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelInfo, LEVELS_MAX, AVATARS, FRAMES, TITLES, isUnlocked, ownLook, peerLook, passTrack, DEFAULT_LOOK } from '../../src/logic/pass.js';
import { defaultState, migrate } from '../../src/state/schema.js';
import * as A from '../../src/state/actions.js';

const withXp = xp => ({ ...defaultState(), xp });

test('levels: 100 XP to level 2, growing by 50 per level up to 500, max 30', () => {
  assert.equal(LEVELS_MAX, 30);
  assert.deepEqual(levelInfo(0), { level: 1, into: 0, need: 100, total: 0 });
  assert.equal(levelInfo(99).level, 1);
  assert.deepEqual(levelInfo(100), { level: 2, into: 0, need: 150, total: 100 });
  assert.equal(levelInfo(249).level, 2);
  assert.equal(levelInfo(250).level, 3);
  assert.equal(levelInfo(2700).level, 10);
  assert.equal(levelInfo(12699).level, 29);
  assert.equal(levelInfo(12700).level, 30);
  assert.deepEqual(levelInfo(99999), { level: 30, into: 0, need: 0, total: 99999 });
});

test('catalog: unique ids in the safe format, three avatars free from the start, every reward reachable', () => {
  for (const list of [AVATARS, FRAMES, TITLES]) {
    const ids = list.map(x => x.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const x of list) {
      assert.match(x.id, /^[a-z0-9-]{1,20}$/);
      assert.ok(x.name && (x.level >= 1 && x.level <= 30 || x.badge), x.id);
    }
  }
  assert.ok(AVATARS.length >= 12 && FRAMES.length >= 8 && TITLES.length >= 8);
  assert.equal(AVATARS.filter(a => a.level === 1).length, 3);
  assert.deepEqual(DEFAULT_LOOK, { avatar: 'blitzi', frame: 'none', title: '' });
});

test('unlocking by level and by badge', () => {
  const lvl5 = AVATARS.find(a => a.level === 5) || AVATARS.find(a => a.level > 1);
  assert.equal(isUnlocked(lvl5, withXp(0)), false);
  assert.equal(isUnlocked(lvl5, withXp(levelXp(lvl5.level))), true);
  const flame = FRAMES.find(f => f.badge === 'streak-7');
  assert.ok(flame, 'a frame for a 7-day streak');
  assert.equal(isUnlocked(flame, defaultState()), false);
  const days = Array.from({ length: 7 }, (_, i) => `2026-11-${String(10 + i).padStart(2, '0')}`);
  assert.equal(isUnlocked(flame, { ...defaultState(), activeDays: days }), true);
});
function levelXp(level) { let xp = 0; while (levelInfo(xp).level < level) xp += 50; return xp; }

test('look: defaults for missing, bogus or locked choices; own state checks unlocks', () => {
  assert.deepEqual(ownLook(defaultState()), DEFAULT_LOOK);
  const rich = withXp(99999);
  const top = AVATARS.find(a => a.level === 30) || AVATARS.at(-1);
  const s = A.setLook(rich, { avatar: top.id, frame: 'gold', title: TITLES[0].id });
  assert.equal(ownLook(s).avatar, top.id);
  const reset = A.resetProgress(s); // XP gone: locked again → default shown
  assert.equal(ownLook(reset).avatar, 'blitzi');
  assert.deepEqual(peerLook({ avatar: 'x"><script>', frame: 42, title: null }), DEFAULT_LOOK); // someone else's look: format only
  assert.equal(peerLook({ avatar: top.id, frame: 'gold' }).avatar, top.id);
  assert.equal(peerLook({ avatar: 'gibts-nicht' }).avatar, 'blitzi');
});

test('state: look survives migration and old states get the default', () => {
  assert.deepEqual(defaultState().profile.look, DEFAULT_LOOK);
  const old = migrate({ profile: { name: 'Noel', onboarded: true } });
  assert.deepEqual(old.profile.look, DEFAULT_LOOK);
  const kept = migrate({ profile: { name: 'Noel', look: { avatar: 'cool', frame: 'lila', title: '' } } });
  assert.equal(kept.profile.look.avatar, 'cool');
});

test('pass track: all rewards above level 1 in level order, badge rewards listed apart', () => {
  const t = passTrack();
  assert.ok(t.levels.every((r, i) => i === 0 || t.levels[i - 1].level <= r.level));
  assert.ok(t.levels.every(r => r.level > 1));
  assert.ok(t.badges.length >= 2);
  assert.ok(t.levels.every(r => ['avatar', 'frame', 'title'].includes(r.kind)));
});

test('a classmate look shaped like a whole state never counts as own state and never throws', async () => {
  const { peerLook, ownLook } = await import('../../src/logic/pass.js');
  assert.deepEqual(peerLook({ profile: { look: { frame: 'flamme' } } }), DEFAULT_LOOK);
  assert.deepEqual(peerLook(null), DEFAULT_LOOK);
  assert.deepEqual(peerLook({ avatar: 'cool', frame: 'flamme', title: 'quizfan' }), { avatar: 'cool', frame: 'flamme', title: 'quizfan' });
  assert.deepEqual(ownLook(defaultState()), DEFAULT_LOOK);
});

test('reset and stale looks: the stored look is cleaned, so the class sees the default too', async () => {
  const { cleanLook } = await import('../../src/logic/pass.js');
  const rich = A.setLook(withXp(99999), { avatar: 'legende', frame: 'gold', title: 'legende' });
  assert.equal(cleanLook(rich), rich); // nothing to clean: same object
  assert.deepEqual(A.resetProgress(rich).profile.look, DEFAULT_LOOK);
  const restored = { ...rich, xp: 0 }; // e.g. an older backup or the other device's state
  assert.deepEqual(cleanLook(restored).profile.look, DEFAULT_LOOK);
});
