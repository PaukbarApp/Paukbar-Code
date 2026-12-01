import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

const de = n => String(n).replace('.', ',').replace('-', '−');

test('Klausur-Training: Polynomdivision right and wrong, new task, solution', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.subject-chip', { hasText: 'Mathe' }).click();
  await page.getByRole('button', { name: /Klausur-Training/ }).click();
  await page.getByRole('button', { name: /Polynomdivision \(3\. Grad\)/ }).click();
  const task = await page.evaluate(() => window.__PAUKBAR_TEST__.lastTask);
  await page.getByText(task.prompt).waitFor();
  const [a, b, c] = task.answer.roots;
  await page.getByLabel('x₁').fill(de(a));
  await page.getByLabel('x₂').fill(de(b));
  await page.getByLabel('x₃').fill('99');
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await page.getByText('x = 99 ist keine Nullstelle.').waitFor();
  await page.getByLabel('x₃').fill(de(c));
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await page.getByRole('heading', { name: 'Richtig!' }).waitFor();
  await page.getByText('Schritt 2: Polynomdivision durchführen').waitFor();
  assert.match(await page.locator('.stats').innerText(), /20/);
  assert.equal(await page.getByRole('button', { name: /KI prüfen/ }).count(), 0);
  await page.getByRole('button', { name: 'Neue Aufgabe' }).click();
  const task2 = await page.evaluate(() => window.__PAUKBAR_TEST__.lastTask);
  assert.notEqual(task2.prompt, task.prompt);
  await page.context().close();
});

test('Klausur-Training: Extrempunkte with points and solution reveal', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.subject-chip', { hasText: 'Mathe' }).click();
  await page.getByRole('button', { name: /Klausur-Training/ }).click();
  await page.getByRole('button', { name: /Extrempunkte \(4\. Grad\)/ }).click();
  const task = await page.evaluate(() => window.__PAUKBAR_TEST__.lastTask);
  for (const [i, p] of task.answer.points.entries()) {
    await page.getByLabel(`Punkt ${i + 1}: x`).fill(de(p.x));
    await page.getByLabel(`Punkt ${i + 1}: y`).fill(de(p.y));
  }
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await page.getByRole('heading', { name: 'Richtig!' }).waitFor();
  await page.getByText('Schritt 3: Überprüfen, ob Hoch- oder Tiefpunkt vorliegt').waitFor();
  await page.getByRole('button', { name: 'Neue Aufgabe' }).click();
  await page.getByRole('button', { name: 'Lösung zeigen' }).click();
  await page.getByText('Schritt 4: y-Koordinaten berechnen').waitFor();
  await page.context().close();
});
