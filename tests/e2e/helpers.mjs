import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const { chromium, devices } = require('playwright');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript' };
export function startServer(dir = 'dist') {
  return new Promise(resolve => {
    const srv = http.createServer(async (req, res) => {
      const path = new URL(req.url, 'http://x').pathname;
      try {
        const body = await readFile(join(dir, path === '/' ? 'preview.html' : path));
        res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html; charset=utf-8' });
        res.end(body);
      } catch { res.writeHead(404); res.end(); }
    });
    srv.listen(0, () => resolve({ url: `http://localhost:${srv.address().port}/preview.html?test=1`, close: () => srv.close() }));
  });
}
export async function newPhone(browser, device = 'iPhone 13', extra = {}) {
  const ctx = await browser.newContext({ ...devices[device], ...extra });
  // Google Fonts are not reachable in tests; block them so pages load fast.
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  return ctx.newPage();
}
export async function finishOnboarding(page, { name = 'Alex', keepTour = false } = {}) {
  await page.getByRole('button', { name: "Los geht's" }).click();
  await page.getByLabel('Vorname oder Spitzname').fill(name);
  await page.getByLabel('Schule').fill('Muster-BBS');
  await page.getByLabel('Schulform').selectOption('Fachoberschule');
  await page.getByLabel('Klasse').selectOption('12');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('button', { name: /Fachabi/ }).click();
  await page.getByRole('button', { name: /Wirtschaft/ }).click();
  await page.getByLabel('Bundesland').selectOption('Niedersachsen');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('button', { name: 'Weiter' }).click(); // exam date: keep suggestion
  await page.getByRole('button', { name: 'Fertig' }).click(); // subjects: keep preselection
  if (!keepTour) await page.getByRole('dialog', { name: 'App-Tour' }).getByRole('button', { name: 'Überspringen' }).click();
}
export const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
export async function openTopic(page, chip, index = 0) {
  if (chip) await page.locator('.subject-chip', { hasText: chip }).click();
  await page.locator('.topic-card').nth(index).click();
  await page.getByRole('dialog', { name: /^Thema:/ }).waitFor();
}
// Website with accounts (fake server, code 123456): sign in from the login screen.
export async function loginFake(page, email = 'alex@example.de') {
  const dlg = page.getByRole('dialog', { name: 'Anmelden' });
  await dlg.getByLabel('E-Mail').fill(email);
  await dlg.getByRole('button', { name: 'Code senden' }).click();
  await dlg.getByLabel('6-stelliger Code').fill('123456');
  await dlg.getByRole('button', { name: 'Anmelden', exact: true }).click();
}
// Polls an (async) check in the page until it is true. (page.waitForFunction treats a returned
// Promise as truthy, so it must not be used with async checks.)
export async function until(page, fn, arg, timeoutMs = 10000) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    if (await page.evaluate(fn, arg)) return;
    if (Date.now() > end) throw new Error('until: condition not met in time');
    await page.waitForTimeout(100);
  }
}
// Profil tab sub-areas: 'Dashboard' | 'Profil' | 'Support' | 'Admin'.
export const profilePart = (page, name) => page.getByRole('group', { name: 'Profil-Bereiche' }).getByRole('button', { name, exact: true }).click();
// Klasse tab sub-areas: 'Duelle' | 'Rangliste' | 'Stundenplan' | 'Kalender'.
export const klassePart = (page, name) => page.getByRole('group', { name: 'Klassen-Bereiche' }).getByRole('button', { name, exact: true }).click();
