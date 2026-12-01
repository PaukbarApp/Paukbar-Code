// Usage: node tools/validate-content.mjs <module path> <id1,id2,...>
// Structural check for a content module exporting TOPICS (see plan Task 5 schema).
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [file, idList] = process.argv.slice(2);
const { TOPICS } = await import(pathToFileURL(resolve(file)).href);
const ids = idList.split(',');
const p = [];
if (JSON.stringify(TOPICS.map(t => t.id)) !== JSON.stringify(ids)) p.push('ids/order: ' + TOPICS.map(t => t.id).join(','));
for (const t of TOPICS) {
  const s = t.sheet;
  if (!t.title || !t.short || !s?.overview?.text || !s.overview.merksatz || !s.mustKnow?.length || !s.example?.task || !s.example.steps?.length || !s.example.result || !s.traps?.length || !s.checklist?.length) p.push(t.id + ': sheet incomplete');
  if (t.formeln !== undefined && !(Array.isArray(t.formeln) && t.formeln.length && t.formeln.every(f => typeof f === 'string' && f.trim()))) p.push(t.id + ': formeln must be a non-empty list of strings');
  if (t.quiz?.length !== 6) p.push(t.id + ': need exactly 6 questions');
  for (const q of t.quiz || []) {
    if (!q.q || !q.explain) p.push(t.id + ': question text/explain missing');
    if (q.type === 'mc' && (q.options?.length !== 4 || new Set(q.options).size !== 4 || !(q.answer >= 0 && q.answer < 4))) p.push(t.id + ': bad mc: ' + q.q);
    if (q.type === 'order' && !(q.items?.length >= 3 && q.items.length <= 6)) p.push(t.id + ': bad order: ' + q.q);
    if (q.type === 'tf' && typeof q.answer !== 'boolean') p.push(t.id + ': bad tf: ' + q.q);
    if (!['mc', 'tf', 'order'].includes(q.type)) p.push(t.id + ': unknown type ' + q.type);
  }
  for (const ty of ['mc', 'tf', 'order']) if (!t.quiz?.some(q => q.type === ty)) p.push(t.id + ': missing ' + ty);
}
const txt = JSON.stringify(TOPICS);
for (const bad of ['$', '^', '\\\\', '\\frac']) if (txt.includes(bad)) p.push('forbidden text: ' + bad);
console.log(p.length ? p.join('\n') : 'OK');
process.exit(p.length ? 1 : 0);
