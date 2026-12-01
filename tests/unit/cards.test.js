import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardsForTopic, dueCards, INTERVALS } from '../../src/logic/cards.js';
import { defaultState } from '../../src/state/schema.js';
import * as A from '../../src/state/actions.js';

const topic = {
  id: 't1', title: 'T', short: 's',
  sheet: { overview: { text: 'x', merksatz: 'm' }, mustKnow: ['**Marktanteil** = Absatzvolumen ÷ Marktvolumen · 100 %', '**Cash Cows:** hoher Marktanteil, geringes Wachstum', 'ohne Fachbegriff am Anfang'], example: { task: 'a', steps: ['b'], result: 'c' }, traps: ['t'], checklist: ['c'] },
  quiz: [
    { type: 'mc', q: 'Was ist 2 + 2?', options: ['3', '4', '5', '6'], answer: 1, explain: 'Weil.' },
    { type: 'tf', q: 'Die Erde ist flach.', answer: false, explain: 'Sie ist rund.' },
    { type: 'order', q: 'Ordne.', items: ['eins', 'zwei', 'drei'], explain: 'So.' },
  ],
};

test('cards come from bold terms and quiz questions', () => {
  const cards = cardsForTopic(topic);
  assert.deepEqual(cards.map(c => c.id), ['t1#k0', 't1#k1', 't1#q0', 't1#q1', 't1#q2']);
  assert.equal(cards[0].front, 'Marktanteil');
  assert.equal(cards[0].back, 'Absatzvolumen ÷ Marktvolumen · 100 %');
  assert.equal(cards[1].front, 'Cash Cows');
  assert.equal(cards[1].back, 'hoher Marktanteil, geringes Wachstum');
  assert.match(cards[2].back, /^\*\*4\*\*/);
  assert.match(cards[3].back, /Falsch/);
  assert.match(cards[4].back, /1\. eins/);
});
test('Leitner boxes: known moves up, unknown resets, due dates follow intervals', () => {
  const T = '2026-12-01';
  let s = A.reviewCard(defaultState(), 't1#k0', true, T);
  assert.deepEqual(s.cards['t1#k0'], { box: 2, due: '2026-12-02' });
  assert.equal(s.xp, 2);
  s = A.reviewCard(s, 't1#k0', true, '2026-12-02');
  assert.deepEqual(s.cards['t1#k0'], { box: 3, due: '2026-12-04' });
  s = A.reviewCard(s, 't1#k0', false, '2026-12-04');
  assert.deepEqual(s.cards['t1#k0'], { box: 1, due: '2026-12-04' });
  assert.deepEqual(INTERVALS, [0, 1, 2, 4, 7, 14]);
});
test('dueCards: new cards and cards due today or earlier', () => {
  const cards = cardsForTopic(topic);
  const progress = { 't1#k0': { box: 2, due: '2026-12-05' }, 't1#k1': { box: 2, due: '2026-12-01' } };
  assert.deepEqual(dueCards(cards, progress, '2026-12-01').map(c => c.id), ['t1#k1', 't1#q0', 't1#q1', 't1#q2']);
});
