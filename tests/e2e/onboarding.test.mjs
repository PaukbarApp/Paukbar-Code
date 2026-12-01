import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, noSideScroll } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('onboarding leads to the Lernen tab and persists', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await page.getByRole('button', { name: "Los geht's" }).waitFor();
  assert.ok(await page.locator('svg.mascot').count() > 0);
  await finishOnboarding(page);
  await page.getByRole('heading', { name: /Hallo Alex/ }).waitFor();
  assert.equal(await page.getByRole('tab', { name: 'Lernen' }).getAttribute('aria-selected'), 'true');
  for (const t of ['Planer', 'Zettel', 'Profil']) assert.equal(await page.getByRole('tab', { name: t }).count(), 1);
  assert.match(await page.locator('.stats').innerText(), /0[\s\S]*0/);
  assert.match(await page.locator('.countdown').innerText(), /Fachabi in \d+ Tagen/);
  const chips = await page.locator('.subject-chip').allInnerTexts();
  assert.deepEqual(chips.map(s => s.trim()), ['Mathe', 'Deutsch', 'Englisch', 'Wirtschaftspolitik (LG 4)', 'Marketing (LG 2)', 'Informationsverarbeitung (LG 5)', 'Projekte (LG 1)', 'Politik', 'Religion', 'Bio']);
  assert.ok(await noSideScroll(page));
  await page.reload();
  await page.getByRole('heading', { name: /Hallo Alex/ }).waitFor();
  await page.context().close();
});

test('onboarding offers Allgemein only for Abi', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await page.getByRole('button', { name: "Los geht's" }).click();
  await page.getByLabel('Vorname oder Spitzname').fill('Kim');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('button', { name: /Fachabi/ }).click();
  assert.equal(await page.getByRole('button', { name: /Allgemein/ }).count(), 0);
  await page.getByRole('button', { name: /^Abi/ }).click();
  assert.equal(await page.getByRole('button', { name: /Allgemein/ }).count(), 1);
  await page.context().close();
});
