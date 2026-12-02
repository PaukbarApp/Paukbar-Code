// Bundles the Edge Function "materials" into ONE file to paste into the Supabase editor
// (dist/functions/materials/index.ts). Libraries stay as exact npm: imports, which Deno loads itself.
import { build } from 'esbuild';

const NPM = { '@supabase/supabase-js': 'npm:@supabase/supabase-js@2.119.0', 'pdf-lib': 'npm:pdf-lib@1.17.1' };
const npmImports = {
  name: 'npm-imports',
  setup(b) { b.onResolve({ filter: /^(@supabase\/supabase-js|pdf-lib)$/ }, a => ({ path: NPM[a.path], external: true })); },
};

export async function buildFunction() {
  const r = await build({ entryPoints: ['supabase/functions/materials/main.js'], bundle: true, format: 'esm', platform: 'neutral', target: 'es2022', write: false, legalComments: 'none', plugins: [npmImports] });
  return '// Paukbar Edge Function "materials" – generated from supabase/functions/materials/*.js by npm run build. Do not edit by hand.\n' + r.outputFiles[0].text;
}
