import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });
const siteUrl = () => server.url.replace('preview.html?test=1', 'site/index.html');

test('website: no banner while the online version is the same', async () => {
  const page = await newPhone(browser);
  const checked = page.waitForResponse(r => r.url().endsWith('/site/index.html') && r.request().resourceType() === 'fetch');
  await page.goto(siteUrl());
  await finishOnboarding(page);
  await checked;
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.update-bar').count(), 0);
  await page.context().close();
});

test('website: banner offers the new version when a newer build is online', async () => {
  const page = await newPhone(browser);
  const html = readFileSync('dist/site/index.html', 'utf8');
  assert.match(html, /<meta name="paukbar-build" content="[0-9a-f]{10}">/);
  await page.route('**/site/index.html', r => r.request().resourceType() === 'fetch'
    ? r.fulfill({ contentType: 'text/html', body: html.replace(/(paukbar-build" content=")[^"]+/, '$1neuer000') })
    : r.continue());
  await page.goto(siteUrl());
  await finishOnboarding(page);
  await page.locator('.update-bar', { hasText: 'Neue Version' }).waitFor();
  await page.getByRole('button', { name: 'Aktualisieren' }).waitFor();
  await page.context().close();
});

test('website: WhatsApp/link preview tags point at the preview image', async () => {
  const html = readFileSync('dist/site/index.html', 'utf8');
  for (const tag of ['og:title', 'og:description', 'og:url', 'og:type']) assert.match(html, new RegExp(`property="${tag}" content="[^"]+"`), tag);
  assert.match(html, /property="og:image" content="https:\/\/paukbarapp\.github\.io\/og-image\.png"/);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  const png = readFileSync('dist/site/og-image.png');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.ok(png.length < 300 * 1024, 'WhatsApp needs a small image');
});
