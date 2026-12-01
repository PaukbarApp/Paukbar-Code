import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium, startServer, newPhone, finishOnboarding, profilePart } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('profile shows data, edits persist, reset and restore work', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Profil' }).click();
  await profilePart(page, 'Profil');
  await page.getByRole('heading', { name: 'Alex' }).waitFor();
  assert.match(await page.locator('.profile-top').innerText(), /Muster-BBS[\s\S]*Klasse 12/);
  await page.getByText('Dein Fortschritt wird nur auf diesem Gerät gespeichert').waitFor();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Fortschritt sichern' }).click()]);
  assert.equal(dl.suggestedFilename(), 'paukbar-sicherung.json');

  await page.getByRole('button', { name: 'Profil bearbeiten' }).click();
  await page.getByLabel('Schule').fill('BBS Neu');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await page.reload();
  await page.getByRole('tab', { name: 'Profil' }).click();
  await profilePart(page, 'Profil');
  assert.match(await page.locator('.profile-top').innerText(), /BBS Neu/);

  assert.equal(await page.getByRole('button', { name: /Premium/ }).count(), 0);

  const backup = JSON.stringify({ app: 'paukbar', v: 1, exportedAt: 'x', state: { ...(await page.evaluate(() => JSON.parse(localStorage.getItem('paukbar:v1')))), xp: 555 } });
  const file = '/tmp/claude-0/-home-user/85c10ac0-f13e-5a2f-8e28-ef2380e0dca1/scratchpad/backup-test.json';
  writeFileSync(file, backup);
  await page.locator('input[type=file][data-restore]').setInputFiles(file);
  await page.getByText('Wiederhergestellt').waitFor();
  assert.match(await page.locator('.stats').innerText(), /555/);

  await page.getByRole('button', { name: 'Fortschritt zurücksetzen' }).click();
  await page.getByRole('button', { name: 'Ja, zurücksetzen' }).click();
  assert.match(await page.locator('.stats').innerText(), /^\D*0\D*0\D*$/);
  await profilePart(page, 'Support'); // the disclaimer lives in Support now
  await page.getByText('Prototyp').first().waitFor();
  await page.context().close();
});
