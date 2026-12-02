import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, until, noSideScroll } from './helpers.mjs';

// The Börse (website, fake server): ONE central exchange for everybody signed in; classes only sort.
let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

const WI = 'fachabi-wirtschaft-12', SOZ = 'fachabi-soziales-12';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
async function pdfFile(pages = 2) {
  const d = await PDFDocument.create(); const f = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) d.addPage([400, 560]).drawText(`Seite ${i + 1}`, { x: 40, y: 480, size: 36, font: f });
  return Buffer.from(await d.save());
}
async function signedIn(opts = {}) {
  const page = await newPhone(browser, 'iPhone 13', opts.narrow ? { viewport: { width: 360, height: 740 } } : {});
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page, { name: 'Noel' }); // Fachabi Wirtschaft 12
  return page;
}
// Someone else shares; the admin approves (moderation "erste 2" would hold it otherwise).
const seed = (page, entries) => page.evaluate(async ([entries, WI]) => {
  const s = window.__PAUKBAR_TEST__.server;
  const me = (await s.currentUser()).email;
  s._makeAdmin('boss@x.de');
  const jpg = () => new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], { type: 'image/jpeg' });
  const ids = [];
  for (const e of entries) {
    if (e.legacy) { ids.push(s._seedLegacy({ owner: e.owner || 'other@x.de', title: e.title, subjectId: e.subjectId || 'lg4', cohort: e.cohort ?? null })); continue; }
    await s._as(e.owner || 'other@x.de');
    const { id } = await s.uploadEntry({ title: e.title, subjectId: e.subjectId || 'lg4', category: e.category || 'lernzettel', cohorts: e.cohorts ?? [WI], images: [jpg()], thumb: jpg() });
    await s._as('boss@x.de'); await s.adminModerate(id, 'approve');
    ids.push(id);
  }
  await s._as(me);
  return ids;
}, [entries, WI]);
const openBoerse = async page => {
  await page.getByRole('tab', { name: 'Zettel' }).click();
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Börse' }).click();
};
const titles = async page => { await page.locator('.bcard').first().waitFor(); return (await page.locator('.bcard .binfo b').allInnerTexts()).sort(); };
const shareSheet = async page => {
  await page.getByRole('button', { name: 'Material teilen' }).click();
  return page.getByRole('dialog', { name: 'In der Börse teilen' });
};

test('filters: class (own preselected), category and subject; entries without a class and old entries fit every class', async () => {
  const page = await signedIn({ narrow: true });
  await seed(page, [
    { title: 'Zinsen' }, { title: 'Markt', category: 'mitschrift' },
    { title: 'Pflege', subjectId: 'gesundheit', category: 'mitschrift', cohorts: [SOZ] },
    { title: 'Alt', legacy: true },
  ]);
  await openBoerse(page);
  const klasse = page.getByLabel('Klasse', { exact: true });
  assert.equal(await klasse.inputValue(), WI);
  assert.deepEqual(await titles(page), ['Alt', 'Markt', 'Zinsen']);
  await page.getByRole('group', { name: 'Kategorie' }).getByRole('button', { name: 'Mitschriften' }).click();
  await until(page, () => document.querySelectorAll('.bcard').length === 1);
  assert.deepEqual(await titles(page), ['Markt']);
  await klasse.selectOption('');
  await until(page, () => document.querySelectorAll('.bcard').length === 2);
  assert.deepEqual(await titles(page), ['Markt', 'Pflege']);
  await page.getByRole('group', { name: 'Kategorie' }).getByRole('button', { name: 'Alle' }).click();
  await until(page, () => document.querySelectorAll('.bcard').length === 4);
  const card = page.locator('.bcard', { hasText: 'Pflege' });
  await card.getByText('Fachabi Gesundheit & Soziales 12').waitFor();
  assert.ok(await noSideScroll(page));
  // Paukbar's own Lernzettel bundles still come with a chosen subject
  await page.locator('.subject-chip', { hasText: 'Mathe' }).click();
  await page.getByText('Lernzettel von Paukbar').waitFor();
  await page.context().close();
});

