import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, profilePart, until } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function open(email, admin) {
  const page = await newPhone(browser, 'iPhone 13', { permissions: ['clipboard-read', 'clipboard-write'] });
  await page.goto(`${server.url}&fakeServer=1`);
  if (admin) await page.evaluate(e => window.__PAUKBAR_TEST__.server._makeAdmin(e), email);
  await loginFake(page, email);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Profil' }).click();
  await profilePart(page, 'Profil');
  return page;
}
// Other people: two entries waiting, one hidden after 3 reports (with reasons), newsletter consent for one of them.
const setup = page => page.evaluate(async () => {
  const s = window.__PAUKBAR_TEST__.server;
  const me = (await s.currentUser()).email;
  const jpg = () => new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1])], { type: 'image/jpeg' });
  const up = (title, subjectId) => s.uploadEntry({ title, subjectId, category: 'lernzettel', cohorts: ['fachabi-wirtschaft-12'], images: [jpg()], thumb: jpg() });
  await s._as('neu@x.de'); await s.putState({ profile: { name: 'Nele' } }); await s.setNewsletter(true);
  const wait = await up('Neuer Zettel', 'mathe');
  const other = await up('Zweiter Zettel', 'mathe');
  await s._as('troll@x.de');
  const bad = await up('Blöder Zettel', 'lg2');
  await s._as(me); await s.adminModerate(bad.id, 'approve');
  for (const r of ['r1@x.de', 'r2@x.de', 'r3@x.de']) { await s._as(r); await s.reportEntry(bad.id, 'Beleidigend'); }
  await s._as(me);
  return { waitId: wait.id, otherId: other.id, badId: bad.id };
});
const asUser = (page, email, fn) => page.evaluate(async ([email, src]) => {
  const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email;
  await s._as(email); const r = await (0, eval)(src)(s); await s._as(me); return r;
}, [email, fn.toString()]);

test('no admin area for normal users', async () => {
  const page = await open('alex@example.de', false);
  await page.getByRole('heading', { name: 'Konto' }).waitFor();
  assert.equal(await page.getByRole('group', { name: 'Profil-Bereiche' }).getByRole('button', { name: 'Admin' }).count(), 0);
  assert.equal(await page.locator('.tab-dot').count(), 0);
  await page.context().close();
});

