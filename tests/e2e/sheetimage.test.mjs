import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Lernzettel downloads as an A4 PNG', async () => {
  const page = await newPhone(browser, 'iPhone 13', { acceptDownloads: true });
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.topic-card').nth(0).click();
  await page.getByRole('button', { name: /^Lernzettel ansehen$/ }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als Bild speichern' }).click()]);
  assert.match(dl.suggestedFilename(), /^Paukbar-Lernzettel-.+\.png$/);
  const buf = readFileSync(await dl.path());
  assert.equal(buf.subarray(1, 4).toString(), 'PNG');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  assert.equal(w, 1240);
  assert.ok(h >= 1754, `height ${h}`);
  assert.ok(buf.length > 40000);
  await page.context().close();
});
