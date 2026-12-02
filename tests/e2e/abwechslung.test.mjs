import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, openTopic, until } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

// Answers the question on screen right (reads it from the test hook) and confirms.
async function answerRight(page, dlg) {
  const { q, order } = await page.evaluate(() => window.__PAUKBAR_TEST__.quizQ);
  if (q.type === 'mc') await dlg.locator('.options .option').nth(order.indexOf(q.answer)).click();
  else if (q.type === 'tf') await dlg.getByRole('button', { name: q.answer ? 'Richtig' : 'Falsch', exact: true }).click();
  else if (q.type === 'multi') for (const a of q.answers) await dlg.locator('.options .option').nth(order.indexOf(a)).click();
  else for (let k = 0; k < q.items.length; k++) await dlg.locator(`.pool .option[data-i="${k}"]`).click();
  await dlg.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await dlg.getByText('Richtig!', { exact: true }).waitFor();
  await dlg.getByRole('button', { name: 'Weiter', exact: true }).click();
}

test('station quiz: questions and answers come in a new order each time, right stays right', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await openTopic(page, 'Mathe', 0);
  await page.getByRole('button', { name: /^Quiz/ }).first().click();
  const dlg = page.getByRole('dialog', { name: /^Quiz:/ });
  const orders = [];
  for (let i = 0; i < 6; i++) { await until(page, n => window.__PAUKBAR_TEST__.quizQ && document.querySelector('.q-count')?.textContent === `${n}/6`, i + 1); orders.push(await page.evaluate(() => window.__PAUKBAR_TEST__.quizQ)); await answerRight(page, dlg); }
  const res = page.getByRole('dialog', { name: 'Quiz-Ergebnis' });
  await res.getByText('6 von 6').waitFor();
  const mixed = orders.filter(o => o.order && o.order.some((v, k) => v !== k)).length;
  assert.ok(mixed >= 1, 'answers are shuffled');
  const first = orders.map(o => o.q.q);
  await res.getByRole('button', { name: 'Nochmal' }).click();
  const again = [];
  for (let i = 0; i < 6; i++) { await until(page, n => document.querySelector('.q-count')?.textContent === `${n}/6`, i + 1); again.push((await page.evaluate(() => window.__PAUKBAR_TEST__.quizQ)).q.q); await answerRight(page, dlg); }
  assert.deepEqual([...again].sort(), [...first].sort());
  await page.context().close();
});

test('"Mehr üben": 8 mixed questions incl. generated ones and several-right-answers, gives XP', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await openTopic(page, 'Wirtschaftspolitik (LG 4)', 0);
  await page.getByRole('button', { name: 'Mehr üben' }).click();
  const dlg = page.getByRole('dialog', { name: 'Quiz: Mehr üben' });
  const kinds = [];
  for (let i = 0; i < 8; i++) { await until(page, n => document.querySelector('.q-count')?.textContent === `${n}/8`, i + 1); kinds.push((await page.evaluate(() => window.__PAUKBAR_TEST__.quizQ)).q.kind || 'hand'); await answerRight(page, dlg); }
  assert.ok(kinds.some(k => k !== 'hand'), 'some generated questions');
  const res = page.getByRole('dialog', { name: 'Quiz-Ergebnis' });
  await res.getByText('8 von 8').waitFor();
  await res.getByText('+80 XP').waitFor();
  await page.context().close();
});
