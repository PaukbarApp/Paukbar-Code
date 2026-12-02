import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function signedIn() {
  const page = await newPhone(browser);
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page);
  return page;
}
// Someone else shares a note and the admin approves it.
const foreignNote = (page, title, subjectId = 'lg2') => page.evaluate(async ([title, subjectId]) => {
  const s = window.__PAUKBAR_TEST__.server;
  const me = (await s.currentUser()).email;
  s._makeAdmin('boss@x.de');
  await s._as('other@x.de');
  const { id } = await s.uploadZettel({ title, subjectId, blob: new Blob(['x'], { type: 'image/jpeg' }) });
  await s._as('boss@x.de'); await s.adminSetStatus(id, 'visible');
  await s._as(me);
  return id;
}, [title, subjectId]);
const openBoerse = async page => {
  await page.getByRole('tab', { name: 'Zettel' }).click();
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Börse' }).click();
};
// A big phone photo, drawn in the browser (blocks of colour + noise so it doesn't compress to nothing).
const bigPhoto = async page => Buffer.from(await page.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 4000; c.height = 3000;
  const g = c.getContext('2d');
  for (let y = 0; y < 3000; y += 12) for (let x = 0; x < 4000; x += 12) { g.fillStyle = `rgb(${(x * 7 + y) % 256},${(y * 3) % 256},${Math.floor(Math.random() * 256)})`; g.fillRect(x, y, 12, 12); }
  const b = await new Promise(r => c.toBlob(r, 'image/png'));
  return [...new Uint8Array(await b.arrayBuffer())];
}));

test('Börse: everyone sees shared notes, filter by subject', async () => {
  const page = await signedIn();
  await foreignNote(page, 'Fremder Marketing-Zettel', 'lg2');
  await openBoerse(page);
  await page.getByText('Fremder Marketing-Zettel').waitFor();
  await page.locator('.subject-chip', { hasText: 'Mathe' }).click();
  await page.getByText('Fremder Marketing-Zettel').waitFor({ state: 'detached' });
  await page.getByText('Noch keine geteilten Zettel').waitFor();
  await page.locator('.subject-chip', { hasText: 'Alle Fächer' }).click();
  await page.getByText('Fremder Marketing-Zettel').waitFor();
  await page.context().close();
});

test('sharing needs the confirmation; a big photo is shrunk; first notes wait for approval', async () => {
  const page = await signedIn();
  await openBoerse(page);
  await page.getByRole('button', { name: 'Zettel teilen' }).click();
  const sh = page.getByRole('dialog', { name: 'Eigener Zettel' });
  await sh.getByLabel('Titel').fill('Mitschrift Polynomdivision');
  await sh.getByLabel('Fach').selectOption({ label: 'Mathe' });
  await sh.locator('input[type=file]').setInputFiles({ name: 'gross.png', mimeType: 'image/png', buffer: await bigPhoto(page) });
  await sh.locator('img.preview').waitFor({ timeout: 20000 });
  assert.equal(await sh.getByRole('checkbox', { name: /In der Börse teilen/ }).count(), 0); // from the Börse it is always shared
  assert.equal(await sh.getByRole('button', { name: 'Speichern' }).isDisabled(), true);
  await sh.getByRole('checkbox', { name: /Selbst erstellt/ }).check();
  await sh.getByRole('button', { name: 'Speichern' }).click();
  await page.locator('.bcard', { hasText: 'Mitschrift Polynomdivision' }).getByText('Wartet auf Freigabe').waitFor();
  const info = await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server;
    const mine = (await s.listZettel()).find(z => z.title === 'Mitschrift Polynomdivision');
    const img = new Image(); img.src = mine.imageUrl; await img.decode();
    const me = (await s.currentUser()).email;
    await s._as('other@x.de');
    const seenByOther = (await s.listZettel()).some(z => z.title === 'Mitschrift Polynomdivision');
    await s._as(me);
    return { bytes: Math.round((mine.imageUrl.length - mine.imageUrl.indexOf(',') - 1) * 3 / 4), side: Math.max(img.naturalWidth, img.naturalHeight), seenByOther };
  });
  assert.ok(info.bytes <= 300 * 1024, `${info.bytes} bytes`);
  assert.ok(info.side <= 1600 && info.side >= 800, `longest side ${info.side}`); // max 1600; very noisy photos get smaller to stay under 300 KB
  assert.equal(info.seenByOther, false);
  await page.context().close();
});

