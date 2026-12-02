import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

// Questions and answers are shuffled: answer the question on screen (test hook), not a fixed one.
async function answer(page, _q, right) {
  await page.locator('.q-type').first().waitFor();
  const { q, order } = await page.evaluate(() => window.__PAUKBAR_TEST__.quizQ);
  if (q.type === 'mc') await page.locator('.options .option').nth(order.indexOf(right ? q.answer : (q.answer + 1) % q.options.length)).click();
  if (q.type === 'tf') await page.getByRole('button', { name: (q.answer === right) ? 'Richtig' : 'Falsch', exact: true }).click();
  if (q.type === 'order') { const idx = q.items.map((_, i) => i); if (!right) idx.reverse(); for (const i of idx) await page.locator(`.pool [data-i="${i}"]`).click(); }
}

test('Fehler-Training, Probeklausur, Formeln, Timer, Tagesziel', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.subject-chip', { hasText: 'LG 4' }).click();
  const topic = await page.evaluate(() => window.__PAUKBAR_TEST__.getSubject('lg4').topics[0]);
  await page.locator('.topic-card').nth(0).click();
  await page.getByRole('button', { name: 'Quiz starten' }).click();
  for (const [i, q] of topic.quiz.entries()) {
    await answer(page, q, i !== 0);
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Weiter lernen' }).click();
  await page.getByRole('button', { name: 'Zurück zur Themenliste' }).click();
  await page.locator('.goal').getByText('1/1').waitFor();

  await page.getByRole('button', { name: /Fehler-Training \(1\)/ }).click();
  await answer(page, topic.quiz[0], true);
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Weiter lernen' }).click();
  assert.equal(await page.getByRole('button', { name: /Fehler-Training/ }).count(), 0);

  await page.getByRole('button', { name: 'Probeklausur' }).click();
  const pk = page.getByRole('dialog', { name: 'Probeklausur' });
  await pk.getByRole('button', { name: /LG 4/ }).click();
  await pk.getByRole('button', { name: '10 Fragen' }).click();
  await pk.getByRole('button', { name: 'Start' }).click();
  await pk.locator('.timer-pill').waitFor();
  const n = Number((await pk.locator('.q-count').innerText()).split('/')[1]);
  for (let i = 0; i < n; i++) {
    await pk.locator('.options .option, .pool .option').first().click();
    if (await pk.locator('.pool .option').count()) while (await pk.locator('.pool .option').count()) await pk.locator('.pool .option').first().click();
    await pk.getByRole('button', { name: i === n - 1 ? 'Abgeben' : 'Weiter', exact: true }).click();
  }
  await pk.getByText(/Geschätzte Note/).waitFor();
  await pk.getByRole('button', { name: 'Fertig' }).click();

  // Formeln live in the topics now: only the formulas of that one topic.
  assert.equal(await page.locator('.tools').getByRole('button', { name: 'Formeln', exact: true }).count(), 0);
  await page.locator('.topic-card', { hasText: 'Bruttoinlandsprodukt' }).click();
  await page.getByRole('dialog', { name: /^Thema:/ }).getByRole('button', { name: 'Formeln', exact: true }).click();
  const fs = page.getByRole('dialog', { name: /Formeln:/ });
  await fs.getByText(/BIP pro Kopf/).first().waitFor();
  assert.equal(await fs.getByText(/Angebotsüberhang/).count(), 0);
  await fs.getByRole('button', { name: 'Schließen' }).click();
  await page.getByRole('button', { name: 'Zurück zur Themenliste' }).click();

  await page.getByRole('button', { name: 'Lerntimer' }).click();
  const tm = page.getByRole('dialog', { name: 'Lerntimer' });
  await tm.getByText('25:00').waitFor();
  await tm.getByRole('button', { name: 'Start', exact: true }).click();
  await tm.getByRole('button', { name: 'Pause', exact: true }).waitFor();
  await tm.getByRole('button', { name: 'Schließen' }).click();
  await page.context().close();
});

test('Profil: Abzeichen, Wochenrückblick, Notenrechner', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Profil' }).click();
  await page.getByRole('heading', { name: 'Abzeichen' }).waitFor();
  await page.getByRole('heading', { name: 'Diese Woche' }).waitFor();
  await page.getByRole('button', { name: 'Notenrechner' }).click();
  const dlg = page.getByRole('dialog', { name: 'Notenrechner' });
  await dlg.getByLabel('Fach').selectOption({ label: 'Mathe' });
  await dlg.getByLabel('Note', { exact: true }).selectOption('2');
  await dlg.getByLabel('Art').selectOption('schriftlich');
  await dlg.getByRole('button', { name: 'Hinzufügen' }).click();
  await dlg.getByLabel('Note', { exact: true }).selectOption('1');
  await dlg.getByLabel('Art').selectOption('muendlich');
  await dlg.getByRole('button', { name: 'Hinzufügen' }).click();
  await dlg.getByText('Schnitt 1,6').first().waitFor();
  await page.context().close();
});
