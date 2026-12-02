// Bundles src/main.js + src/styles.css into one artifact page (dist/index.html)
// and a locally runnable copy wrapped like the publish skeleton (dist/preview.html).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildFunction } from './tools/build-function.mjs';

// The Claude page never talks to the Paukbar server, so supabase-js is swapped for a stub there.
const stubSupabase = {
  name: 'stub-supabase',
  setup(b) {
    b.onResolve({ filter: /^\.\/supabase\.js$/ }, a => (a.importer.includes('/src/server/') ? { path: 'supabase-stub', namespace: 'stub' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const createSupabaseServer = () => null;', loader: 'js' }));
  },
};
// Börse upload/viewer/moderation only work with the server (website): empty stand-ins keep the Claude page small.
const SERVER_ONLY = {
  './BoerseUpload.js': ['BoerseUpload', 'EntryEditSheet', 'CategoryPick', 'CohortPick'],
  './BoerseViewer.js': ['EntryViewer', 'ReportSheet'],
  './AdminBoerse.js': ['AdminBoerse'],
};
const stubServerUi = {
  name: 'stub-server-ui',
  setup(b) {
    b.onResolve({ filter: /^\.\/(BoerseUpload|BoerseViewer|AdminBoerse)\.js$/ }, a => (a.importer.includes('/src/ui/') ? { path: a.path, namespace: 'stub-ui' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'stub-ui' }, a => ({ contents: SERVER_ONLY[a.path].map(n => `export const ${n} = () => null;`).join('\n'), loader: 'js' }));
  },
};
const css = readFileSync('src/styles.css', 'utf8');
async function bundle(plugins) {
  const result = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, target: 'es2020', write: false, legalComments: 'none', plugins });
  const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  return readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('//JS', () => js);
}
const page = await bundle([stubSupabase, stubServerUi]);
const testPage = await bundle([stubSupabase]); // test page: the fake server needs the full Börse screens
const sitePage = await bundle([]);

mkdirSync('dist/site', { recursive: true });
writeFileSync('dist/index.html', page);
const head = (extra = '', body = page) => '<!doctype html><html lang="de"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' + extra +
  '<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>' +
  '</head><body>' + body + '</body></html>';
writeFileSync('dist/preview.html', head('', testPage));
// Standalone website (GitHub Pages): installable on the home screen.
const buildId = createHash('sha1').update(sitePage).digest('hex').slice(0, 10);
const siteHead = `<meta name="paukbar-build" content="${buildId}">` + '<meta name="description" content="Paukbar – Lern-App fürs Fachabi: Lernzettel, Quizze, Karteikarten, Planer.">' +
  '<meta name="theme-color" content="#5527d8">' +
  '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">' +
  '<meta name="apple-mobile-web-app-title" content="Paukbar"><meta name="apple-mobile-web-app-status-bar-style" content="default">' +
  '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png">' +
  '<link rel="icon" type="image/png" href="favicon-32.png">' +
  // Link preview (WhatsApp, Instagram, iMessage): needs an absolute image URL.
  '<meta property="og:type" content="website"><meta property="og:site_name" content="Paukbar"><meta property="og:locale" content="de_DE">' +
  '<meta property="og:title" content="Paukbar – Lern-App fürs Fachabi">' +
  '<meta property="og:description" content="Lernzettel, Quizze, Karteikarten, Probeklausuren und Planer – kostenlos.">' +
  '<meta property="og:url" content="https://paukbarapp.github.io/">' +
  '<meta property="og:image" content="https://paukbarapp.github.io/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' +
  '<meta property="og:image:alt" content="Paukbar – Lern-App fürs Fachabi, mit Maskottchen Blitzi">' +
  '<meta name="twitter:card" content="summary_large_image">';
writeFileSync('dist/site/index.html', head(siteHead, sitePage));
writeFileSync('dist/site/manifest.webmanifest', JSON.stringify({
  name: 'Paukbar', short_name: 'Paukbar', lang: 'de', start_url: './', scope: './', display: 'standalone',
  background_color: '#ffffff', theme_color: '#5527d8',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
}, null, 2));
for (const f of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'favicon-32.png', 'og-image.png']) copyFileSync(`src/assets/${f}`, `dist/site/${f}`);
// pdf.js for the Börse (website and test page): loaded only when a PDF is opened or chosen.
// Saved as .js: every host (GitHub Pages too) serves that with a JavaScript type, which modules need.
for (const dir of ['dist/pdf', 'dist/site/pdf']) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const f of ['pdf.min', 'pdf.worker.min']) copyFileSync(`node_modules/pdfjs-dist/legacy/build/${f}.mjs`, `${dir}/${f}.js`);
}
// Edge Function "materials" as one file for the Supabase editor.
mkdirSync('dist/functions/materials', { recursive: true });
writeFileSync('dist/functions/materials/index.ts', await buildFunction());
console.log(`dist/index.html ${(page.length / 1024).toFixed(1)} KB`);