test('share photos: category, several classes, confirmation; waits in "Meine"; once approved, a person from another class sees it', async () => {
  const page = await signedIn();
  await openBoerse(page);
  const sh = await shareSheet(page);
  await sh.getByRole('group', { name: 'Kategorie' }).getByRole('button', { name: 'Mitschrift' }).click();
  await sh.getByLabel('Titel').fill('Mitschrift Polynomdivision');
  await sh.getByLabel('Fach').selectOption({ label: 'Mathe' });
  await sh.getByLabel('Beschreibung (optional)').fill('Stunde vom Montag');
  const classes = sh.getByRole('group', { name: /Klassen/ });
  assert.equal(await classes.getByRole('button', { name: 'Fachabi Wirtschaft 12' }).getAttribute('aria-pressed'), 'true');
  await classes.getByRole('button', { name: 'Fachabi Gesundheit & Soziales 12' }).click();
  await sh.getByText('Sehen können es alle angemeldeten Paukbar-Nutzer').waitFor();
  await sh.locator('input[type=file]').setInputFiles([1, 2, 3].map(i => ({ name: `seite${i}.png`, mimeType: 'image/png', buffer: PNG })));
  await sh.getByText('3 Seiten').waitFor();
  assert.equal(await sh.locator('img.preview').count(), 3);
  const send = sh.getByRole('button', { name: 'Teilen', exact: true });
  assert.equal(await send.isDisabled(), true);
  await sh.getByRole('checkbox', { name: /Selbst erstellt/ }).check();
  await send.click();
  await page.getByRole('group', { name: 'Börse' }).getByRole('button', { name: 'Meine' }).waitFor();
  const mine = page.locator('.bcard', { hasText: 'Mitschrift Polynomdivision' });
  await mine.getByText('Wartet auf Freigabe').waitFor();
  const seen = await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email;
    const [e] = await s.myEntries();
    s._makeAdmin('boss@x.de'); await s._as('boss@x.de'); await s.adminModerate(e.id, 'approve'); await s._as(me);
    const other = s._view('gus@x.de');
    const [x] = (await other.listBoerse()).items;
    return [x.title, x.category, x.cohorts, x.pageCount, x.description];
  });
  assert.deepEqual(seen, ['Mitschrift Polynomdivision', 'mitschrift', [WI, SOZ], 3, 'Stunde vom Montag']);
  await page.context().close();
});

test('PDF: pages counted and preview before sharing; viewer shows every page; a fake PDF is refused', async () => {
  const page = await signedIn();
  await page.evaluate(() => { const s = window.__PAUKBAR_TEST__.server; s._makeAdmin('boss@x.de'); });
  await openBoerse(page);
  let sh = await shareSheet(page);
  await sh.locator('input[type=file]').setInputFiles({ name: 'kaputt.pdf', mimeType: 'application/pdf', buffer: PNG });
  await sh.getByText('Das ist keine PDF-Datei').waitFor();
  await sh.locator('input[type=file]').setInputFiles({ name: 'Skript Ableitungen.pdf', mimeType: 'application/pdf', buffer: await pdfFile(2) });
  await sh.getByText(/Skript Ableitungen\.pdf · 2 Seiten/).waitFor({ timeout: 20000 });
  await sh.locator('img.preview').waitFor();
  assert.equal(await sh.getByLabel('Titel').inputValue(), 'Skript Ableitungen');
  await sh.getByLabel('Fach').selectOption({ label: 'Mathe' });
  await sh.getByRole('checkbox', { name: /Selbst erstellt/ }).check();
  await sh.getByRole('button', { name: 'Teilen', exact: true }).click();
  await page.locator('.bcard', { hasText: 'Skript Ableitungen' }).getByText('Wartet auf Freigabe').waitFor();
  await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email;
    const [e] = await s.myEntries(); await s._as('boss@x.de'); await s.adminModerate(e.id, 'approve'); await s._as(me);
  });
  await page.getByRole('group', { name: 'Börse' }).getByRole('button', { name: 'Entdecken' }).click();
  const card = page.locator('.bcard', { hasText: 'Skript Ableitungen' });
  await card.getByText('PDF · 2 S.').waitFor();
  await card.getByRole('button', { name: 'Öffnen: Skript Ableitungen' }).click();
  const view = page.getByRole('dialog', { name: 'Skript Ableitungen' });
  await view.getByText('1/2').waitFor({ timeout: 20000 });
  await until(page, () => document.querySelectorAll('.zv-track img').length === 2, undefined, 20000);
  await view.getByRole('button', { name: 'Nächste Seite' }).click();
  await view.getByText('2/2').waitFor();
  await view.getByRole('button', { name: 'Herunterladen' }).waitFor();
  assert.equal(await view.getByRole('button', { name: 'Hilfreich' }).count(), 0, 'no star for the own entry');
  await page.context().close();
});

test('star and bookmark are separate; saved entries are in Zettel → Gespeichert; reporting needs a reason', async () => {
  const page = await signedIn();
  await seed(page, [{ title: 'Zinsrechnung' }]);
  await openBoerse(page);
  const card = page.locator('.bcard', { hasText: 'Zinsrechnung' });
  const star = card.getByRole('button', { name: 'Hilfreich' });
  await star.click();
  await until(page, () => document.querySelector('.bcard [aria-label="Hilfreich"]')?.getAttribute('aria-pressed') === 'true');
  assert.match(await star.innerText(), /1/);
  await card.getByRole('button', { name: 'Speichern' }).click();
  await until(page, () => document.querySelector('.bcard [aria-label="Speichern"]')?.getAttribute('aria-pressed') === 'true');
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Gespeichert' }).click();
  await page.getByRole('heading', { name: 'Aus der Börse' }).waitFor();
  await page.locator('.bcard', { hasText: 'Zinsrechnung' }).getByRole('button', { name: 'Öffnen: Zinsrechnung' }).click();
  const view = page.getByRole('dialog', { name: 'Zinsrechnung' });
  await view.getByRole('button', { name: 'Melden' }).click();
  const rep = page.getByRole('dialog', { name: 'Eintrag melden' });
  const send = rep.getByRole('button', { name: 'Melden', exact: true });
  assert.equal(await send.isDisabled(), true);
  await rep.getByRole('radio', { name: 'Namen oder Gesichter' }).check();
  await send.click();
  await view.getByRole('button', { name: 'Gemeldet' }).waitFor();
  await page.context().close();
});

