import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });
const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

test('Zufallsprüfung with chosen length; Lernkalender marks today', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('button', { name: 'Zufallsprüfung' }).click();
  const dlg = page.getByRole('dialog', { name: 'Zufallsprüfung' });
  await dlg.getByRole('button', { name: '5 Fragen' }).click();
  await dlg.getByRole('button', { name: 'Leicht' }).click();
  await dlg.getByRole('button', { name: 'Los geht’s' }).click();
  await page.locator('.q-count', { hasText: '1/5' }).waitFor();
  for (let i = 0; i < 5; i++) {
    await page.locator('.options .option').first().click();
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Weiter lernen' }).click();
  await page.getByRole('tab', { name: 'Profil' }).click();
  await page.getByRole('heading', { name: 'Lernkalender' }).waitFor();
  assert.ok(await page.locator(`.heat [data-date="${inDays(0)}"].l1, .heat [data-date="${inDays(0)}"].l2, .heat [data-date="${inDays(0)}"].l3, .heat [data-date="${inDays(0)}"].l4`).count() === 1);
  await page.context().close();
});

test('Notenverlauf: dated grades appear as points in the chart', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Profil' }).click();
  await page.getByRole('button', { name: 'Notenrechner' }).click();
  const dlg = page.getByRole('dialog', { name: 'Notenrechner' });
  for (const [v, d, t] of [['3', inDays(-30), 'Klausur 1'], ['2', inDays(-5), 'Klausur 2']]) {
    await dlg.getByLabel('Fach').selectOption({ label: 'Mathe' });
    await dlg.getByLabel('Note', { exact: true }).selectOption(v);
    await dlg.getByLabel('Datum').fill(d);
    await dlg.getByLabel('Bezeichnung (optional)').fill(t);
    await dlg.getByRole('button', { name: 'Hinzufügen' }).click();
  }
  assert.equal(await dlg.locator('.gchart circle.pt').count(), 2);
  await dlg.locator('.gchart circle.pt').nth(1).click();
  await dlg.getByText(/Klausur 2/).first().waitFor();
  await page.context().close();
});

test('Klausur-Notfallmodus for an exam tomorrow', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Planer' }).click();
  await page.getByRole('button', { name: 'Eintrag hinzufügen' }).click();
  const ed = page.getByRole('dialog', { name: 'Eintrag' });
  await ed.getByRole('button', { name: 'Klausur', exact: true }).click();
  await ed.getByLabel('Fach').selectOption({ label: 'Mathe' });
  await ed.getByLabel('Titel').fill('Mathe-Klausur');
  await ed.getByLabel('Datum').fill(inDays(1));
  await ed.getByRole('checkbox', { name: 'Polynomdivision & Nullstellen' }).check();
  await ed.getByRole('checkbox', { name: 'Extrempunkte' }).check();
  await ed.getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('tab', { name: 'Lernen' }).click();
  await page.locator('.notfall-banner', { hasText: 'Mathe-Klausur' }).waitFor();
  await page.locator('.notfall-banner').getByRole('button', { name: 'Notfallmodus' }).click();
  const nf = page.getByRole('dialog', { name: 'Klausur-Notfall' });
  for (const h of ['Die wichtigsten Formeln', 'Typische Aufgaben', 'Kurzes Wissensquiz', 'Mini-Probeklausur', 'Deine größten Lücken']) await nf.getByRole('heading', { name: h }).waitFor();
  await nf.getByRole('button', { name: 'Wissensquiz starten' }).click();
  await page.locator('.q-count', { hasText: '1/4' }).waitFor();
  for (let i = 0; i < 4; i++) {
    await page.locator('.options .option').last().click();
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Weiter lernen' }).click();
  assert.ok(await nf.locator('.gap-row').count() >= 1);
  await page.context().close();
});

test('Probeklausur: Fach wählen, dann nur bestimmte Themen', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('button', { name: 'Probeklausur' }).click();
  const pk = page.getByRole('dialog', { name: 'Probeklausur' });
  assert.equal(await pk.getByRole('checkbox').count(), 0); // topics appear after the subject
  await pk.getByRole('button', { name: /^Mathe/ }).click();
  assert.ok(await pk.getByRole('checkbox').count() >= 7);
  await pk.getByRole('button', { name: 'Keine' }).click();
  await pk.getByRole('checkbox', { name: 'Extrempunkte' }).check();
  await pk.getByRole('button', { name: '20 Fragen' }).click();
  await pk.getByText('6 Fragen · 12 Minuten').waitFor(); // only 6 questions exist for one topic
  await pk.getByRole('button', { name: 'Start' }).click();
  await pk.locator('.q-count', { hasText: '1/6' }).waitFor();
  assert.equal(await pk.locator('.kicker').textContent(), 'Extrempunkte');
  await page.context().close();
});
