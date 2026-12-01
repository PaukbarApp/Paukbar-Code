import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';
import { defaultState } from '../../src/state/schema.js';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

const url = (extra = '') => `${server.url}&fakeServer=1${extra}`;
const phoneState = xp => { const s = defaultState(); s.profile = { ...s.profile, onboarded: true, name: 'Alex', subjects: ['mathe'], degree: 'fachabi', track: 'wirtschaft', bundesland: 'Niedersachsen', grade: 12 }; s.xp = xp; s.tourDone = true; return s; };
async function seed(page, state, extra = {}) {
  await page.addInitScript(([s, x]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('paukbar:v1', s);
    for (const [k, v] of Object.entries(x)) localStorage.setItem(k, v);
  }, [JSON.stringify(state), extra]);
}
async function login(page, email = 'alex@example.de', code = '123456') {
  const dlg = page.getByRole('dialog', { name: 'Anmelden' });
  await dlg.getByLabel('E-Mail').fill(email);
  await dlg.getByRole('button', { name: 'Code senden' }).click();
  await dlg.getByLabel('6-stelliger Code').fill(code);
  await dlg.getByRole('button', { name: 'Anmelden', exact: true }).click();
}

test('login: wrong code shows a clear message, resend is offered, email stays', async () => {
  const page = await newPhone(browser);
  await page.goto(url());
  const dlg = page.getByRole('dialog', { name: 'Anmelden' });
  assert.equal(await dlg.getByRole('checkbox', { name: /News und Infos/ }).isChecked(), false);
  await login(page, 'alex@example.de', '000000');
  await dlg.getByText('Der Code stimmt nicht').waitFor();
  await dlg.getByRole('button', { name: 'Code neu senden' }).waitFor();
  await dlg.getByRole('button', { name: 'Andere E-Mail' }).click();
  assert.equal(await dlg.getByLabel('E-Mail').inputValue(), 'alex@example.de');
  await page.context().close();
});

test('login without the newsletter tick works and leads to onboarding', async () => {
  const page = await newPhone(browser);
  await page.goto(url());
  await login(page);
  await finishOnboarding(page);
  await page.getByRole('heading', { name: 'Hallo Alex!' }).waitFor();
  const prof = await page.evaluate(() => window.__PAUKBAR_TEST__.server.getProfile());
  assert.equal(prof.newsletter, false);
  await page.context().close();
});

test('newsletter tick is saved on the account', async () => {
  const page = await newPhone(browser);
  await page.goto(url());
  await page.getByRole('dialog', { name: 'Anmelden' }).getByRole('checkbox', { name: /News und Infos/ }).check();
  await login(page);
  await finishOnboarding(page);
  assert.equal((await page.evaluate(() => window.__PAUKBAR_TEST__.server.getProfile())).newsletter, true);
  await page.context().close();
});

test('phone state is kept and uploaded when the account is empty', async () => {
  const page = await newPhone(browser);
  await seed(page, phoneState(30));
  await page.goto(url());
  await login(page);
  await page.getByRole('heading', { name: 'Hallo Alex!' }).waitFor();
  await page.waitForFunction(async () => (await window.__PAUKBAR_TEST__.server.getState())?.state?.xp === 30);
  await page.context().close();
});

test('phone and account both have progress: the user chooses', async () => {
  const page = await newPhone(browser);
  await seed(page, phoneState(30));
  await page.goto(url('&fakeRemoteXp=99'));
  await login(page);
  const ask = page.getByRole('dialog', { name: 'Welchen Stand behalten?' });
  await ask.getByRole('button', { name: /Stand vom Konto/ }).click();
  await page.getByRole('heading', { name: /^Hallo/ }).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('paukbar:v1')).xp), 99);
  await page.context().close();
});

test('server offline at start with a saved login: app opens from the phone copy', async () => {
  const page = await newPhone(browser);
  await seed(page, phoneState(30), { 'paukbar:account': 'u1' });
  await page.goto(url('&fakeOffline=1&fakeUser=alex@example.de'));
  await page.getByRole('heading', { name: 'Hallo Alex!' }).waitFor({ timeout: 12000 });
  await page.getByText('Offline – wird später gespeichert').waitFor();
  await page.context().close();
});

test('privacy notice is reachable from the login', async () => {
  const page = await newPhone(browser);
  await page.goto(url());
  await page.getByRole('dialog', { name: 'Anmelden' }).getByRole('button', { name: 'Datenschutz' }).click();
  const p = page.getByRole('dialog', { name: 'Datenschutz' });
  await p.getByText(/Frankfurt/).first().waitFor();
  await p.getByText(/paukbar\.feedback@gmail\.com/).first().waitFor();
  await page.context().close();
});
