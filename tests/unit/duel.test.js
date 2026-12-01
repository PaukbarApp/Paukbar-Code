import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duelPoints, nextExamTopics, buildDuel, duelPlayable, DUEL_ANSWER_MS } from '../../src/logic/duel.js';
import { pickRandomQuestions } from '../../src/logic/insights.js';
import { mulberry32 } from '../../src/logic/klausur.js';
import { getTopic } from '../../src/content/catalog.js';
import { defaultState } from '../../src/state/schema.js';
import * as A from '../../src/state/actions.js';

const T = '2026-12-02';

test('points: right = 100 + up to 50 for speed within 20 s, wrong = 0 (like the server)', () => {
  assert.equal(DUEL_ANSWER_MS, 20000);
  assert.equal(duelPoints(true, 0), 150);
  assert.equal(duelPoints(true, 10000), 125);
  assert.equal(duelPoints(true, 20000), 100);
  assert.equal(duelPoints(true, 30000), 100);
  assert.equal(duelPoints(true, -5), 150);
  assert.equal(duelPoints(false, 0), 0);
});

test('next exam: the first upcoming exam with known topics', () => {
  let s = A.addEntry(defaultState(), { kind: 'exam', subjectId: 'lg2', title: 'LG 2', date: '2026-12-10', topicIds: [] });
  s = A.addEntry(s, { kind: 'exam', subjectId: 'mathe', title: 'Alt', date: '2026-11-20', topicIds: ['ma-lgs'] });
  s = A.addEntry(s, { kind: 'homework', subjectId: 'mathe', title: 'HA', date: '2026-12-03', topicIds: ['ma-lgs'] });
  assert.equal(nextExamTopics(s, T), null);
  s = A.addEntry(s, { kind: 'exam', subjectId: 'mathe', title: 'Mathe', date: '2026-12-07', topicIds: ['ma-kubisch', 'gibt-es-nicht'] });
  const n = nextExamTopics(s, T);
  assert.equal(n.entry.title, 'Mathe');
  assert.deepEqual(n.topicIds, ['ma-kubisch']);
});

test('random questions can be limited to topics', () => {
  const items = pickRandomQuestions(defaultState(), { count: 15, level: 'mittel', topicIds: ['ma-kubisch'] }, mulberry32(4));
  assert.ok(items.length <= 6 && items.length > 0);
  assert.ok(items.every(i => i.topicId === 'ma-kubisch'));
});

test('build a duel: scope topic / subject / next exam, settings with label and build', () => {
  const st = defaultState();
  const topic = buildDuel(st, T, { scope: 'topic', id: 'ma-kubisch', count: 15, level: 'leicht', build: 'b1' }, mulberry32(1));
  assert.ok(topic.questions.length < 15, 'a topic has fewer questions than 15');
  assert.ok(topic.questions.every(q => q.topicId === 'ma-kubisch' && Number.isInteger(q.qi) && !('type' in q)));
  assert.equal(topic.settings.label, getTopic('ma-kubisch').topic.title.replace(/\*\*/g, ''));
  assert.deepEqual([topic.settings.scope, topic.settings.id, topic.settings.level, topic.settings.build], ['topic', 'ma-kubisch', 'leicht', 'b1']);
  assert.equal(topic.settings.count, topic.questions.length); // shows what the duel really has
  const subj = buildDuel(st, T, { scope: 'subject', id: 'lg4', count: 10, level: 'mittel', build: null }, mulberry32(2));
  assert.equal(subj.questions.length, 10);
  assert.ok(subj.questions.every(q => getTopic(q.topicId).subject.id === 'lg4'));
  assert.equal(subj.settings.label, 'Wirtschaftspolitik (LG 4)');
  const s = A.addEntry(st, { kind: 'exam', subjectId: 'mathe', title: 'Mathe-Klausur', date: '2026-12-07', topicIds: ['ma-kubisch', 'ma-lgs'] });
  const exam = buildDuel(s, T, { scope: 'exam', count: 5, level: 'schwer', build: 'b1' }, mulberry32(3));
  assert.equal(exam.questions.length, 5);
  assert.ok(exam.questions.every(q => ['ma-kubisch', 'ma-lgs'].includes(q.topicId)));
  assert.equal(exam.settings.label, 'Mathe-Klausur');
  assert.equal(buildDuel(st, T, { scope: 'exam', count: 5, level: 'leicht' }).questions.length, 0);
});

test('a duel is playable only with the same app version and all questions present', () => {
  const duel = { settings: { build: 'b1' }, questions: [{ topicId: 'ma-kubisch', qi: 0 }] };
  assert.equal(duelPlayable(duel, 'b1'), 'ok');
  assert.equal(duelPlayable(duel, null), 'ok'); // preview/test pages have no build id
  assert.equal(duelPlayable({ ...duel, settings: {} }, 'b1'), 'ok');
  assert.equal(duelPlayable(duel, 'b2'), 'update');
  assert.equal(duelPlayable({ ...duel, questions: [{ topicId: 'ma-kubisch', qi: 40 }] }, 'b1'), 'update');
  assert.equal(duelPlayable({ ...duel, questions: [{ topicId: 'neu-xyz', qi: 0 }] }, 'b1'), 'update');
});
