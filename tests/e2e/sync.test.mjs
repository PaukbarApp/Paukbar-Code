import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, until, profilePart } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function signedIn() {
  const page = await newPhone(browser);
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page);
  await page.getByRole('heading', { name: 'Hallo Alex!' }).waitFor();
  await until(page, async () => !!(await window.__PAUKBAR_TEST__.server.getState())?.state?.profile?.onboarded);
  return page;
}
const rename = async (page, name) => {
  await page.getByRole('tab', { name: 'Profil' }).click();
  await profilePart(page, 'Profil');
  await page.getByRole('button', { name: 'Profil bearbeiten' }).click();
  await page.getByLabel('Vorname oder Spitzname').fill(name);
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
};

test('another device saved in between: the user is asked, nothing is overwritten silently', async () => {
  const page = await signedIn();
  await page.evaluate(async () => { // the laptop saves a newer state
    const s = window.__PAUKBAR_TEST__.server;
    const cur = (await s.getState()).state;
    await s.putState({ ...cur, profile: { ...cur.profile, name: 'Laptop' } }, { force: true });
  });
  await rename(page, 'Handy');
  const ask = page.getByRole('dialog', { name: 'Welchen Stand behalten?' });
  await ask.waitFor();
  assert.equal((await page.evaluate(async () => (await window.__PAUKBAR_TEST__.server.getState()).state.profile.name)), 'Laptop');
  await ask.getByRole('button', { name: /Stand vom anderen Gerät/ }).click();
  await ask.waitFor({ state: 'detached' });
  await page.getByRole('heading', { name: 'Laptop' }).waitFor();
  await page.context().close();
});

test('first login on a phone without connection: retry screen, nothing is decided yet', async () => {
  const page = await newPhone(browser);
  await page.goto(`${server.url}&fakeServer=1`);
  await page.evaluate(() => {
    const s = window.__PAUKBAR_TEST__.server; const real = s.getState;
    window.__restore = () => { s.getState = real; };
    s.getState = async () => { throw Object.assign(new Error('offline'), { code: 'offline' }); };
  });
  await loginFake(page);
  await page.getByRole('button', { name: 'Nochmal versuchen' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('paukbar:account')), null);
  await page.evaluate(() => window.__restore());
  await page.getByRole('button', { name: 'Nochmal versuchen' }).click();
  await page.getByRole('button', { name: "Los geht's" }).waitFor();
  await page.context().close();
});

test('Abmelden with unsaved progress asks first', async () => {
  const page = await signedIn();
  await page.evaluate(() => { window.__PAUKBAR_TEST__.server._offline = true; });
  await rename(page, 'Offline-Alex');
  await page.getByText('Offline – wird später gespeichert').first().waitFor();
  await page.getByRole('button', { name: 'Abmelden' }).click();
  const warn = page.getByRole('dialog', { name: 'Noch nicht gespeichert' });
  await warn.getByRole('button', { name: 'Trotzdem abmelden' }).waitFor();
  await warn.getByRole('button', { name: 'Abbrechen' }).click();
  assert.equal(await page.getByRole('dialog', { name: 'Anmelden' }).count(), 0);
  await page.context().close();
});

test('a server error is not shown as "no connection"', async () => {
  const page = await newPhone(browser);
  await page.goto(`${server.url}&fakeServer=1`);
  await page.evaluate(() => { window.__PAUKBAR_TEST__.server.sendCode = async () => { throw Object.assign(new Error('server'), { code: 'server' }); }; });
  const dlg = page.getByRole('dialog', { name: 'Anmelden' });
  await dlg.getByLabel('E-Mail').fill('alex@example.de');
  await dlg.getByRole('button', { name: 'Code senden' }).click();
  await dlg.getByText(/Der Server hat einen Fehler gemeldet/).waitFor();
  await page.context().close();
});
