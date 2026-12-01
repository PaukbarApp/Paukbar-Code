import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, noSideScroll, until } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function profile() {
  const page = await newPhone(browser, 'iPhone 13');
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Profil' }).click();
  return page;
}
const sub = (page, name) => page.getByRole('group', { name: 'Profil-Bereiche' }).getByRole('button', { name, exact: true });

test('profile has sub-tabs: a clear dashboard first, settings and support apart', async () => {
  const page = await profile();
  assert.deepEqual(await page.getByRole('group', { name: 'Profil-Bereiche' }).getByRole('button').allInnerTexts(), ['Dashboard', 'Profil', 'Support']);
  for (const h of ['Pauk-Pass', 'Noten', 'Diese Woche', 'Lernkalender', 'Fortschritt', 'Abzeichen']) await page.getByRole('heading', { name: h, exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Profil bearbeiten' }).count(), 0);
  assert.ok(await noSideScroll(page));
  await sub(page, 'Profil').click();
  await page.getByRole('button', { name: 'Profil bearbeiten' }).waitFor();
  await page.getByRole('button', { name: 'Aussehen ändern' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Lernkalender' }).count(), 0);
  await sub(page, 'Support').click();
  await page.getByRole('heading', { name: 'Paukbar unterstützen' }).waitFor();
  await page.getByRole('heading', { name: 'Nachricht schreiben' }).waitFor();
  assert.ok(await noSideScroll(page));
  await page.context().close();
});

test('avatar: free ones can be picked, locked ones show the level; the pass lists rewards', async () => {
  const page = await profile();
  await sub(page, 'Profil').click();
  await page.getByRole('button', { name: 'Aussehen ändern' }).click();
  const sheet = page.getByRole('dialog', { name: 'Aussehen' });
  await sheet.getByRole('button', { name: 'Cooler Blitzi', exact: true }).click();
  assert.equal(await sheet.getByRole('button', { name: 'Cooler Blitzi', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.equal(await sheet.getByRole('button', { name: /^Pinker Blitzi – gesperrt, Stufe 3$/ }).isDisabled(), true);
  await sheet.getByRole('button', { name: 'Fertig' }).click();
  await until(page, () => JSON.parse(localStorage.getItem('paukbar:v1') || 'null')?.profile?.look?.avatar === 'cool');
  await sub(page, 'Dashboard').click();
  await page.getByRole('button', { name: 'Pauk-Pass ansehen' }).click();
  const pass = page.getByRole('dialog', { name: 'Pauk-Pass' });
  await pass.getByText('Stufe').first().waitFor();
  await pass.locator('.pass-row', { hasText: 'Pinker Blitzi' }).getByText('🔒').waitFor();
  assert.ok(await noSideScroll(page));
  await page.context().close();
});

test('support: write a message right there', async () => {
  const page = await profile();
  await sub(page, 'Support').click();
  await page.getByRole('button', { name: 'Idee', exact: true }).click();
  await page.getByLabel('Deine Nachricht').fill('Bitte mehr Englisch!');
  await page.getByRole('button', { name: 'Nachricht fertig' }).click();
  assert.match(await page.getByLabel('Zum Weiterschicken').inputValue(), /Paukbar – Idee[\s\S]*Bitte mehr Englisch!/);
  await page.context().close();
});
