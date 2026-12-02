import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Lernzettel are free and complete; no paywall anywhere', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.topic-card').nth(0).click();
  await page.getByRole('button', { name: /^Lernzettel ansehen$/ }).click();
  // the Lernzettel is a bundle of 4 pictures to swipe through
  await page.getByRole('heading', { name: 'Auf einen Blick' }).waitFor();
  assert.equal(await page.locator('.zv-track img').count(), 4);
  assert.equal(await page.locator('.blurred').count(), 0);
  assert.equal(await page.getByRole('button', { name: /Premium/ }).count(), 0);
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await page.getByRole('button', { name: 'Gespeichert' }).waitFor();
  await page.context().close();
});

test('station sheet offers the Lernzettel before the quiz, in notebook style', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.topic-card').nth(0).click();
  const buttons = await page.getByRole('dialog').getByRole('button').allInnerTexts();
  const iZ = buttons.findIndex(b => /Lernzettel ansehen/.test(b)), iQ = buttons.findIndex(b => /Quiz starten/.test(b));
  assert.ok(iZ >= 0 && iQ > iZ, buttons.join(' | '));
  await page.getByRole('button', { name: /^Lernzettel ansehen$/ }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.zv-track img')].filter(i => i.complete && i.naturalWidth > 0).length === 4);
  await page.getByRole('button', { name: 'Nächste Seite' }).click();
  await page.getByRole('heading', { name: 'Das musst du können' }).waitFor();
  await page.context().close();
});
