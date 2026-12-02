import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Lernzettel pictures can be saved (4 JPEG pages)', async () => {
  const page = await newPhone(browser, 'iPhone 13', { acceptDownloads: true });
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.topic-card').nth(0).click();
  await page.getByRole('button', { name: /^Lernzettel ansehen$/ }).click();
  await page.locator('.zv-track img').nth(3).waitFor({ state: 'attached' });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Bilder teilen' }).click()]);
  assert.match(dl.suggestedFilename(), /-1\.jpg$/);
  const buf = readFileSync(await dl.path());
  assert.equal(buf[0], 0xff); assert.equal(buf[1], 0xd8); // JPEG
  assert.ok(buf.length > 20000);
  await page.context().close();
});
