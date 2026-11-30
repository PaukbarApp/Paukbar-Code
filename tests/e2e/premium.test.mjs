import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Lernzettel preview, paywall, simulated premium unlock', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.station').nth(0).click();
  await page.getByRole('button', { name: /Lernzettel lesen/ }).click();
  await page.getByRole('heading', { name: 'Auf einen Blick' }).waitFor();
  assert.equal(await page.locator('.blurred').count(), 1);
  await page.getByRole('button', { name: 'Mit Premium freischalten' }).click();
  const dialog = page.getByRole('dialog', { name: 'Paukbar Premium' });
  await dialog.getByText('4,99 €').waitFor();
  await dialog.getByText('Prototyp – es wird kein echtes Geld abgebucht').waitFor();
  await dialog.getByRole('button', { name: 'Premium holen (Test)' }).click();
  await page.getByRole('heading', { name: 'Das musst du können' }).waitFor();
  for (const h of ['Beispiel mit Lösung', 'Prüfungsfallen', 'Check vor der Prüfung']) await page.getByRole('heading', { name: h }).waitFor();
  assert.equal(await page.locator('.blurred').count(), 0);
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('button', { name: 'Gespeichert' }).waitFor();
  await page.getByText('Prototyp – Inhalte ohne Gewähr').waitFor();
  await page.context().close();
});
