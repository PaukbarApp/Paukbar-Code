import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Zettel library: search, open, save, own photo upload (downscaled), delete', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Zettel' }).click();
  const total = await page.evaluate(() => ['mathe', 'deutsch', 'englisch', 'lg4', 'lg2', 'lg5', 'lg1', 'politik', 'religion', 'biologie'].reduce((n, id) => n + window.__PAUKBAR_TEST__.getSubject(id).topics.length, 0));
  assert.equal(await page.locator('.zcard').count(), total);
  await page.getByLabel('Lernzettel suchen').fill('Polynomdivision');
  assert.equal(await page.locator('.zcard').count(), 1);
  await page.locator('.zcard').first().click();
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('button', { name: 'Gespeichert', exact: true }).click();
  assert.equal(await page.locator('.zcard').count(), 1);

  await page.getByRole('button', { name: 'Eigene', exact: true }).click();
  await page.getByRole('button', { name: 'Eigenen Zettel hochladen' }).click();
  const dlg = page.getByRole('dialog', { name: 'Eigener Zettel' });
  await dlg.getByLabel('Titel').fill('Mitschrift Polynomdivision');
  const b64 = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const g = c.getContext('2d'); for (let i = 0; i < 400; i++) { g.fillStyle = `hsl(${i},70%,50%)`; g.fillRect((i * 97) % 4000, (i * 53) % 3000, 300, 200); } return c.toDataURL('image/png').split(',')[1]; });
  await dlg.locator('input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  await dlg.locator('img.preview').waitFor();
  await dlg.getByRole('button', { name: 'Speichern' }).click();
  const own = page.locator('.own-card', { hasText: 'Mitschrift Polynomdivision' });
  await own.waitFor();
  const len = await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('paukbar:thumb:')); return localStorage.getItem(k).length; });
  assert.ok(len < 270000, `thumb ${len}`);
  await own.getByRole('button', { name: 'Löschen' }).click();
  await page.getByRole('button', { name: 'Ja, löschen' }).click();
  assert.equal(await page.locator('.own-card').count(), 0);
  await page.context().close();
});