test('admin: open tasks are flagged; approve, reject with a reason the owner sees, re-check, trash and restore, ban, newsletter', async () => {
  const page = await open('boss@x.de', true);
  await setup(page);
  await page.getByRole('tab', { name: 'Lernen' }).click();
  await page.getByRole('tab', { name: 'Profil' }).click();
  await page.locator('.tab-dot').waitFor(); // 3 open tasks: a dot at the Profil tab
  await profilePart(page, 'Admin');
  const ad = page.getByRole('region', { name: 'Admin' });
  for (const label of ['Nutzer', 'Aktiv (7 Tage)', 'Offene Prüfungen', 'XP gesamt']) await ad.getByText(label, { exact: true }).waitFor();
  assert.equal(await ad.locator('.admin-tiles').getByText(/@/).count(), 0);

  const tabs = ad.getByRole('group', { name: 'Moderation' });
  const waiting = ad.locator('.acard', { hasText: 'Neuer Zettel' });
  await waiting.getByText('von Nele').waitFor();
  await waiting.getByRole('button', { name: 'Öffnen: Neuer Zettel' }).click(); // the admin sees the files before deciding
  await page.getByRole('dialog', { name: 'Neuer Zettel' }).getByRole('button', { name: 'Schließen' }).click();
  await waiting.getByRole('button', { name: 'Freigeben' }).click();
  await waiting.waitFor({ state: 'detached' });

  const second = ad.locator('.acard', { hasText: 'Zweiter Zettel' });
  await second.getByRole('button', { name: 'Ablehnen' }).click();
  const why = page.getByRole('dialog', { name: 'Ablehnen' });
  const send = why.getByRole('button', { name: 'Ablehnen', exact: true });
  assert.equal(await send.isDisabled(), true); // a reason is required
  await why.getByRole('radio', { name: 'Namen oder Gesichter' }).check();
  await send.click();
  await second.waitFor({ state: 'detached' });
  const ownerSees = await asUser(page, 'neu@x.de', async s => (await s.myEntries()).map(e => [e.title, e.status, e.rejectReason]).sort());
  assert.deepEqual(ownerSees, [['Neuer Zettel', 'visible', null], ['Zweiter Zettel', 'rejected', 'Namen oder Gesichter']]);

  await tabs.getByRole('button', { name: /Erneut prüfen/ }).click();
  const hidden = ad.locator('.acard', { hasText: 'Blöder Zettel' });
  await hidden.getByText('3 Meldungen: Beleidigend').waitFor();
  await hidden.getByRole('button', { name: 'Sperren' }).click();
  await page.getByRole('dialog', { name: 'Person sperren?' }).getByRole('button', { name: 'Sperren', exact: true }).click();
  assert.equal(await asUser(page, 'troll@x.de', async s => (await s.getProfile()).banned), true);
  await hidden.getByRole('button', { name: 'Entfernen' }).click();
  await page.getByRole('dialog', { name: 'Entfernen' }).getByRole('radio', { name: 'Kein Lernmaterial' }).check();
  await page.getByRole('dialog', { name: 'Entfernen' }).getByRole('button', { name: 'Entfernen', exact: true }).click();
  await hidden.waitFor({ state: 'detached' });
  await tabs.getByRole('button', { name: /Papierkorb/ }).click();
  const trashed = ad.locator('.acard', { hasText: 'Blöder Zettel' });
  await trashed.getByRole('button', { name: 'Wiederherstellen' }).click();
  await trashed.waitFor({ state: 'detached' });
  // it was not live before (re-check), so it comes back to "Ausstehend", not straight into the Börse
  await tabs.getByRole('button', { name: /Ausstehend/ }).click();
  await ad.locator('.acard', { hasText: 'Blöder Zettel' }).waitFor();

  await ad.getByRole('button', { name: 'Newsletter-Liste kopieren' }).click();
  await page.getByText('1 Adresse kopiert').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'neu@x.de');
  await page.context().close();
});

test('admin: moderation setting, fixing the classes of an entry, emptying the trash', async () => {
  const page = await open('boss@x.de', true);
  const { otherId } = await setup(page);
  await profilePart(page, 'Admin');
  const ad = page.getByRole('region', { name: 'Admin' });
  const card = ad.locator('.acard', { hasText: 'Zweiter Zettel' });
  await card.getByRole('button', { name: 'Klassen' }).click();
  const fix = page.getByRole('dialog', { name: 'Klassen ändern' });
  await fix.getByRole('button', { name: 'Fachabi Gesundheit & Soziales 12' }).click();
  await fix.getByRole('button', { name: 'Speichern' }).click();
  await card.getByText('Fachabi Gesundheit & Soziales 12').waitFor();
  const mod = ad.getByRole('group', { name: 'Neue Uploads' });
  await mod.getByRole('radio', { name: /Alle sofort zeigen/ }).check();
  await ad.getByRole('button', { name: 'Einstellung speichern' }).click();
  await page.getByText('Moderation gespeichert').waitFor();
  const status = await asUser(page, 'neu2@x.de', async s => {
    const jpg = () => new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' });
    return (await s.uploadEntry({ title: 'Sofort', subjectId: 'mathe', category: 'lernzettel', cohorts: [], images: [jpg()], thumb: jpg() })).status;
  });
  assert.equal(status, 'visible');
  await page.evaluate(async id => { await window.__PAUKBAR_TEST__.server.adminModerate(id, 'remove', 'Doppelt'); }, otherId);
  await ad.getByRole('button', { name: 'Neu laden' }).click();
  await ad.getByRole('button', { name: 'Papierkorb leeren' }).click();
  await page.getByRole('dialog', { name: 'Papierkorb leeren?' }).getByRole('button', { name: 'Ja, leeren' }).click();
  await page.getByText('1 Eintrag endgültig gelöscht').waitFor();
  await until(page, async () => (await window.__PAUKBAR_TEST__.server.adminQueue('trash')).length === 0);
  await page.context().close();
});
