import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, newPhone, finishOnboarding } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.close(); });

// Fake Claude runtime: sample streams a fixed answer; window.__failNext makes the next call reject.
const fakeRuntime = () => {
  const sample = async (turns, opts) => {
    window.__lastTurns = turns;
    if (window.__failNext) { const code = window.__failNext; window.__failNext = null; throw { code, message: 'x' }; }
    const text = '**Schritt 1:** Ansatz: f′(x) = 0 <img src=x onerror="window.__xss=1">';
    opts?.onText?.({ text: text.slice(0, 10), delta: text.slice(0, 10) });
    await new Promise(r => setTimeout(r, 30));
    opts?.onText?.({ text, delta: text.slice(10) });
    return { text, truncated: false };
  };
  sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 4, maxInputBytes: 5e6, mediaTypes: ['image/jpeg', 'image/png'] } });
  window.claude = { use: async n => (n === 'sample' ? sample : null) };
};

test('KI chat streams, counts quota, handles errors and paywall', async () => {
  const page = await newPhone(browser);
  await page.addInitScript(fakeRuntime);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'KI' }).click();
  await page.getByRole('button', { name: 'Gib mir eine Übungsaufgabe' }).click();
  await page.locator('.msg.ai strong', { hasText: 'Schritt 1:' }).waitFor();
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.ok(await page.locator('.msg.ai', { hasText: '<img' }).count() === 1);
  await page.getByText('4 von 5 Fragen heute übrig').waitFor();
  assert.ok(await page.getByRole('button', { name: 'Foto hinzufügen' }).isVisible());

  await page.evaluate(() => { window.__failNext = 'rate_limited'; });
  await page.getByLabel('Deine Frage').fill('Was ist das BIP?');
  await page.getByRole('button', { name: 'Senden' }).click();
  await page.locator('.msg.err').waitFor();
  await page.getByText('4 von 5 Fragen heute übrig').waitFor();

  for (let i = 0; i < 4; i++) {
    await page.getByLabel('Deine Frage').fill('Frage ' + i);
    await page.getByRole('button', { name: 'Senden' }).click();
    await page.getByText(`${3 - i} von 5 Fragen heute übrig`).waitFor();
  }
  await page.getByLabel('Deine Frage').fill('noch eine');
  await page.getByRole('button', { name: 'Senden' }).click();
  await page.getByRole('dialog', { name: 'Paukbar Premium' }).waitFor();
  await page.context().close();
});

test('KI fragen from a station carries the topic as context', async () => {
  const page = await newPhone(browser);
  await page.addInitScript(fakeRuntime);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.locator('.station').nth(0).click();
  await page.getByRole('button', { name: /KI zu diesem Thema fragen/ }).click();
  const chip = page.locator('.context-chip');
  await chip.waitFor();
  assert.match(await chip.innerText(), /Schaubilder/);
  await page.getByRole('button', { name: 'Erklär mir das einfach' }).click();
  await page.locator('.msg.ai strong').waitFor();
  assert.match(await page.evaluate(() => window.__lastTurns[0].content), /Aktuelles Thema: Schaubilder/);
  await chip.getByRole('button', { name: 'Thema entfernen' }).click();
  assert.equal(await page.locator('.context-chip').count(), 0);
  await page.context().close();
});

test('without Claude runtime the KI tab explains and the app keeps working', async () => {
  const page = await newPhone(browser);
  await page.goto(server.url);
  await finishOnboarding(page);
  await page.getByRole('tab', { name: 'KI' }).click();
  await page.getByText('KI ist in dieser Ansicht nicht verfügbar').waitFor();
  await page.getByRole('tab', { name: 'Lernen' }).click();
  await page.locator('.station').first().waitFor();
  await page.context().close();
});
