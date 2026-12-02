import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, openTopic, noSideScroll } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Börse: every topic of the chosen subject as a Paukbar bundle to swipe through', async () => {
  const page = await newPhone(browser);
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page, { name: 'Noel' });
  await page.getByRole('tab', { name: 'Zettel' }).click();
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Börse' }).click();
  await page.getByText(/Wähl ein Fach/).waitFor();
  await page.locator('.subject-chip', { hasText: 'Mathe' }).click();
  const official = page.locator('.bcard.official');
  await official.first().waitFor();
  assert.equal(await official.count(), await page.evaluate(() => window.__PAUKBAR_TEST__.getSubject('mathe').topics.length));
  await official.first().getByText('4 Seiten').waitFor();
  await official.first().getByRole('button', { name: /^Öffnen: / }).click();
  const view = page.getByRole('dialog', { name: /Polynomdivision|Quadratische|Ganzrationale/ });
  await view.getByText('1/4').waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('.zv-track img')].filter(i => i.complete && i.naturalWidth > 0).length === 4);
  await view.getByRole('button', { name: 'Nächste Seite' }).click();
  await view.getByText('2/4').waitFor();
  await view.getByRole('button', { name: 'Bilder teilen' }).waitFor();
  assert.ok(await noSideScroll(page));
  await page.context().close();
});

test('Lernzettel: opening it shows the bundle right away (no long page any more)', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await openTopic(page, 'Mathe', 0);
  await page.getByRole('button', { name: 'Lernzettel ansehen' }).click();
  assert.equal(await page.locator('.paper').count(), 0);
  await page.locator('.zv-track img').nth(3).waitFor({ state: 'attached' });
  await page.getByText('1/4').waitFor();
  await page.context().close();
});
