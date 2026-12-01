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
  await page.locator('.station').nth(0).click();
  await page.getByRole('button', { name: /^Lernzettel lesen$/ }).click();
  for (const h of ['Auf einen Blick', 'Das musst du können', 'Beispiel mit Lösung', 'Prüfungsfallen', 'Check vor der Prüfung']) await page.getByRole('heading', { name: h }).waitFor();
  assert.equal(await page.locator('.blurred').count(), 0);
  assert.equal(await page.getByRole('button', { name: /Premium/ }).count(), 0);
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await page.getByRole('button', { name: 'Gespeichert' }).waitFor();
  await page.getByText('Prototyp – Inhalte ohne Gewähr').waitFor();
  await page.context().close();
});
