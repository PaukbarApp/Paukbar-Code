import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, until, profilePart } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function signedInProfile() {
  const page = await newPhone(browser);
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Profil' }).click();
  await profilePart(page, 'Profil');
  return page;
}

test('Konto card: e-mail, newsletter switch, no file backup needed', async () => {
  const page = await signedInProfile();
  const card = page.locator('.card', { has: page.getByRole('heading', { name: 'Konto' }) });
  await card.getByText('alex@example.de').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Fortschritt sichern' }).count(), 0);
  const box = card.getByRole('checkbox', { name: /News per Mail/ });
  assert.equal(await box.isChecked(), false);
  await box.check();
  await until(page, async () => (await window.__PAUKBAR_TEST__.server.getProfile()).newsletter === true);
  await page.context().close();
});

test('Abmelden clears the phone and shows the login again', async () => {
  const page = await signedInProfile();
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await page.getByRole('dialog', { name: 'Anmelden' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('paukbar:v1')), null);
  await page.context().close();
});

test('Konto löschen asks first, deletes the account and the phone copy', async () => {
  const page = await signedInProfile();
  await page.evaluate(() => {
    const s = window.__PAUKBAR_TEST__.server;
    const del = s.deleteAccount;
    s.deleteAccount = async () => { sessionStorage.setItem('deleted', '1'); return del(); };
  });
  await page.getByRole('button', { name: 'Konto löschen' }).click();
  await page.getByRole('dialog', { name: 'Konto löschen?' }).getByRole('button', { name: 'Ja, endgültig löschen' }).click();
  await page.getByRole('dialog', { name: 'Anmelden' }).waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('deleted')), '1');
  assert.equal(await page.evaluate(() => localStorage.getItem('paukbar:v1')), null);
  await page.context().close();
});
