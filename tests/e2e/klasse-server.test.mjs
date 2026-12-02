import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, until, klassePart } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function signedIn(name = 'Alex') {
  const page = await newPhone(browser, 'iPhone 13', { permissions: ['clipboard-read', 'clipboard-write'] });
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page, { name });
  await until(page, async () => !!(await window.__PAUKBAR_TEST__.server.getState())?.state?.profile?.onboarded);
  return page;
}
const tabs = page => page.locator('.tabbar [role=tab]').allInnerTexts();

test('Klasse tab sits in the middle; found, joined and left on the server', async () => {
  const page = await signedIn('Noel');
  assert.deepEqual((await tabs(page)).map(t => t.trim()), ['Lernen', 'Planer', 'Klasse', 'Zettel', 'Profil']);
  assert.equal(await page.getByRole('tab', { name: 'Profil' }).count(), 1);
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByRole('heading', { name: 'Klasse gründen' }).waitFor();
  await page.getByLabel('Name der Klasse').fill('FOW12');
  await page.getByRole('button', { name: 'Klasse gründen' }).click();
  const code = (await page.locator('.class-code').innerText()).trim();
  assert.match(code, /^FOW12-[A-HJKMNP-Z2-9]{5}$/);
  await page.getByRole('button', { name: 'Einladen', exact: true }).click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), new RegExp(code));
  await page.getByRole('heading', { name: 'Quiz-Duelle' }).waitFor();
  await klassePart(page, 'Rangliste');
  const rank = page.locator('.rank-row');
  await rank.filter({ hasText: 'Noel (du)' }).waitFor();

  // a classmate joins with the code (fake server, second account)
  await page.evaluate(async c => { const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email; await s._as('hermine@x.de'); await s.putState({ profile: { name: 'Hermine' }, log: {} }, { force: true }); await s.joinClass(c); await s._as(me); }, code);
  await page.getByRole('tab', { name: 'Lernen' }).click();
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await klassePart(page, 'Rangliste');
  await rank.filter({ hasText: 'Hermine' }).waitFor();

  await page.getByRole('button', { name: 'Klasse verlassen' }).click();
  await page.getByRole('dialog', { name: 'Klasse verlassen?' }).getByRole('button', { name: 'Ja, verlassen' }).click();
  await page.getByRole('heading', { name: 'Mit Code beitreten' }).waitFor();
  await page.context().close();
});

test('joining: wrong code gives a clear message; a real code works', async () => {
  const page = await signedIn();
  const code = await page.evaluate(async () => { const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email; await s._as('boss@x.de'); const c = await s.createClass('FOW12'); await s._as(me); return c.code; });
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByLabel('Klassen-Code').fill('NOPE-12345');
  await page.getByRole('button', { name: 'Beitreten' }).click();
  await page.getByText('Diesen Code gibt es nicht').waitFor();
  await page.getByLabel('Klassen-Code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Beitreten' }).click();
  assert.equal((await page.locator('.class-code').innerText()).trim(), code);
  await page.context().close();
});

test('offline: the Klasse tab says so instead of breaking', async () => {
  const page = await signedIn();
  await page.evaluate(() => { window.__PAUKBAR_TEST__.server._offline = true; });
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByText('Keine Verbindung – Klasse gerade nicht erreichbar').waitFor();
  await page.getByRole('button', { name: 'Nochmal versuchen' }).waitFor();
  await page.context().close();
});

test('without a server (Claude): the tab offers the code-based class', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByRole('button', { name: 'Klasse per Code öffnen' }).click();
  await page.getByRole('dialog', { name: 'Meine Klasse' }).waitFor();
  await page.context().close();
});

const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const asHermine = (page, fn, arg) => page.evaluate(async ([fnSrc, a]) => {
  const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email;
  await s._as('hermine@x.de');
  try { return await (0, eval)(`(${fnSrc})`)(s, a); } finally { await s._as(me); }
}, [fn.toString(), arg]);

