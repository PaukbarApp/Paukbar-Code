import { test } from 'node:test';
import assert from 'node:assert/strict';
import { termsOf, generatedQuestions, practiceSet, optionOrder, mixGenerated } from '../../src/logic/practice.js';
import { getTopic, SUBJECTS } from '../../src/content/catalog.js';
import { mulberry32 } from '../../src/logic/klausur.js';
import { isRight } from '../../src/ui/Quiz.js';

const T = 'bv-nachfrage';
const topic = getTopic(T).topic;

test('terms come from the bold key points of the Lernzettel', () => {
  const t = termsOf(topic);
  assert.ok(t.length >= 4);
  assert.ok(t.every(x => x.term && x.def && !x.term.includes('*')));
});

test('generated questions for every topic are sound: unique options, valid answers, right answer really right', () => {
  let total = 0;
  for (const s of SUBJECTS) for (const tp of s.topics) {
    const terms = termsOf(tp);
    for (const seed of [1, 2, 3]) {
      for (const q of generatedQuestions(tp.id, mulberry32(seed))) {
        total++;
        assert.equal(new Set(q.options).size, q.options.length, `${tp.id}: doubled option`);
        assert.ok(q.options.length >= 2 && q.options.length <= 4, `${tp.id}: ${q.options.length} options`);
        if (q.type === 'mc') {
          assert.ok(q.answer >= 0 && q.answer < q.options.length);
          const right = q.options[q.answer];
          assert.ok(terms.some(x => x.term === right || x.def === right), `${tp.id}: right answer not from the topic`);
          if (q.kind === 'term') assert.equal(q.options.filter(o => terms.some(x => x.term === o && x.def === q.def)).length, 1, `${tp.id}: two right terms`);
        } else {
          assert.equal(q.type, 'multi');
          assert.ok(q.answers.length >= 2 && q.answers.length < q.options.length);
          const own = new Set(terms.map(x => x.term));
          q.answers.forEach(i => assert.ok(own.has(q.options[i]), `${tp.id}: wrong "right" option`));
          q.options.forEach((o, i) => { if (!q.answers.includes(i)) assert.ok(!own.has(o), `${tp.id}: distractor from the topic`); });
        }
        assert.ok(q.q && q.explain);
      }
    }
  }
  assert.ok(total > 300, `only ${total} generated questions`);
});

test('few terms: no broken questions', () => {
  const tiny = { id: 'x', title: 'Mini', sheet: { overview: { text: '' }, mustKnow: ['**Eins:** erste Sache'] }, quiz: [] };
  assert.deepEqual(termsOf(tiny).map(x => x.term), ['Eins']);
});

test('practice set: 8 questions, handwritten and generated mixed, no doubles', () => {
  const set = practiceSet(T, 8, mulberry32(4));
  assert.equal(set.length, 8);
  assert.ok(set.some(it => Number.isInteger(it.qi)) && set.some(it => it.q));
  const keys = set.map(it => (it.q ? it.q.q : `${it.topicId}#${it.qi}`));
  assert.equal(new Set(keys).size, keys.length);
});

test('option order: a fixed shuffle per seed, different between attempts', () => {
  const a = optionOrder(4, 1), b = optionOrder(4, 1);
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort(), [0, 1, 2, 3]);
  const seen = new Set(Array.from({ length: 20 }, (_, s) => optionOrder(4, s + 10).join('')));
  assert.ok(seen.size > 3);
});

test('random exam: about a third generated, the rest stays', () => {
  const items = Array.from({ length: 9 }, (_, i) => ({ topicId: T, qi: i % 6 }));
  const mixed = mixGenerated(items, mulberry32(5));
  assert.equal(mixed.length, 9);
  assert.equal(mixed.filter(it => it.q).length, 3);
});

test('multiple choice with several right answers: only the exact selection counts', () => {
  const q = { type: 'multi', options: ['a', 'b', 'c', 'd'], answers: [0, 2] };
  assert.equal(isRight(q, null, [2, 0]), true);
  assert.equal(isRight(q, null, [0]), false);
  assert.equal(isRight(q, null, [0, 1, 2]), false);
});

const HEADING = /^(definition|vorteile?|nachteile?|grenzen|eckdaten|inhalt in kürze|concept-map|formulierungshilfen)$|–|\?|\b(schritt|fall)\s*\d/i;
const subjectTerms = id => new Set(getTopic(id).subject.topics.flatMap(t => termsOf(t)).map(x => x.term.toLowerCase()));

test('review fixes: multi distractors never come from the same subject; no headings; short definitions; answer not given away', () => {
  for (const s of SUBJECTS) for (const tp of s.topics) for (let seed = 1; seed <= 25; seed++) {
    const qs = generatedQuestions(tp.id, mulberry32(seed));
    const same = subjectTerms(tp.id);
    const asked = [];
    for (const q of qs) {
      q.options.forEach(o => assert.ok(!HEADING.test(o) || q.kind === 'def', `${tp.id}: heading "${o}" as an option`));
      if (q.kind === 'multi') q.options.forEach((o, i) => { if (!q.answers.includes(i)) assert.ok(!same.has(o.toLowerCase()), `${tp.id} seed ${seed}: "${o}" from the same subject`); });
      if (q.kind === 'def') { q.options.forEach(o => assert.ok(o.length <= 160, `${tp.id}: option of ${o.length} chars`)); asked.push(q.term); }
      if (q.kind === 'term') { assert.ok(!q.def.toLowerCase().includes(q.options[q.answer].toLowerCase()), `${tp.id}: answer inside the question`); asked.push(q.options[q.answer]); }
    }
    assert.equal(new Set(asked).size, asked.length, `${tp.id} seed ${seed}: a term asked twice`);
  }
});

test('the regressions from the review are gone', () => {
  for (const [id, seed, bad] of [['bv-nachfrage', 1, 'Bestimmungsfaktoren der Nachfrage'], ['bv-preis', 20, 'Lenkungsfunktion'], ['bi-zelle', 2, 'Chloroplast – Funktion'], ['de-sachtext', 2, 'Einleitung – formale Angaben']]) {
    const multi = generatedQuestions(id, mulberry32(seed)).find(q => q.kind === 'multi');
    if (multi) assert.ok(!multi.options.some((o, i) => o === bad && !multi.answers.includes(i)), `${id}: ${bad} marked wrong`);
  }
});

test('2–3 terms: questions still sound, Leicht gets no several-right-answers questions', () => {
  const g = getTopic('bv-nachfrage').topic;
  const few = { ...g, sheet: { ...g.sheet, mustKnow: g.sheet.mustKnow.slice(0, 2) } };
  assert.ok(termsOf(few).length <= 2);
  const items = Array.from({ length: 30 }, (_, i) => ({ topicId: 'bv-nachfrage', qi: i % 6 }));
  for (let seed = 1; seed < 10; seed++) assert.ok(mixGenerated(items, mulberry32(seed), 1 / 3, 'leicht').every(it => !it.q || it.q.type === 'mc'));
});
