import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, profilePart } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('feedback form for bugs and ideas, support card without link stays quiet', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Profil' }).click();
  await profilePart(page, 'Support');
  await page.getByText('Paukbar ist gratis').waitFor();
  assert.equal(await page.getByRole('link', { name: /unterstützen/i }).count(), 0);
  await page.getByRole('button', { name: 'Idee', exact: true }).click();
  await page.getByLabel('Deine Nachricht').fill('Bitte Karteikarten <b>einbauen</b>');
  await page.getByRole('button', { name: 'Nachricht fertig' }).click();
  const out = page.getByLabel('Zum Weiterschicken');
  await out.waitFor();
  const v = await out.inputValue();
  assert.match(v, /Idee/);
  assert.match(v, /Karteikarten <b>einbauen<\/b>/);
  const mail = page.getByRole('link', { name: 'Per E-Mail senden' });
  assert.match(await mail.getAttribute('href'), /^mailto:paukbar\.feedback@gmail\.com\?subject=/);
  await page.getByText('paukbar.feedback@gmail.com').waitFor();
  await page.context().close();
});
