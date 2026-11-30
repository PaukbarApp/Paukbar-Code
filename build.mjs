// Bundles src/main.js + src/styles.css into one artifact page (dist/index.html)
// and a locally runnable copy wrapped like the publish skeleton (dist/preview.html).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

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

mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', page);
writeFileSync('dist/preview.html',
  '<!doctype html><html><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>' +
  '</head><body>' + page + '</body></html>');
console.log(`dist/index.html ${(page.length / 1024).toFixed(1)} KB`);
