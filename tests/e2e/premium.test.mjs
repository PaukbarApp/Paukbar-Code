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
  for (const h of ['Auf einen Blick', 'Das musst du können', 'Beispiel mit Lösung', 'Prüfungsfallen', 'Check vor der Prüfung']) await page.getByRole('heading', { name: h }).waitFor();
  assert.equal(await page.locator('.blurred').count(), 0);
  assert.equal(await page.getByRole('button', { name: /Premium/ }).count(), 0);
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await page.getByRole('button', { name: 'Gespeichert' }).waitFor();
  await page.getByText('Prototyp – Inhalte ohne Gewähr').waitFor();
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
  await page.locator('.paper .hand-title').waitFor();
  assert.ok(await page.locator('.paper .sticky').count() >= 1);
  assert.ok(await page.locator('.paper strong').count() >= 1);
  await page.context().close();
});
