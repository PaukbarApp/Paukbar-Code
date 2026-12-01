import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Karteikarten: flip, know, repeat, finish, nothing due afterwards', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.subject-chip', { hasText: 'LG 4' }).click();
  await page.locator('.topic-card').nth(0).click();
  await page.getByRole('button', { name: 'Karteikarten' }).click();
  const ov = page.getByRole('dialog', { name: 'Karteikarten' });
  const remaining = async () => Number((await ov.locator('.fc-count').innerText()).match(/\d+/)[0]);
  const n = await remaining();
  assert.ok(n >= 6, `cards: ${n}`);
  await ov.getByRole('button', { name: 'Umdrehen' }).click();
  assert.match(await ov.locator('.flashcard').getAttribute('class'), /flipped/);
  await ov.getByRole('button', { name: 'Nochmal' }).click();
  assert.equal(await remaining(), n);
  assert.equal(await ov.getByRole('button', { name: 'Zurück zur letzten Karte' }).isEnabled(), true);
  const front1 = await ov.locator('.fc-front').innerText();
  await ov.getByRole('button', { name: 'Umdrehen' }).click();
  await ov.getByRole('button', { name: 'Wusste ich' }).click();
  const xpAfter = await page.locator('.stats').innerText();
  await ov.getByRole('button', { name: 'Zurück zur letzten Karte' }).click();
  assert.equal(await ov.locator('.fc-front').innerText(), front1);
  assert.equal(await remaining(), n);
  assert.notEqual(await page.locator('.stats').innerText(), xpAfter);
  for (let i = 0; i < n; i++) {
    await ov.getByRole('button', { name: 'Umdrehen' }).click();
    await ov.getByRole('button', { name: 'Wusste ich' }).click();
  }
  await ov.getByText('Alle Karten geschafft').waitFor();
  assert.match(await page.locator('.stats').innerText(), new RegExp(String(n * 2)));
  await ov.getByRole('button', { name: 'Fertig' }).click();
  const thema = page.getByRole('dialog', { name: /^Thema:/ });
  await thema.locator('.phase.done', { hasText: 'Karteikarten' }).waitFor();
  await thema.getByRole('button', { name: 'Karteikarten' }).click();
  await page.getByRole('dialog', { name: 'Karteikarten' }).getByText('Für heute alles wiederholt').waitFor();
  await page.context().close();
});
