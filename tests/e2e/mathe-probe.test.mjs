import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, noSideScroll } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Mathe-Probeklausur: like the class template, reveal solutions, give own points, grade, new exam', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.subject-chip', { hasText: 'Mathe' }).click();
  await page.getByRole('button', { name: /Klausur-Training/ }).click();
  await page.getByRole('button', { name: /Ganze Probeklausur/ }).click();
  const dlg = page.getByRole('dialog', { name: 'Mathe-Probeklausur' });
  const nr = await dlg.getByRole('heading', { name: /^Probeklausur Nr\. \d+$/ }).innerText();
  await dlg.getByText('90 Minuten · 54 Punkte').waitFor();
  await dlg.getByRole('heading', { name: 'Aufgabe 1: Funktionsuntersuchung' }).waitFor();
  await dlg.getByText(/^g\(x\) = /).waitFor();
  await dlg.getByText(/^pN\(x\) = /).waitFor();
  assert.ok(await noSideScroll(page));
  await dlg.getByRole('button', { name: 'Lösung zeigen: 1 c)' }).click();
  await dlg.getByText(/^Sy\(0\|/).waitFor();
  await dlg.getByRole('group', { name: 'Punkte für 1 c)' }).getByRole('button', { name: '2', exact: true }).click();
  await dlg.getByRole('button', { name: 'Lösung zeigen: 2 c)' }).click();
  await dlg.getByText(/Gewinngrenze x = \d+ ME/).waitFor();
  await dlg.getByRole('group', { name: 'Punkte für 2 c)' }).getByRole('button', { name: '11', exact: true }).click();
  await dlg.getByText('13 / 54 Punkte').waitFor();
  await dlg.getByRole('button', { name: 'Auswerten' }).click();
  await dlg.getByText(/Note 6/).waitFor(); // 13 of 54 = 24 %
  // points changed after "Auswerten": the grade follows
  await dlg.getByRole('button', { name: 'Lösung zeigen: 1 d)' }).click();
  await dlg.getByRole('group', { name: 'Punkte für 1 d)' }).getByRole('button', { name: '11', exact: true }).click();
  await dlg.getByText(/Note 5/).waitFor(); // 24 of 54 = 44 %
  await dlg.getByText('24 / 54 Punkte').waitFor();
  await dlg.getByRole('button', { name: 'Neue Probeklausur' }).click();
  await dlg.getByText('0 / 54 Punkte').waitFor();
  assert.equal(await dlg.getByText(/^Note \d/).count(), 0); // a fresh exam has no grade yet
  await page.context().close();
});
