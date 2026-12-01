import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, until } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function signedIn(name = 'Alex') {
  const page = await newPhone(browser, 'iPhone 13', { permissions: ['clipboard-read', 'clipboard-write'] });
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page, { name });
  await until(page, async () => !!(await window.__PAUKBAR_TEST__.server.getState())?.state?.profile?.onboarded);
  return page;
}
const tabs = page => page.locator('.tabbar [role=tab]').allInnerTexts();

test('Klasse tab sits in the middle; found, joined and left on the server', async () => {
  const page = await signedIn('Noel');
  assert.deepEqual((await tabs(page)).map(t => t.trim()), ['Lernen', 'Planer', 'Klasse', 'Zettel', 'Profil']);
  assert.equal(await page.getByRole('tab', { name: 'Profil' }).count(), 1);
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByRole('heading', { name: 'Klasse gründen' }).waitFor();
  await page.getByLabel('Name der Klasse').fill('FOW12');
  await page.getByRole('button', { name: 'Klasse gründen' }).click();
  const code = (await page.locator('.class-code').innerText()).trim();
  assert.match(code, /^FOW12-[A-HJKMNP-Z2-9]{3}$/);
  await page.getByRole('button', { name: 'Einladung kopieren' }).click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), new RegExp(code));
  await page.getByText('Quiz-Duelle kommen bald').waitFor();
  const rank = page.locator('.rank-row');
  await rank.filter({ hasText: 'Noel (du)' }).waitFor();

  // a classmate joins with the code (fake server, second account)
  await page.evaluate(async c => { const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email; await s._as('hermine@x.de'); await s.putState({ profile: { name: 'Hermine' }, log: {} }, { force: true }); await s.joinClass(c); await s._as(me); }, code);
  await page.getByRole('tab', { name: 'Lernen' }).click();
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await rank.filter({ hasText: 'Hermine' }).waitFor();

  await page.getByRole('button', { name: 'Klasse verlassen' }).click();
  await page.getByRole('dialog', { name: 'Klasse verlassen?' }).getByRole('button', { name: 'Ja, verlassen' }).click();
  await page.getByRole('heading', { name: 'Mit Code beitreten' }).waitFor();
  await page.context().close();
});

test('joining: wrong code gives a clear message; a real code works', async () => {
  const page = await signedIn();
  const code = await page.evaluate(async () => { const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email; await s._as('boss@x.de'); const c = await s.createClass('FOW12'); await s._as(me); return c.code; });
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByLabel('Klassen-Code').fill('NOPE-123');
  await page.getByRole('button', { name: 'Beitreten' }).click();
  await page.getByText('Diesen Code gibt es nicht').waitFor();
  await page.getByLabel('Klassen-Code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Beitreten' }).click();
  assert.equal((await page.locator('.class-code').innerText()).trim(), code);
  await page.context().close();
});

test('offline: the Klasse tab says so instead of breaking', async () => {
  const page = await signedIn();
  await page.evaluate(() => { window.__PAUKBAR_TEST__.server._offline = true; });
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByText('Keine Verbindung – Klasse gerade nicht erreichbar').waitFor();
  await page.getByRole('button', { name: 'Nochmal versuchen' }).waitFor();
  await page.context().close();
});

test('without a server (Claude): the tab offers the code-based class', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByRole('button', { name: 'Klasse per Code öffnen' }).click();
  await page.getByRole('dialog', { name: 'Meine Klasse' }).waitFor();
  await page.context().close();
});