test('own entries: new ones go to the trash and come back; an old public entry is deleted for good', async () => {
  const page = await signedIn();
  await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email;
    s._makeAdmin('boss@x.de'); await s._as('boss@x.de'); await s.adminSetModeration('aus', 2); await s._as(me);
    const jpg = () => new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' });
    await s.uploadEntry({ title: 'Neu von mir', subjectId: 'lg4', category: 'lernzettel', cohorts: [], images: [jpg()], thumb: jpg() });
    s._seedLegacy({ owner: me, title: 'Alt von mir', subjectId: 'lg4' });
  });
  await openBoerse(page);
  await page.getByRole('group', { name: 'Börse' }).getByRole('button', { name: 'Meine' }).click();
  const neu = page.locator('.bcard', { hasText: 'Neu von mir' });
  await neu.getByText('Freigegeben').waitFor();
  await neu.getByRole('button', { name: 'Löschen' }).click();
  await page.getByRole('dialog', { name: 'In den Papierkorb?' }).getByRole('button', { name: 'Ja, löschen' }).click();
  await neu.getByText('Im Papierkorb').waitFor();
  await neu.getByRole('button', { name: 'Wiederherstellen' }).click();
  await neu.getByText('Freigegeben').waitFor();
  const alt = page.locator('.bcard', { hasText: 'Alt von mir' });
  await alt.getByRole('button', { name: 'Löschen' }).click();
  const dlg = page.getByRole('dialog', { name: 'Endgültig löschen?' });
  await dlg.getByText(/keinen Papierkorb/).waitFor();
  await dlg.getByRole('button', { name: 'Ja, löschen' }).click();
  await alt.waitFor({ state: 'detached' });
  await page.context().close();
});

test('a big photo is shrunk before upload; a banned account cannot share', async () => {
  const page = await signedIn();
  await openBoerse(page);
  const big = Buffer.from(await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 4000; c.height = 3000;
    const g = c.getContext('2d');
    for (let y = 0; y < 3000; y += 12) for (let x = 0; x < 4000; x += 12) { g.fillStyle = `rgb(${(x * 7 + y) % 256},${(y * 3) % 256},${Math.floor(Math.random() * 256)})`; g.fillRect(x, y, 12, 12); }
    const b = await new Promise(r => c.toBlob(r, 'image/png'));
    return [...new Uint8Array(await b.arrayBuffer())];
  }));
  let sh = await shareSheet(page);
  await sh.getByLabel('Titel').fill('Großes Foto');
  await sh.locator('input[type=file]').setInputFiles({ name: 'gross.png', mimeType: 'image/png', buffer: big });
  await sh.locator('img.preview').waitFor({ timeout: 20000 });
  await sh.getByRole('checkbox', { name: /Selbst erstellt/ }).check();
  await sh.getByRole('button', { name: 'Teilen', exact: true }).click();
  await page.locator('.bcard', { hasText: 'Großes Foto' }).waitFor();
  const info = await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server;
    const [e] = await s.myEntries();
    const { pages: [src] } = await s.entryFiles(e);
    const img = new Image(); img.src = src; await img.decode();
    return { bytes: Math.round((src.length - src.indexOf(',') - 1) * 3 / 4), side: Math.max(img.naturalWidth, img.naturalHeight) };
  });
  assert.ok(info.bytes <= 300 * 1024, `${info.bytes} bytes`);
  assert.ok(info.side <= 1600 && info.side >= 800, `longest side ${info.side}`);
  await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server; const me = await s.currentUser();
    s._makeAdmin('boss@x.de'); await s._as('boss@x.de'); await s.adminBan(me.userId, true); await s._as(me.email);
  });
  await page.getByRole('group', { name: 'Börse' }).getByRole('button', { name: 'Entdecken' }).click();
  sh = await shareSheet(page);
  await sh.getByLabel('Titel').fill('Test');
  await sh.locator('input[type=file]').setInputFiles({ name: 'klein.png', mimeType: 'image/png', buffer: PNG });
  await sh.locator('img.preview').waitFor();
  await sh.getByRole('checkbox', { name: /Selbst erstellt/ }).check();
  await sh.getByRole('button', { name: 'Teilen', exact: true }).click();
  await sh.getByText('Dein Konto ist gesperrt').waitFor();
  await page.context().close();
});
