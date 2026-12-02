import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding, loginFake, until, noSideScroll, klassePart } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

async function signedIn(name = 'Noel', extra = {}) {
  const page = await newPhone(browser, 'iPhone 13', { permissions: ['clipboard-read', 'clipboard-write'], ...extra });
  await page.goto(`${server.url}&fakeServer=1&duelFast=1`);
  await loginFake(page);
  await finishOnboarding(page, { name });
  await until(page, async () => !!(await window.__PAUKBAR_TEST__.server.getState())?.state?.profile?.onboarded);
  return page;
}
async function foundClass(page) {
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.getByLabel('Name der Klasse').fill('FOW12');
  await page.getByRole('button', { name: 'Klasse gründen' }).click();
  await page.locator('.class-code').waitFor();
}
const addBot = (page, opts = {}) => page.evaluate(o => { const t = window.__PAUKBAR_TEST__; t.bot = t.server._bot({ name: 'Hermine', correct: false, ...o, timing: t.duelTiming }); }, opts);
// Answers the duel question number i correctly (reads it from the test hook).
async function answerRight(page, i) {
  await until(page, n => window.__PAUKBAR_TEST__.duelQ?.idx === n && window.__PAUKBAR_TEST__.duelQ.phase === 'question', i);
  const q = await page.evaluate(() => window.__PAUKBAR_TEST__.duelQ.q);
  const dlg = page.getByRole('dialog', { name: 'Quiz-Duell' });
  const order = await page.evaluate(() => window.__PAUKBAR_TEST__.quizQ?.order);
  if (q.type === 'mc') await dlg.locator('.options .option').nth(order ? order.indexOf(q.answer) : q.answer).click(); // answers are shuffled
  else if (q.type === 'tf') await dlg.getByRole('button', { name: q.answer ? 'Richtig' : 'Falsch', exact: true }).click();
  else for (let k = 0; k < q.items.length; k++) await dlg.locator(`.pool .option[data-i="${k}"]`).click();
}
const twoQuestions = page => page.evaluate(() => window.__PAUKBAR_TEST__.getTopic('ma-lgs').topic.quiz.map((q, qi) => ({ q, qi })).filter(x => x.q.type !== 'order').slice(0, 2).map(x => ({ topicId: 'ma-lgs', qi: x.qi })));

test('duel a classmate who is online: setup, lobby, live questions, result and a win in the ranking', async () => {
  const page = await signedIn('Noel');
  await foundClass(page);
  await page.getByRole('heading', { name: 'Quiz-Duelle' }).waitFor();
  await addBot(page);
  const row = page.locator('.online-row', { hasText: 'Hermine' });
  await row.getByRole('button', { name: 'Duell' }).click();
  const dlg = page.getByRole('dialog', { name: 'Quiz-Duell' });
  await dlg.getByRole('heading', { name: 'Duell gegen Hermine' }).waitFor();
  assert.equal(await dlg.getByRole('button', { name: 'Nächste Arbeit' }).isDisabled(), true); // no exam in the planner
  await dlg.getByRole('button', { name: 'Fach', exact: true }).click();
  await dlg.getByRole('button', { name: '5 Fragen', exact: true }).click();
  await dlg.getByRole('button', { name: 'Leicht' }).click();
  assert.ok(await noSideScroll(page));
  await dlg.getByRole('button', { name: 'Duell erstellen' }).click();
  await dlg.getByRole('heading', { name: 'Hermine ist da!' }).waitFor();
  await dlg.getByRole('button', { name: 'Duell starten' }).click();
  for (let i = 0; i < 5; i++) await answerRight(page, i);
  assert.ok(await noSideScroll(page));
  await dlg.getByRole('heading', { name: 'Du gewinnst!' }).waitFor({ timeout: 20000 });
  await dlg.getByText('+50 XP').waitFor();
  await dlg.getByRole('button', { name: 'Fertig' }).click();
  await page.getByText('Gewonnen gegen Hermine').waitFor();
  await klassePart(page, 'Rangliste');
  await page.locator('.rank-row', { hasText: 'Noel (du)' }).getByText('1 Sieg').waitFor();
  await page.context().close();
});

test('duel link: opens the duel as guest and plays against the host', async () => {
  const page = await signedIn('Noel');
  const questions = await twoQuestions(page);
  const id = await page.evaluate(async qs => {
    const t = window.__PAUKBAR_TEST__;
    await t.server.createClass('FOW12');
    t.bot = t.server._bot({ name: 'Hermine', correct: false, timing: t.duelTiming });
    return t.bot.host({ settings: { label: 'Mathe', count: 5, level: 'leicht' }, questions: qs });
  }, questions);
  await page.evaluate(i => { location.hash = `duel=${i}`; }, id);
  const dlg = page.getByRole('dialog', { name: 'Quiz-Duell' });
  for (let i = 0; i < 2; i++) await answerRight(page, i);
  await dlg.getByRole('heading', { name: 'Du gewinnst!' }).waitFor({ timeout: 20000 });
  assert.equal(await page.evaluate(() => location.hash), '');
  await page.context().close();
});

test('duel link of another class: says it is only for that class', async () => {
  const page = await signedIn('Noel');
  const id = await page.evaluate(async () => {
    const other = window.__PAUKBAR_TEST__.server._view('fremd@x.de');
    await other.createClass('Andere');
    return other.createDuel({ settings: { label: 'X' }, questions: [{ topicId: 'ma-lgs', qi: 0 }] });
  });
  await page.evaluate(i => { location.hash = `duel=${i}`; }, id);
  await page.getByRole('dialog', { name: 'Quiz-Duell' }).getByText('Dieses Duell ist nur für die Klasse').waitFor();
  await page.context().close();
});

