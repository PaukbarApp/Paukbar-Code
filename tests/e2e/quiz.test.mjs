import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, noSideScroll } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

const plain = s => s.replace(/\*\*/g, '');

async function answerAll(page, topic) {
  for (const q of topic.quiz) {
    if (q.type === 'mc') await page.locator('.options .option').nth(q.answer).click();
    if (q.type === 'tf') await page.getByRole('button', { name: q.answer ? 'Richtig' : 'Falsch', exact: true }).click();
    if (q.type === 'order') for (let i = 0; i < q.items.length; i++) await page.locator(`.pool [data-i="${i}"]`).click();
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    await page.locator('.feedback.ok').waitFor();
    await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  }
}

test('learning path, locked jump, perfect quiz', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.subject-chip', { hasText: 'LG 4' }).click();
  const subject = await page.evaluate(() => window.__PAUKBAR_TEST__.getSubject('lg4'));
  assert.ok(subject.topics.length >= 4);
  assert.equal(await page.locator('.subject-chip[aria-pressed="true"]').innerText(), 'LG 4');
  const stations = page.locator('.station');
  assert.equal(await stations.count(), subject.topics.length);
  assert.match(await stations.nth(0).getAttribute('class'), /current/);
  assert.match(await stations.nth(1).getAttribute('class'), /locked/);

  await stations.nth(1).click();
  await page.getByRole('heading', { name: 'Station noch gesperrt' }).waitFor();
  await page.getByRole('button', { name: 'Trotzdem öffnen' }).click();
  await page.getByRole('dialog').getByRole('heading', { name: plain(subject.topics[1].title) }).waitFor();
  await page.getByRole('button', { name: 'Schließen' }).click();
  await page.locator('.backdrop').waitFor({ state: 'detached' });

  await stations.nth(0).click();
  await page.getByRole('button', { name: 'Quiz starten' }).click();
  await answerAll(page, subject.topics[0]);
  await page.getByText('6 von 6').waitFor();
  await page.getByText('+80 XP').waitFor();
  assert.ok(await noSideScroll(page));
  await page.getByRole('button', { name: 'Weiter lernen' }).click();
  assert.match(await page.locator('.stats').innerText(), /1[\s\S]*80/);
  assert.match(await stations.nth(0).getAttribute('class'), /done/);
  assert.match(await stations.nth(1).getAttribute('class'), /current/);

  await page.locator('.subject-chip', { hasText: 'Englisch' }).click();
  await page.getByText('Kommt bald').waitFor();
  await page.context().close();
});

test('wrong answer shows explanation and failed quiz keeps station open', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  const topic = await page.evaluate(() => window.__PAUKBAR_TEST__.getSubject('biologie').topics[0]);
  await page.locator('.subject-chip', { hasText: 'Bio' }).click();
  await page.locator('.station').nth(0).click();
  await page.getByRole('button', { name: 'Quiz starten' }).click();
  for (const q of topic.quiz) {
    if (q.type === 'mc') await page.locator('.options .option').nth((q.answer + 1) % 4).click();
    if (q.type === 'tf') await page.getByRole('button', { name: q.answer ? 'Falsch' : 'Richtig', exact: true }).click();
    if (q.type === 'order') for (let i = q.items.length - 1; i >= 0; i--) await page.locator(`.pool [data-i="${i}"]`).click();
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    await page.locator('.feedback.bad').waitFor();
    assert.ok((await page.locator('.feedback.bad').innerText()).length > 20);
    await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  }
  await page.getByText('0 von 6').waitFor();
  await page.getByRole('button', { name: 'Weiter lernen' }).click();
  assert.match(await page.locator('.station').nth(0).getAttribute('class'), /current/);
  await page.context().close();
});
