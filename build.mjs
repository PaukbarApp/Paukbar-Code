// Bundles src/main.js + src/styles.css into one artifact page (dist/index.html)
// and a locally runnable copy wrapped like the publish skeleton (dist/preview.html).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2020',
  write: false,
  legalComments: 'none',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('src/styles.css', 'utf8');
const page = readFileSync('src/index.html', 'utf8')
  .replace('/*CSS*/', () => css)
  .replace('//JS', () => js);

mkdirSync('dist/site', { recursive: true });
writeFileSync('dist/index.html', page);
const head = (extra = '') => '<!doctype html><html lang="de"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' + extra +
  '<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>' +
  '</head><body>' + page + '</body></html>';
writeFileSync('dist/preview.html', head());
// Standalone website (GitHub Pages): installable on the home screen.
const siteHead = '<meta name="description" content="Paukbar – Lern-App fürs Fachabi: Lernzettel, Quizze, Karteikarten, Planer.">' +
  '<meta name="theme-color" content="#5527d8">' +
  '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">' +
  '<meta name="apple-mobile-web-app-title" content="Paukbar"><meta name="apple-mobile-web-app-status-bar-style" content="default">' +
  '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png">' +
  '<link rel="icon" type="image/png" href="favicon-32.png">';
writeFileSync('dist/site/index.html', head(siteHead));
writeFileSync('dist/site/manifest.webmanifest', JSON.stringify({
  name: 'Paukbar', short_name: 'Paukbar', lang: 'de', start_url: './', scope: './', display: 'standalone',
  background_color: '#ffffff', theme_color: '#5527d8',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
}, null, 2));
for (const f of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'favicon-32.png']) copyFileSync(`src/assets/${f}`, `dist/site/${f}`);
console.log(`dist/index.html ${(page.length / 1024).toFixed(1)} KB`);
