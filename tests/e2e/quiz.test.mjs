import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, noSideScroll, openTopic } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

// Questions and answers are shuffled every attempt: read the question on screen from the test hook.
async function answerAll(page, topic, right = true) {
  for (let n = 1; n <= topic.quiz.length; n++) {
    await page.waitForFunction(k => document.querySelector('.q-count')?.textContent === `${k}/${document.querySelector('.q-count')?.textContent.split('/')[1]}`, n);
    const { q, order } = await page.evaluate(() => window.__PAUKBAR_TEST__.quizQ);
    if (q.type === 'mc') await page.locator('.options .option').nth(order.indexOf(right ? q.answer : (q.answer + 1) % q.options.length)).click();
    if (q.type === 'tf') await page.getByRole('button', { name: (q.answer === right) ? 'Richtig' : 'Falsch', exact: true }).click();
    if (q.type === 'order') { const idx = q.items.map((_, i) => i); if (!right) idx.reverse(); for (const i of idx) await page.locator(`.pool [data-i="${i}"]`).click(); }
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    await page.locator(right ? '.feedback.ok' : '.feedback.bad').waitFor();
    await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  }
}

test('topic list, topic page with phases in order, perfect quiz marks the topic done', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.subject-chip', { hasText: 'LG 4' }).click();
  const subject = await page.evaluate(() => window.__PAUKBAR_TEST__.getSubject('lg4'));
  const cards = page.locator('.topic-card');
  assert.equal(await cards.count(), subject.topics.length);
  assert.match(await cards.nth(0).getAttribute('class'), /next/);

  await openTopic(page, null, 0);
  const thema = page.getByRole('dialog', { name: /^Thema:/ });
  const order = await thema.locator('.phase-body b').allInnerTexts();
  assert.deepEqual(order.slice(0, 3), ['Lernzettel lesen', 'Karteikarten', 'Quiz']);
  await thema.getByRole('button', { name: 'Quiz starten' }).click();
  await answerAll(page, subject.topics[0]);
  await page.locator('.result .big', { hasText: '6 von 6' }).waitFor();
  await page.getByText('+80 XP').waitFor();
  assert.ok(await noSideScroll(page));
  await page.getByRole('button', { name: 'Weiter lernen' }).click();
  await thema.getByText('Geschafft ✓').waitFor();
  await thema.getByRole('button', { name: 'Zurück zur Themenliste' }).click();
  assert.match(await page.locator('.stats').innerText(), /1[\s\S]*80/);
  assert.match(await cards.nth(0).getAttribute('class'), /done/);
  assert.match(await cards.nth(1).getAttribute('class'), /next/);

  await page.locator('.subject-chip', { hasText: 'Englisch' }).click();
  await page.getByText('Kommt bald').waitFor();
  await page.context().close();
});

test('wrong answers: explanation, topic stays open, mistakes phase appears', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  const topic = await page.evaluate(() => window.__PAUKBAR_TEST__.getSubject('biologie').topics[0]);
  await openTopic(page, 'Bio', 0);
  const thema = page.getByRole('dialog', { name: /^Thema:/ });
  await thema.getByRole('button', { name: 'Lernzettel ansehen' }).click();
  await page.getByRole('heading', { name: 'Auf einen Blick' }).waitFor();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();
  await thema.getByText('1 von 3 Phasen').waitFor();
  await thema.getByRole('button', { name: 'Quiz starten' }).click();
  await answerAll(page, topic, false);
  await page.locator('.result .big', { hasText: '0 von 6' }).waitFor();
  await page.getByRole('button', { name: 'Weiter lernen' }).click();
  await thema.getByRole('button', { name: 'Fehler wiederholen' }).first().waitFor();
  await thema.getByRole('button', { name: 'Zurück zur Themenliste' }).click();
  assert.doesNotMatch(await page.locator('.topic-card').nth(0).getAttribute('class'), /done/);
  await page.context().close();
});
