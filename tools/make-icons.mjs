// Renders the Paukbar app icon (bolt on purple) to PNGs in src/assets/. Run: node tools/make-icons.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const svg = (size, pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#5527d8"/>
  <g transform="translate(${pad} ${pad}) scale(${(100 - 2 * pad) / 100})">
    <path d="M58 4L20 54h24l-8 40 44-56H55z" fill="#2a1270"/>
    <path d="M58 4L20 54h24l-8 40 44-56H55z" fill="#e4ff3a" transform="translate(-4 -3)"/>
  </g></svg>`;
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, size, pad] of [['apple-touch-icon.png', 180, 14], ['icon-192.png', 192, 14], ['icon-512.png', 512, 22], ['favicon-32.png', 32, 8]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<html><body style="margin:0">${svg(size, pad)}</body></html>`);
  await p.screenshot({ path: `src/assets/${name}`, omitBackground: false });
}
await b.close();
console.log('icons written');
