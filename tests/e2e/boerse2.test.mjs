import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, until, noSideScroll } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('Börse: filter by class first (own class preselected), then by subject; old notes show everywhere', async () => {
  const page = await newPhone(browser);
  await page.goto(`${server.url}&fakeServer=1`);
  await loginFake(page);
  await finishOnboarding(page, { name: 'Noel' }); // Fachabi Wirtschaft 12
  await page.evaluate(async () => {
    const s = window.__PAUKBAR_TEST__.server;
    const me = (await s.currentUser()).email;
    s._makeAdmin(me);
    const other = s._view('gus@x.de');
    const blob = () => new Blob(['x'], { type: 'image/jpeg' });
    const ids = [];
    ids.push((await other.uploadZettel({ title: 'Zinsen', subjectId: 'lg4', blob: blob(), cohort: 'fachabi-wirtschaft-12' })).id);
    ids.push((await other.uploadZettel({ title: 'Pflege', subjectId: 'gesundheit', blob: blob(), cohort: 'fachabi-soziales-12' })).id);
    ids.push((await other.uploadZettel({ title: 'Alt', subjectId: 'lg4', blob: blob() })).id);
    for (const id of ids) await s.adminSetStatus(id, 'visible');
  });
  await page.getByRole('tab', { name: 'Zettel' }).click();
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Börse' }).click();
  const klasse = page.getByLabel('Klasse', { exact: true });
  assert.equal(await klasse.inputValue(), 'fachabi-wirtschaft-12');
  const titles = async () => { await page.locator('.bcard').first().waitFor(); return (await page.locator('.bcard .binfo b').allInnerTexts()).sort(); };
  assert.deepEqual(await titles(), ['Alt', 'Zinsen']);
  await klasse.selectOption('fachabi-soziales-12');
  await until(page, () => document.querySelectorAll('.bcard').length === 2 && document.body.innerText.includes('Pflege'));
  await page.locator('.subject-chip', { hasText: 'Gesundheit' }).waitFor();
  await klasse.selectOption('');
  await until(page, () => document.querySelectorAll('.bcard').length === 3);
  assert.ok(await noSideScroll(page));
  await klasse.selectOption('fachabi-wirtschaft-12');
  await page.getByRole('button', { name: 'Zettel teilen' }).click();
  assert.equal(await page.getByRole('dialog', { name: 'Eigener Zettel' }).getByLabel('Für welche Klasse?').inputValue(), 'fachabi-wirtschaft-12');
  await page.context().close();
});
