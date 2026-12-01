import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeServer } from '../../src/server/fake.js';
import { getServer } from '../../src/server/index.js';

const blob = () => new Blob(['x'], { type: 'image/jpeg' });
const signIn = async (s, email) => { await s.sendCode(email); return s.verifyCode(email, '123456'); };
const code = async p => { try { await p; } catch (e) { return e.code; } return 'no error'; };

test('login: wrong code is rejected, 123456 signs in', async () => {
  const s = createFakeServer();
  await s.sendCode('a@x.de');
  assert.equal(await code(s.verifyCode('a@x.de', '000000')), 'bad_code');
  const u = await s.verifyCode('a@x.de', '123456');
  assert.equal(u.email, 'a@x.de');
  assert.deepEqual(await s.currentUser(), u);
  await s.signOut();
  assert.equal(await s.currentUser(), null);
});

test('first 3 uploads of a new user wait for approval, then posts go live', async () => {
  const s = createFakeServer();
  s._makeAdmin('boss@x.de');
  await signIn(s, 'a@x.de');
  const ids = [];
  for (let i = 0; i < 3; i++) {
    const r = await s.uploadZettel({ title: `Z${i}`, subjectId: 'mathe', blob: blob() });
    assert.equal(r.status, 'pending');
    ids.push(r.id);
  }
  await s._as('boss@x.de');
  for (const id of ids) await s.adminSetStatus(id, 'visible');
  await s._as('a@x.de');
  assert.equal((await s.uploadZettel({ title: 'Z4', subjectId: 'mathe', blob: blob() })).status, 'visible');
});

test('three different reporters hide a note; one person reporting thrice does not', async () => {
  const s = createFakeServer();
  s._makeAdmin('boss@x.de');
  await signIn(s, 'a@x.de');
  const { id } = await s.uploadZettel({ title: 'Z', subjectId: 'mathe', blob: blob() });
  await s._as('boss@x.de');
  await s.adminSetStatus(id, 'visible');
  await signIn(s, 'r1@x.de');
  for (let i = 0; i < 3; i++) await s.reportZettel(id);
  await s.signOut();
  assert.equal((await s.listZettel()).find(z => z.id === id)?.status, 'visible');
  for (const r of ['r2@x.de', 'r3@x.de']) { await signIn(s, r); await s.reportZettel(id); }
  await s.signOut();
  assert.equal((await s.listZettel()).find(z => z.id === id), undefined);
});

test('uploads need a login and an account that is not banned', async () => {
  const s = createFakeServer();
  s._makeAdmin('boss@x.de');
  assert.equal(await code(s.uploadZettel({ title: 'Z', subjectId: 'mathe', blob: blob() })), 'not_signed_in');
  const a = await signIn(s, 'a@x.de');
  await s._as('boss@x.de');
  await s.adminBan(a.userId, true);
  await s._as('a@x.de');
  assert.equal(await code(s.uploadZettel({ title: 'Z', subjectId: 'mathe', blob: blob() })), 'banned');
  assert.equal((await s.listZettel()).length, 0);
});

test('admin stats are aggregates only and forbidden for others', async () => {
  const s = createFakeServer();
  s._makeAdmin('boss@x.de');
  await signIn(s, 'a@x.de');
  await s.putState({ xp: 120, progress: { 'ma-quad': { best: 5, passed: true } } });
  assert.equal(await code(s.adminStats()), 'forbidden');
  await s._as('boss@x.de');
  const st = await s.adminStats();
  assert.equal(st.users, 2);
  assert.equal(st.xpTotal, 120);
  assert.equal(JSON.stringify(st).includes('a@x.de'), false);
});

test('without login only visible notes are listed', async () => {
  const s = createFakeServer();
  await signIn(s, 'a@x.de');
  await s.uploadZettel({ title: 'Z', subjectId: 'mathe', blob: blob() });
  assert.equal((await s.listZettel()).length, 1); // own pending note
  await s.signOut();
  assert.equal((await s.listZettel()).length, 0);
});

test('offline server rejects every call with code offline', async () => {
  const s = createFakeServer({ offline: true });
  assert.equal(await code(s.sendCode('a@x.de')), 'offline');
  assert.equal(await code(s.listZettel()), 'offline');
});

