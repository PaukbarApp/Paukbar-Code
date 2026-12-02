import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return key(d); };

async function addEntry(page, { kind = 'Hausaufgabe', subject, title, date, topics = [] }) {
  await page.getByRole('button', { name: 'Eintrag hinzufügen' }).click();
  const dlg = page.getByRole('dialog', { name: 'Eintrag' });
  await dlg.getByRole('button', { name: kind, exact: true }).click();
  await dlg.getByLabel('Fach').selectOption({ label: subject });
  await dlg.getByLabel('Titel').fill(title);
  await dlg.getByLabel('Datum').fill(date);
  for (const t of topics) await dlg.getByRole('checkbox', { name: t }).check();
  await dlg.getByRole('button', { name: 'Speichern' }).click();
}

test('planner: empty state, homework, exam with practice link, custom subject, month view, persistence', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Planer' }).click();
  await page.getByText('Tippe auf +, um deine erste Hausaufgabe einzutragen').waitFor();

  await addEntry(page, { subject: 'Mathe', title: 'S. 184 Nr. 6a', date: inDays(1) });
  const next = page.locator('.upnext');
  await next.getByText('S. 184 Nr. 6a').waitFor();
  await page.getByRole('button', { name: /^Tag .*, 1 Eintr/ }).first().waitFor();

  await addEntry(page, { kind: 'Klausur', subject: 'Mathe', title: 'Mathe-Klausur', date: inDays(5), topics: ['Polynomdivision & Nullstellen', 'Extrempunkte'] });
  await next.getByText('Mathe-Klausur').waitFor();
  await next.getByRole('button', { name: 'Jetzt üben' }).click();
  await page.getByRole('dialog').getByRole('heading', { name: /Polynomdivision/ }).waitFor();
  await page.getByRole('button', { name: 'Zurück zur Themenliste' }).click();

  await addEntry(page, { subject: 'Deutsch', title: '<b>x</b>', date: inDays(1) });
  await page.locator('.day-btn', { hasText: new RegExp(`(^|\\D)${Number(inDays(1).slice(8))}(\\D|$)`) }).first().click(); // '3' must not match '30'
  await page.getByText('<b>x</b>').first().waitFor();
  const hw = page.locator('.day-list .entry', { hasText: 'S. 184 Nr. 6a' });
  await hw.getByRole('checkbox').check();
  assert.match(await hw.getAttribute('class'), /done/);

  await page.getByRole('button', { name: 'Eintrag hinzufügen' }).click();
  const dlg = page.getByRole('dialog', { name: 'Eintrag' });
  await dlg.getByLabel('Fach').selectOption({ label: 'Eigenes Fach …' });
  await dlg.getByLabel('Name des Fachs').fill('Projektmanagement');
  await dlg.getByLabel('Titel').fill('Präsentation');
  await dlg.getByLabel('Datum').fill(inDays(2));
  await dlg.getByRole('button', { name: 'Speichern' }).click();

  await page.getByRole('button', { name: 'Monat' }).click();
  assert.ok(await page.locator('.month .has').count() >= 3);

  await page.reload();
  await page.getByRole('tab', { name: 'Planer' }).click();
  await page.locator('.upnext').getByText('Mathe-Klausur').waitFor();
  await page.getByRole('button', { name: 'Eintrag hinzufügen' }).click();
  assert.ok((await page.getByRole('dialog', { name: 'Eintrag' }).getByLabel('Fach').innerText()).includes('Projektmanagement'));
  await page.context().close();
});