test('a file that is not a picture is refused', async () => {
  const page = await signedIn();
  await openBoerse(page);
  await page.getByRole('button', { name: 'Zettel teilen' }).click();
  const sh = page.getByRole('dialog', { name: 'Eigener Zettel' });
  await sh.locator('input[type=file]').setInputFiles({ name: 'notizen.txt', mimeType: 'text/plain', buffer: Buffer.from('hallo') });
  await sh.getByText('Das ist kein Bild').waitFor();
  await page.context().close();
});

test('report: confirmation, then "Gemeldet"; three reporters hide the note', async () => {
  const page = await signedIn();
  const id = await foreignNote(page, 'Komischer Zettel', 'mathe');
  await openBoerse(page);
  const card = page.locator('.bcard', { hasText: 'Komischer Zettel' });
  await card.getByRole('button', { name: 'Melden' }).click();
  await page.getByRole('dialog', { name: 'Zettel melden?' }).getByRole('button', { name: 'Melden', exact: true }).click();
  await card.getByRole('button', { name: 'Gemeldet' }).waitFor();
  await page.evaluate(async id => {
    const s = window.__PAUKBAR_TEST__.server; const me = (await s.currentUser()).email;
    for (const r of ['r2@x.de', 'r3@x.de']) { await s._as(r); await s.reportZettel(id); }
    await s._as(me);
  }, id);
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Alle' }).click();
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Börse' }).click();
  await page.getByText('Noch keine geteilten Zettel').waitFor();
  await page.context().close();
});

test('a banned account cannot share', async () => {
  const page = await signedIn();
  await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server; const me = await s.currentUser();
    s._makeAdmin('boss@x.de'); await s._as('boss@x.de'); await s.adminBan(me.userId, true); await s._as(me.email);
  });
  await openBoerse(page);
  await page.getByRole('button', { name: 'Zettel teilen' }).click();
  const sh = page.getByRole('dialog', { name: 'Eigener Zettel' });
  await sh.getByLabel('Titel').fill('Test');
  await sh.locator('input[type=file]').setInputFiles({ name: 'klein.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await sh.locator('img.preview').waitFor();
  await sh.getByRole('checkbox', { name: /Selbst erstellt/ }).check();
  await sh.getByRole('button', { name: 'Speichern' }).click();
  await sh.getByText('Dein Konto ist gesperrt').waitFor();
  await page.context().close();
});

test('several photos at once: ONE note in the Börse with all pages to swipe through', async () => {
  const page = await signedIn();
  await openBoerse(page);
  await page.getByRole('button', { name: 'Zettel teilen' }).click();
  const sh = page.getByRole('dialog', { name: 'Eigener Zettel' });
  await sh.getByLabel('Titel').fill('Markt komplett');
  await sh.getByLabel('Fach').selectOption({ label: 'Wirtschaftspolitik (LG 4)' });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await sh.locator('input[type=file]').setInputFiles([1, 2, 3, 4].map(i => ({ name: `seite${i}.png`, mimeType: 'image/png', buffer: png })));
  await sh.getByText('4 Seiten').waitFor();
  assert.equal(await sh.locator('img.preview').count(), 4);
  await sh.getByRole('checkbox', { name: /Selbst erstellt/ }).check();
  await sh.getByRole('button', { name: 'Speichern' }).click();
  const card = page.locator('.bcard', { hasText: 'Markt komplett' });
  await card.getByText('4 Seiten').waitFor();
  assert.equal(await card.count(), 1);
  await card.getByRole('button', { name: 'Öffnen: Markt komplett' }).click();
  const view = page.getByRole('dialog', { name: 'Markt komplett' });
  await view.getByText('1/4').waitFor();
  assert.equal(await view.locator('.zv-track img').count(), 4);
  await view.getByRole('button', { name: 'Nächste Seite' }).click();
  await view.getByText('2/4').waitFor();
  await view.getByRole('button', { name: 'Schließen' }).click();
  // website: no separate "Eigene" area any more – the Börse is the place for own notes
  assert.deepEqual(await page.getByRole('group', { name: 'Ansicht' }).getByRole('button').allInnerTexts(), ['Alle', 'Gespeichert', 'Börse']);
  await page.context().close();
});

test('the title field is limited so the numbered title still fits', async () => {
  const page = await signedIn();
  await openBoerse(page);
  await page.getByRole('button', { name: 'Zettel teilen' }).click();
  assert.equal(await page.getByRole('dialog', { name: 'Eigener Zettel' }).getByLabel('Titel').getAttribute('maxlength'), '60');
  await page.context().close();
});
