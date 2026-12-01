import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, openTopic, profilePart } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('back gesture closes the top layer instead of leaving the app', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  const thema = page.getByRole('dialog', { name: /^Thema:/ });
  await openTopic(page, 'LG 4', 0);
  await thema.getByRole('button', { name: 'Lernzettel ansehen' }).click();
  await page.getByRole('heading', { name: 'Auf einen Blick' }).waitFor();
  await page.goBack();
  await page.getByRole('heading', { name: 'Auf einen Blick' }).waitFor({ state: 'detached' });
  await thema.waitFor();
  await page.goBack();
  await thema.waitFor({ state: 'detached' });
  await page.getByRole('heading', { name: /Hallo Alex/ }).waitFor();
  assert.match(page.url(), /preview\.html/);

  await openTopic(page, null, 1);
  await thema.getByRole('button', { name: 'Zurück zur Themenliste' }).click();
  await thema.waitFor({ state: 'detached' });
  await openTopic(page, null, 2);
  await page.goBack();
  await thema.waitFor({ state: 'detached' });
  await page.getByRole('heading', { name: /Hallo Alex/ }).waitFor();

  await page.getByRole('tab', { name: 'Profil' }).click();
  await page.getByRole('button', { name: 'Notenrechner' }).click();
  await page.getByRole('dialog', { name: 'Notenrechner' }).waitFor();
  await page.goBack();
  await page.getByRole('dialog', { name: 'Notenrechner' }).waitFor({ state: 'detached' });
  await page.getByRole('heading', { name: 'Abzeichen' }).waitFor();
  await page.context().close();
});

test('Lerntimer keeps running in the background with a mini display', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('button', { name: 'Lerntimer' }).click();
  const tm = page.getByRole('dialog', { name: 'Lerntimer' });
  await tm.getByRole('button', { name: 'Start', exact: true }).click();
  await tm.getByRole('button', { name: 'Schließen' }).click();
  const mini = page.locator('.timer-mini');
  await mini.waitFor();
  assert.match(await mini.innerText(), /2[45]:\d\d/);
  await page.getByRole('tab', { name: 'Planer' }).click();
  await mini.waitFor();
  await mini.click();
  await tm.getByRole('button', { name: 'Pause', exact: true }).click();
  await tm.getByRole('button', { name: 'Schließen' }).click();
  assert.equal(await page.locator('.timer-mini').count(), 0);
  await page.context().close();
});

test('website shows the home screen tip outside the app', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Profil' }).click();
  await profilePart(page, 'Profil');
  await page.getByText('Zum Home-Bildschirm').first().waitFor();
  await page.context().close();
});