test('shared dates: planner tick shares, edits follow, untick and delete remove; others can take them over', async () => {
  const page = await signedIn('Noel');
  const code = await page.evaluate(async () => (await window.__PAUKBAR_TEST__.server.createClass('FOW12')).code);
  await asHermine(page, async (s, c) => { await s.putState({ profile: { name: 'Hermine' }, log: {} }, { force: true }); await s.joinClass(c); }, code);

  // share an exam from the planner
  await page.getByRole('tab', { name: 'Planer' }).click();
  await page.getByRole('button', { name: 'Eintrag hinzufügen' }).click();
  const ed = page.getByRole('dialog', { name: 'Eintrag' });
  await ed.getByRole('button', { name: 'Klausur', exact: true }).click();
  await ed.getByLabel('Fach').selectOption({ label: 'Wirtschaftspolitik (LG 4)' });
  await ed.getByLabel('Titel').fill('LG 4 Klausur');
  await ed.getByLabel('Datum').fill(todayIso());
  await ed.getByRole('checkbox', { name: 'Mit der Klasse teilen' }).check();
  await ed.getByRole('button', { name: 'Speichern' }).click();
  await until(page, async () => { const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email; await s._as('hermine@x.de'); const l = await s.listClassEntries(); await s._as(me); return l.some(e => e.title === 'LG 4 Klausur' && e.subjectName === 'Wirtschaftspolitik (LG 4)'); });

  await page.getByRole('tab', { name: 'Klasse' }).click();
  await klassePart(page, 'Kalender');
  await page.locator('.class-entry', { hasText: 'LG 4 Klausur' }).getByText('von dir').waitFor();

  // edit → follows; untick → removed
  await page.getByRole('tab', { name: 'Planer' }).click();
  await page.getByRole('button', { name: 'Bearbeiten: LG 4 Klausur' }).click();
  await ed.getByLabel('Titel').fill('LG 4 Klausur Markt');
  await ed.getByRole('button', { name: 'Speichern' }).click();
  await until(page, async () => { const s = window.__PAUKBAR_TEST__.server; return (await s.listClassEntries()).some(e => e.title === 'LG 4 Klausur Markt'); });
  await page.getByRole('button', { name: 'Bearbeiten: LG 4 Klausur Markt' }).click();
  await ed.getByRole('checkbox', { name: 'Mit der Klasse teilen' }).uncheck();
  await ed.getByRole('button', { name: 'Speichern' }).click();
  await until(page, async () => (await window.__PAUKBAR_TEST__.server.listClassEntries()).length === 0);

  // share again, then delete → removed
  await page.getByRole('button', { name: 'Bearbeiten: LG 4 Klausur Markt' }).click();
  await ed.getByRole('checkbox', { name: 'Mit der Klasse teilen' }).check();
  await ed.getByRole('button', { name: 'Speichern' }).click();
  await until(page, async () => (await window.__PAUKBAR_TEST__.server.listClassEntries()).length === 1);
  await page.getByRole('button', { name: 'Bearbeiten: LG 4 Klausur Markt' }).click();
  await ed.getByRole('button', { name: 'Löschen' }).click();
  await page.getByRole('dialog', { name: 'Eintrag löschen?' }).getByRole('button', { name: 'Löschen' }).click();
  await until(page, async () => (await window.__PAUKBAR_TEST__.server.listClassEntries()).length === 0);

  // a classmate's date can be taken into my planner
  await asHermine(page, async (s, d) => { await s.shareEntry({ id: 'h1', kind: 'exam', title: 'Bio-Klausur', date: d, subjectId: 'biologie', topicIds: ['bi-zelle'] }, { name: 'Bio', color: '#2f9e44' }); }, todayIso());
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await klassePart(page, 'Kalender');
  const row = page.locator('.class-entry', { hasText: 'Bio-Klausur' });
  await row.getByRole('button', { name: 'In meinen Planer' }).click();
  await row.getByText('Im Planer ✓').waitFor();
  await page.getByRole('tab', { name: 'Planer' }).click();
  await page.getByRole('button', { name: 'Bearbeiten: Bio-Klausur' }).waitFor();
  await page.context().close();
});

