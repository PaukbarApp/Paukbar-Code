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
