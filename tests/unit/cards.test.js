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

test('cards come from the bold terms only (quiz questions stay in the quiz)', () => {
  const cards = cardsForTopic(topic);
  assert.deepEqual(cards.map(c => c.id), ['t1#k0', 't1#k1']);
  assert.equal(cards[0].front, 'Marktanteil');
  assert.equal(cards[0].back, 'Absatzvolumen ÷ Marktvolumen · 100 %');
  assert.equal(cards[1].front, 'Cash Cows');
  assert.equal(cards[1].back, 'hoher Marktanteil, geringes Wachstum');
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
  assert.deepEqual(dueCards(cards, progress, '2026-12-01').map(c => c.id), ['t1#k1']);
});

test('Karteikarten: only key terms (no quiz questions), each can be shown the other way round', async () => {
  const { cardsForTopic, cardFaces } = await import('../../src/logic/cards.js');
  const { getTopic } = await import('../../src/content/catalog.js');
  const cards = cardsForTopic(getTopic('bv-nachfrage').topic);
  assert.ok(cards.length >= 4 && cards.every(c => c.kind === 'term'));
  const c = cards[0];
  assert.deepEqual(cardFaces(c, false), { label: 'Begriff', front: c.front, back: c.back });
  assert.deepEqual(cardFaces(c, true), { label: 'Was ist gemeint?', front: c.back, back: `**${c.front}**` });
});

test('a card is only turned round when the explanation does not give the term away', async () => {
  const { canReverse } = await import('../../src/logic/cards.js');
  assert.equal(canReverse({ front: 'Skimming', back: 'Beim **Skimming** liest du quer.' }), false);
  assert.equal(canReverse({ front: 'Marktanteil', back: 'Absatz ÷ Marktvolumen' }), true);
});