test('the Klasse tab reconciles: dates ticked before joining appear, dates deleted offline disappear', async () => {
  const page = await signedIn('Noel');
  await page.getByRole('tab', { name: 'Planer' }).click();
  await page.getByRole('button', { name: 'Eintrag hinzufügen' }).click();
  const ed = page.getByRole('dialog', { name: 'Eintrag' });
  await ed.getByRole('button', { name: 'Klausur', exact: true }).click();
  await ed.getByLabel('Titel').fill('Vorher geteilt');
  await ed.getByLabel('Datum').fill(todayIso());
  await ed.getByRole('checkbox', { name: 'Mit der Klasse teilen' }).check();
  await ed.getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByLabel('Name der Klasse').fill('FOW12');
  await page.getByRole('button', { name: 'Klasse gründen' }).click();
  await klassePart(page, 'Kalender');
  await page.locator('.class-entry', { hasText: 'Vorher geteilt' }).getByText('von dir').waitFor();

  await page.evaluate(() => { window.__PAUKBAR_TEST__.server._offline = true; });
  await page.getByRole('tab', { name: 'Planer' }).click();
  await page.getByRole('button', { name: 'Bearbeiten: Vorher geteilt' }).click();
  await ed.getByRole('button', { name: 'Löschen' }).click();
  await page.getByRole('dialog', { name: 'Eintrag löschen?' }).getByRole('button', { name: 'Löschen' }).click();
  await page.getByText(/beim nächsten Öffnen von „Klasse“/).waitFor();
  await page.evaluate(() => { window.__PAUKBAR_TEST__.server._offline = false; });
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await until(page, async () => (await window.__PAUKBAR_TEST__.server.listClassEntries()).length === 0);
  await klassePart(page, 'Kalender');
  await page.getByText('Noch keine geteilten Termine').waitFor();
  await page.context().close();
});

test('taking over: one subject per name, safe colours, changed dates can be updated', async () => {
  const page = await signedIn('Noel');
  const code = await page.evaluate(async () => (await window.__PAUKBAR_TEST__.server.createClass('FOW12')).code);
  await asHermine(page, async (s, [c, d]) => {
    await s.joinClass(c);
    await s.shareEntry({ id: 'p1', kind: 'homework', title: 'Projektplan', date: d, subjectId: 'c-x1' }, { name: 'Projekt', color: 'red;background:url(x)' });
    await s.shareEntry({ id: 'p2', kind: 'homework', title: 'Projektbericht', date: d, subjectId: 'c-x1' }, { name: 'Projekt', color: 'red;background:url(x)' });
  }, [code, todayIso()]);
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await klassePart(page, 'Kalender');
  for (const t of ['Projektplan', 'Projektbericht']) await page.locator('.class-entry', { hasText: t }).getByRole('button', { name: 'In meinen Planer' }).click();
  await until(page, () => JSON.parse(localStorage.getItem('paukbar:v1')).planner.entries.filter(e => e.fromClass).length === 2);
  const subs = await page.evaluate(() => JSON.parse(localStorage.getItem('paukbar:v1')).planner.customSubjects.filter(x => x.name === 'Projekt'));
  assert.equal(subs.length, 1);
  assert.match(subs[0].color, /^#[0-9a-f]{6}$/i);

  const later = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  await asHermine(page, async (s, d) => { await s.shareEntry({ id: 'p1', kind: 'homework', title: 'Projektplan', date: d, subjectId: 'c-x1' }, { name: 'Projekt', color: '#123456' }); }, later);
  await page.getByRole('tab', { name: 'Lernen' }).click();
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await klassePart(page, 'Kalender');
  const row = page.locator('.class-entry', { hasText: 'Projektplan' });
  await row.getByRole('button', { name: 'Aktualisieren' }).click();
  await row.getByText('Im Planer ✓').waitFor();
  await until(page, d => JSON.parse(localStorage.getItem('paukbar:v1')).planner.entries.find(e => e.title === 'Projektplan').date === d, later);
  await page.context().close();
});

test('class server not set up yet: says so instead of "no connection"', async () => {
  const page = await signedIn();
  await page.evaluate(() => { window.__PAUKBAR_TEST__.server.classOverview = async () => { throw Object.assign(new Error('server'), { code: 'server' }); }; });
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByText(/auf dem Server noch nicht eingerichtet/).waitFor();
  await page.context().close();
});
