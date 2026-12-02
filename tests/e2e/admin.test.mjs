import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, profilePart } from './helpers.mjs';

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
// Other people: one note waiting, one hidden after reports, newsletter consent for one of them.
const setup = page => page.evaluate(async () => {
  const s = window.__PAUKBAR_TEST__.server;
  const me = (await s.currentUser()).email;
  const blob = () => new Blob(['x'], { type: 'image/jpeg' });
  await s._as('neu@x.de'); await s.setNewsletter(true);
  const wait = await s.uploadZettel({ title: 'Neuer Zettel', subjectId: 'mathe', blob: blob() });
  await s._as('troll@x.de');
  const bad = await s.uploadZettel({ title: 'Blöder Zettel', subjectId: 'lg2', blob: blob() });
  await s._as(me); await s.adminSetStatus(bad.id, 'visible');
  for (const r of ['r1@x.de', 'r2@x.de', 'r3@x.de']) { await s._as(r); await s.reportZettel(bad.id); }
  await s._as(me);
  return { waitId: wait.id, badId: bad.id };
});

test('no admin area for normal users', async () => {
  const page = await open('alex@example.de', false);
  await page.getByRole('heading', { name: 'Konto' }).waitFor();
  assert.equal(await page.getByRole('group', { name: 'Profil-Bereiche' }).getByRole('button', { name: 'Admin' }).count(), 0);
  await page.context().close();
});

test('admin: numbers only, approve, show again, delete, ban, newsletter list', async () => {
  const page = await open('boss@x.de', true);
  await setup(page);
  await profilePart(page, 'Admin');
  const ad = page.getByRole('region', { name: 'Admin' });
  for (const label of ['Nutzer', 'Aktiv (7 Tage)', 'XP gesamt', 'Quizze gesamt']) await ad.getByText(label, { exact: true }).waitFor();
  assert.equal(await ad.locator('.admin-tiles').getByText(/@/).count(), 0);

  const waiting = ad.locator('.acard', { hasText: 'Neuer Zettel' });
  await waiting.getByRole('button', { name: 'Öffnen: Neuer Zettel' }).click(); // the admin sees all pages before approving
  await page.getByRole('dialog', { name: 'Neuer Zettel' }).getByRole('button', { name: 'Schließen' }).click();
  await waiting.getByRole('button', { name: 'Freigeben' }).click();
  await waiting.waitFor({ state: 'detached' });
  assert.ok(await page.evaluate(async () => (await window.__PAUKBAR_TEST__.server.listZettel()).some(z => z.title === 'Neuer Zettel' && z.status === 'visible')));

  const hidden = ad.locator('.acard', { hasText: 'Blöder Zettel' });
  await hidden.getByText('3 Meldungen').waitFor();
  await hidden.getByRole('button', { name: 'Sperren' }).click();
  await page.getByRole('dialog', { name: 'Person sperren?' }).getByRole('button', { name: 'Sperren', exact: true }).click();
  assert.ok(await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email;
    await s._as('troll@x.de'); const banned = (await s.getProfile()).banned; await s._as(me); return banned;
  }));
  await hidden.getByRole('button', { name: 'Löschen' }).click();
  await page.getByRole('dialog', { name: 'Zettel löschen?' }).getByRole('button', { name: 'Ja, löschen' }).click();
  await hidden.waitFor({ state: 'detached' });

  await ad.getByRole('button', { name: 'Newsletter-Liste kopieren' }).click();
  await page.getByText('1 Adresse kopiert').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'neu@x.de');
  await page.context().close();
});

test('admin: a hidden note can be shown again', async () => {
  const page = await open('boss@x.de', true);
  await setup(page);
  await profilePart(page, 'Admin');
  const hidden = page.getByRole('region', { name: 'Admin' }).locator('.acard', { hasText: 'Blöder Zettel' });
  await hidden.getByRole('button', { name: 'Wieder zeigen' }).click();
  await hidden.waitFor({ state: 'detached' });
  assert.ok(await page.evaluate(async () => (await window.__PAUKBAR_TEST__.server.listZettel()).some(z => z.title === 'Blöder Zettel')));
  await page.context().close();
});