test('getServer: no server inside Claude or without config; fake on request', () => {
  assert.equal(getServer({ url: '', key: '' }, { framed: false }), null);
  assert.equal(getServer({ url: 'https://x.supabase.co', key: 'k' }, { framed: true }), null);
  assert.equal(typeof getServer({ url: '', key: '' }, { fake: true }).sendCode, 'function');
});

test('fake test switches: already signed in, offline start, seeded account state', async () => {
  const s = createFakeServer({ offline: true, signedIn: 'a@x.de' });
  assert.equal((await s.currentUser()).email, 'a@x.de'); // the session is cached, works offline
  assert.equal(await code(s.getState()), 'offline');
  const t = createFakeServer({ seedXp: 99 });
  await t.verifyCode('b@x.de', '123456');
  assert.equal((await t.getState()).state.xp, 99);
});

test('getServer: test pages without fake never talk to the real server', () => {
  assert.equal(getServer({ url: 'https://x.supabase.co', key: 'k' }, { test: true }), null);
  assert.equal(getServer({ url: '', key: '' }, { fake: { signedIn: 'a@x.de' } })._offline, false);
});

test('putState with base: a newer state from another device is not overwritten unless forced', async () => {
  const s = createFakeServer();
  await signIn(s, 'a@x.de');
  const t1 = (await s.putState({ xp: 1 }, { base: null })).updatedAt;
  const r2 = await s.putState({ xp: 2 }, { base: t1 });
  assert.equal(r2.conflict, false);
  const stale = await s.putState({ xp: 3 }, { base: t1 });
  assert.equal(stale.conflict, true);
  assert.equal((await s.getState()).state.xp, 2);
  assert.equal((await s.putState({ xp: 4 }, { base: t1, force: true })).conflict, false);
  assert.equal((await s.getState()).state.xp, 4);
});

test('classes: create, join by code (any case), one class per person, overview with week XP, leave', async () => {
  const s = createFakeServer();
  await signIn(s, 'a@x.de');
  const today = new Date().toISOString().slice(0, 10);
  await s.putState({ profile: { name: 'Noel' }, log: { [today]: { xp: 30 }, '2000-01-01': { xp: 99 } } }, { base: null });
  const c = await s.createClass('FOW 12');
  assert.match(c.code, /^FOW12-[A-HJKMNP-Z2-9]{5}$/);
  assert.equal(await code(s.createClass('x')), 'already_in_class');
  await signIn(s, 'b@x.de');
  assert.equal(await code(s.joinClass('NOPE-12345')), 'bad_code');
  assert.equal((await s.joinClass(` ${c.code.toLowerCase().replace('-', '')} `)).id, c.id);
  await signIn(s, 'c@x.de'); await s.createClass('Andere');
  assert.equal(await code(s.joinClass('ZZZZZ-ZZZZZ')), 'already_in_class'); // no hint whether a code exists
  await signIn(s, 'b@x.de');
  const o = await s.classOverview();
  assert.deepEqual(o.members.map(m => [m.name, m.weekXp, m.me]), [['Noel', 30, false], ['Ohne Namen', 0, true]]);
  await s.leaveClass();
  assert.equal(await s.classOverview(), null);
});

test('class dates: share (upsert by ref), others see them, unshare removes them', async () => {
  const s = createFakeServer();
  await signIn(s, 'a@x.de');
  const c = await s.createClass('FOW12');
  const e = { id: 'e1', kind: 'exam', title: 'LG 4', date: '2026-12-02', time: '08:00', subjectId: 'lg4', topicIds: ['bv-preis'] };
  await s.shareEntry(e, { name: 'Wirtschaftspolitik (LG 4)', color: '#e67700' });
  await s.shareEntry({ ...e, title: 'LG 4 Klausur' }, { name: 'Wirtschaftspolitik (LG 4)', color: '#e67700' });
  await signIn(s, 'b@x.de'); await s.joinClass(c.code);
  const list = await s.listClassEntries();
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].title, list[0].ref, list[0].mine, list[0].topicIds[0], list[0].subjectName], ['LG 4 Klausur', 'e1', false, 'bv-preis', 'Wirtschaftspolitik (LG 4)']);
  await s._as('a@x.de'); await s.unshareEntry('e1');
  await s._as('b@x.de');
  assert.equal((await s.listClassEntries()).length, 0);
});
