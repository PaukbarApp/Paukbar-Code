import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, until, noSideScroll } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function inClass(name = 'Noel') {
  const page = await newPhone(browser, 'iPhone 13', { permissions: ['clipboard-read', 'clipboard-write'] });
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page, { name });
  await until(page, async () => !!(await window.__PAUKBAR_TEST__.server.getState())?.state?.profile?.onboarded);
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByLabel('Name der Klasse').fill('FOW12');
  await page.getByRole('button', { name: 'Klasse gründen' }).click();
  await page.locator('.class-code').waitFor();
  return page;
}
const part = (page, name) => page.getByRole('group', { name: 'Klassen-Bereiche' }).getByRole('button', { name, exact: true });
const asHermine = (page, fn) => page.evaluate(async src => {
  const s = window.__PAUKBAR_TEST__.server;
  const h = s._view('hermine@x.de');
  if (!(await h.classOverview())) { await h.putState({ profile: { name: 'Hermine' }, log: {} }, { force: true }); await h.joinClass((await s.classOverview()).class.code); }
  return new Function('h', `return (${src})(h)`)(h);
}, fn.toString());

test('Klasse: short head, four sub-tabs, no Börse link', async () => {
  const page = await inClass();
  assert.deepEqual(await page.getByRole('group', { name: 'Klassen-Bereiche' }).getByRole('button').allInnerTexts(), ['Duelle', 'Rangliste', 'Stundenplan', 'Kalender']);
  await page.getByRole('heading', { name: 'Quiz-Duelle' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Zur Materialbörse' }).count(), 0);
  assert.equal(await page.getByRole('heading', { name: 'Rangliste dieser Woche' }).count(), 0);
  await part(page, 'Rangliste').click();
  await page.locator('.rank-row', { hasText: 'Noel (du)' }).waitFor();
  await page.getByRole('button', { name: 'Klasse verlassen' }).waitFor();
  await part(page, 'Kalender').click();
  await page.getByRole('heading', { name: 'Kalender der Klasse' }).waitFor();
  assert.ok(await noSideScroll(page));
  await page.context().close();
});

test('Stundenplan: set up as "every week the same", fill a lesson, the class sees it', async () => {
  const page = await inClass();
  await part(page, 'Stundenplan').click();
  await page.getByRole('button', { name: 'Jede Woche gleich' }).click();
  await page.getByRole('button', { name: 'Mo, 1. Stunde: frei' }).click();
  const sheet = page.getByRole('dialog', { name: 'Stunde' });
  await sheet.getByLabel('Fach').fill('Mathe');
  await sheet.getByLabel('Raum').fill('B12');
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('button', { name: /^Mo, 1\. Stunde: Mathe/ }).waitFor();
  assert.ok(await noSideScroll(page));
  const t = await asHermine(page, async h => h.getTimetable());
  assert.deepEqual([t.mode, t.cells.A['0-0'].s, t.cells.A['0-0'].r, t.updatedBy], ['normal', 'Mathe', 'B12', 'Noel']);
  await page.getByRole('button', { name: 'Fertig', exact: true }).click();
  await page.getByText('Zuletzt geändert von Noel').waitFor();
  await page.context().close();
});

test('Stundenplan A/B: asks which week it is now and keeps two plans', async () => {
  const page = await inClass();
  await part(page, 'Stundenplan').click();
  await page.getByRole('button', { name: 'A- und B-Woche' }).click();
  await page.getByRole('button', { name: 'B-Woche', exact: true }).click(); // "this (school) week is B"
  const weeks = page.getByRole('group', { name: 'Woche' });
  assert.equal(await weeks.getByRole('button', { name: /^B-Woche/ }).getAttribute('aria-pressed'), 'true');
  await weeks.getByRole('button', { name: /^B-Woche/ }).getByText(/^(jetzt|ab Mo)$/).waitFor();
  await page.getByRole('button', { name: 'Fr, 2. Stunde: frei' }).click();
  await page.getByRole('dialog', { name: 'Stunde' }).getByLabel('Fach').fill('Sport');
  await page.getByRole('dialog', { name: 'Stunde' }).getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('button', { name: /^Fr, 2\. Stunde: Sport/ }).waitFor();
  await weeks.getByRole('button', { name: /^A-Woche/ }).click();
  await page.getByRole('button', { name: 'Fr, 2. Stunde: frei' }).waitFor();
  // the class's rhythm is off: swap A and B, both plans stay
  await page.getByRole('button', { name: 'A und B tauschen' }).click();
  await weeks.getByRole('button', { name: /^A-Woche/ }).getByText(/^(jetzt|ab Mo)$/).waitFor();
  await weeks.getByRole('button', { name: /^B-Woche/ }).click();
  await page.getByRole('button', { name: /^Fr, 2\. Stunde: Sport/ }).waitFor();
  await page.context().close();
});

test('Stundenplan: someone changed the plan meanwhile → my lesson is added to theirs, nothing is lost', async () => {
  const page = await inClass();
  await part(page, 'Stundenplan').click();
  await page.getByRole('button', { name: 'Jede Woche gleich' }).click();
  await page.getByRole('button', { name: 'Mo, 1. Stunde: frei' }).waitFor();
  await asHermine(page, async h => { const t = await h.getTimetable(); t.cells.A['1-0'] = { s: 'Deutsch', r: '', c: null }; await h.saveTimetable(t, t.updatedAt); });
  await page.getByRole('button', { name: 'Mo, 1. Stunde: frei' }).click(); // this screen still shows the old plan
  await page.getByRole('dialog', { name: 'Stunde' }).getByLabel('Fach').fill('Mathe');
  await page.getByRole('dialog', { name: 'Stunde' }).getByRole('button', { name: 'Speichern' }).click();
  await page.getByText(/Jemand hat den Plan gerade geändert/).waitFor();
  await page.getByRole('button', { name: /^Di, 1\. Stunde: Deutsch/ }).waitFor();
  await page.getByRole('button', { name: /^Mo, 1\. Stunde: Mathe/ }).waitFor();
  const t = await asHermine(page, async h => h.getTimetable());
  assert.deepEqual([t.cells.A['0-0']?.s, t.cells.A['1-0']?.s], ['Mathe', 'Deutsch']);
  await page.context().close();
});

test('Kalender: shared dates of the class in a month view and a list', async () => {
  const page = await inClass();
  const d = new Date(); d.setDate(d.getDate() + 3);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  await page.evaluate(async date => { const s = window.__PAUKBAR_TEST__.server; const h = s._view('hermine@x.de'); await h.putState({ profile: { name: 'Hermine' }, log: {} }, { force: true }); await h.joinClass((await s.classOverview()).class.code); await h.shareEntry({ id: 'e1', kind: 'exam', subjectId: 'lg4', title: 'LG 4 Klausur', date, topicIds: [] }, { name: 'LG 4', color: '#2f9e44' }); }, iso);
  await part(page, 'Duelle').click();
  await part(page, 'Kalender').click();
  await page.locator(`.cal-day[data-date="${iso}"].has`).waitFor();
  await page.locator('.class-entry', { hasText: 'LG 4 Klausur' }).getByRole('button', { name: 'In meinen Planer' }).click();
  await page.getByText('In deinem Planer').waitFor();
  await page.context().close();
});