test('new duel from the Klasse tab, invite from the lobby; the opponent gives up', async () => {
  const page = await signedIn('Noel');
  await foundClass(page);
  await addBot(page);
  await page.getByRole('button', { name: 'Neues Duell' }).click();
  const dlg = page.getByRole('dialog', { name: 'Quiz-Duell' });
  await dlg.getByRole('button', { name: 'Thema', exact: true }).click();
  await dlg.getByLabel('Thema').selectOption({ index: 1 });
  await dlg.getByRole('button', { name: 'Duell erstellen' }).click();
  await dlg.getByRole('heading', { name: 'Warte auf Gegner …' }).waitFor();
  await dlg.locator('.online-row', { hasText: 'Hermine' }).getByRole('button', { name: 'Einladen' }).click();
  await dlg.getByRole('button', { name: 'Duell starten' }).click();
  await until(page, () => window.__PAUKBAR_TEST__.duelQ?.phase === 'question');
  await page.evaluate(() => window.__PAUKBAR_TEST__.bot.quit());
  await dlg.getByText('Hermine hat aufgegeben.').waitFor();
  await dlg.getByRole('heading', { name: 'Du gewinnst!' }).waitFor();
  assert.equal(await dlg.locator('.duel-qrow').count(), 1); // only the questions that were asked
  await page.context().close();
});

test('an invite while using the app shows a banner; accepting opens the duel', async () => {
  const page = await signedIn('Noel');
  await foundClass(page);
  const questions = await twoQuestions(page);
  await page.getByRole('tab', { name: 'Lernen' }).click();
  await page.evaluate(async qs => {
    const t = window.__PAUKBAR_TEST__;
    t.bot = t.server._bot({ name: 'Hermine', correct: false, timing: t.duelTiming });
    const id = await t.bot.host({ settings: { label: 'Mathe' }, questions: qs });
    await new Promise(r => setTimeout(r, 100)); // the bot sees who is online
    t.bot.inviteAll(id, 'Mathe');
  }, questions);
  const bar = page.getByRole('alert').filter({ hasText: 'Hermine fordert dich heraus' });
  await bar.getByRole('button', { name: 'Annehmen' }).click();
  for (let i = 0; i < 2; i++) await answerRight(page, i);
  await page.getByRole('dialog', { name: 'Quiz-Duell' }).getByRole('heading', { name: 'Du gewinnst!' }).waitFor({ timeout: 20000 });
  await page.context().close();
});

async function runningDuel(page, botOpts = {}) {
  await foundClass(page);
  await addBot(page, botOpts);
  await page.locator('.online-row', { hasText: 'Hermine' }).getByRole('button', { name: 'Duell' }).click();
  const dlg = page.getByRole('dialog', { name: 'Quiz-Duell' });
  await dlg.getByRole('button', { name: 'Fach', exact: true }).click();
  await dlg.getByRole('button', { name: '5 Fragen', exact: true }).click();
  await dlg.getByRole('button', { name: 'Duell erstellen' }).click();
  await dlg.getByRole('button', { name: 'Duell starten' }).click();
  await until(page, () => window.__PAUKBAR_TEST__.duelQ?.phase === 'question');
  return dlg;
}

test('back gesture during a duel asks first instead of giving up', async () => {
  const page = await signedIn('Noel');
  const dlg = await runningDuel(page);
  await page.goBack();
  const ask = page.getByRole('dialog', { name: 'Aufgeben?' });
  await ask.getByRole('button', { name: 'Weiterspielen' }).click();
  await page.waitForTimeout(300);
  assert.equal(await dlg.getByRole('heading', { name: /^Frage \d+\/5$/ }).count(), 1);
  await page.goBack();
  await ask.getByRole('button', { name: 'Ja, aufgeben' }).click();
  await dlg.getByText('Du hast aufgegeben.').waitFor();
  await page.context().close();
});

test('opponent disappears while ahead: the result names them, not me', async () => {
  const page = await signedIn('Noel');
  const dlg = await runningDuel(page, { correct: true, delayMs: 100 });
  await until(page, () => window.__PAUKBAR_TEST__.duelQ?.phase === 'reveal');
  await page.evaluate(() => window.__PAUKBAR_TEST__.bot.vanish());
  await dlg.getByText('Hermine war nicht mehr da – gewertet nach Punkten.').waitFor({ timeout: 15000 });
  await page.context().close();
});

test('the class shows avatars: ranking, online now and the duel score', async () => {
  const page = await signedIn('Noel');
  await foundClass(page);
  await addBot(page, { look: { avatar: 'cool', frame: 'lila', title: 'quizfan' } });
  await page.getByRole('tab', { name: 'Lernen' }).click();
  await page.getByRole('tab', { name: 'Klasse' }).click();
  await page.locator('.online-row', { hasText: 'Hermine' }).locator('.pb-avatar.f-lila').waitFor();
  await klassePart(page, 'Rangliste');
  await page.locator('.rank-row', { hasText: 'Noel (du)' }).locator('.pb-avatar').waitFor();
  await page.locator('.rank-row', { hasText: 'Hermine' }).getByText('Quiz-Fan').waitFor();
  await klassePart(page, 'Duelle');
  await page.locator('.online-row', { hasText: 'Hermine' }).getByRole('button', { name: 'Duell' }).click();
  const dlg = page.getByRole('dialog', { name: 'Quiz-Duell' });
  await dlg.getByRole('button', { name: 'Fach', exact: true }).click();
  await dlg.getByRole('button', { name: 'Duell erstellen' }).click();
  await dlg.getByRole('button', { name: 'Duell starten' }).click();
  await until(page, () => window.__PAUKBAR_TEST__.duelQ?.phase === 'question');
  assert.equal(await dlg.locator('.duel-score .pb-avatar').count(), 2);
  await page.context().close();
});
