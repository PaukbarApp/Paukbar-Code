import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, profilePart } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('app tour runs once after onboarding and can be restarted from the profile', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page, { keepTour: true });
  const tour = page.getByRole('dialog', { name: 'App-Tour' });
  await tour.getByText('Kurze Tour').waitFor();
  const seen = [];
  for (let i = 0; i < 12; i++) {
    seen.push(await tour.locator('.tour-text').innerText());
    const next = tour.getByRole('button', { name: /^(Weiter|Los geht's)$/ });
    const label = await next.innerText();
    await next.click();
    if (label === "Los geht's") break;
  }
  assert.ok(seen.length >= 6, `steps: ${seen.length}`);
  assert.ok(seen.some(t => /Lernzettel/.test(t)) && seen.some(t => /Profil/.test(t)));
  assert.equal(await tour.count(), 0);
  await page.reload();
  await page.getByRole('heading', { name: /Hallo Alex/ }).waitFor();
  assert.equal(await page.getByRole('dialog', { name: 'App-Tour' }).count(), 0);
  await page.getByRole('tab', { name: 'Profil' }).click();
  await profilePart(page, 'Profil');
  await page.getByRole('button', { name: 'App-Tour ansehen' }).click();
  await page.getByRole('dialog', { name: 'App-Tour' }).getByText('Kurze Tour').waitFor();
  await page.getByRole('dialog', { name: 'App-Tour' }).getByRole('button', { name: 'Überspringen' }).click();
  assert.equal(await page.getByRole('dialog', { name: 'App-Tour' }).count(), 0);
  await page.context().close();
});
