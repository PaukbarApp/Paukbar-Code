import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KI_FREE_PER_DAY, kiRemaining, tutorInstructions, buildTurns, buildCheckTurns, ask, askAndCount } from '../../src/ai/tutor.js';
import { defaultState } from '../../src/state/schema.js';
import { consumeKi, setPremium } from '../../src/state/actions.js';

const T = '2026-11-30';
const ctx = { degree: 'fachabi', track: 'wirtschaft', topicTitle: 'Polynomdivision' };

test('quota: 5 per day, resets next day, premium unlimited', () => {
  assert.equal(KI_FREE_PER_DAY, 5);
  let s = defaultState();
  assert.equal(kiRemaining(s, T), 5);
  s = consumeKi(s, T);
  assert.equal(kiRemaining(s, T), 4);
  assert.equal(kiRemaining(s, '2026-12-01'), 5);
  assert.equal(kiRemaining(setPremium(s, true), T), Infinity);
});
test('instructions mention level, topic and no LaTeX', () => {
  const i = tutorInstructions(ctx);
  assert.match(i, /Fachabi/);
  assert.match(i, /Polynomdivision/);
  assert.match(i, /kein LaTeX/i);
});
test('buildTurns prefixes instructions to the first user turn and ends on user', () => {
  const turns = buildTurns([{ role: 'user', text: 'Hallo' }], ctx);
  assert.equal(turns.length, 1);
  assert.equal(turns[0].role, 'user');
  assert.ok(turns[0].content.startsWith(tutorInstructions(ctx)));
  assert.ok(turns[0].content.endsWith('Hallo'));
});
test('buildTurns keeps at most 12 turns and starts with user', () => {
  const h = Array.from({ length: 31 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: 'm' + i }));
  const turns = buildTurns(h, ctx);
  assert.ok(turns.length <= 12);
  assert.equal(turns[0].role, 'user');
  assert.equal(turns.at(-1).role, 'user');
  assert.ok(turns.at(-1).content.endsWith('m30'));
});
test('buildCheckTurns includes the model solution and the student text', () => {
  const task = { title: 'Polynomdivision', prompt: 'Bestimme alle Nullstellen von f(x) = x³ − 6x² + 11x − 6.', steps: [{ title: 'Schritt 1', lines: ['x₁ = 1'] }] };
  const [turn] = buildCheckTurns(task, 'mein Weg');
  assert.equal(turn.role, 'user');
  assert.match(turn.content, /x₁ = 1/);
  assert.match(turn.content, /mein Weg/);
});
test('ask maps errors and absence', async () => {
  assert.deepEqual(await ask(null, [{ role: 'user', content: 'x' }]), { ok: false, reason: 'unavailable' });
  const rej = code => async () => { throw { code, message: 'm', text: 'teil' }; };
  assert.equal((await ask(rej('not_granted'), [])).reason, 'declined');
  assert.equal((await ask(rej('rate_limited'), [])).reason, 'limit');
  assert.equal((await ask(rej('cancelled'), [])).reason, 'cancelled');
  assert.equal((await ask(rej('weird'), [])).reason, 'error');
  let seen;
  const ok = async (input, opts) => { seen = opts; opts.onText?.({ text: 'hi', delta: 'hi' }); return { text: 'hi', truncated: false }; };
  assert.deepEqual(await ask(ok, [{ role: 'user', content: 'x' }], { onText: () => {} }), { ok: true, text: 'hi' });
  assert.equal(seen.cache, false);
});
test('failed ask does not consume quota', async () => {
  const s = defaultState();
  const bad = async () => { throw { code: 'rate_limited', message: 'm' }; };
  const r1 = await askAndCount(s, T, bad, [{ role: 'user', content: 'x' }]);
  assert.equal(r1.result.reason, 'limit');
  assert.equal(r1.state.ki.count, 0);
  const good = async () => ({ text: 'ok', truncated: false });
  const r2 = await askAndCount(s, T, good, [{ role: 'user', content: 'x' }]);
  assert.equal(r2.state.ki.count, 1);
});
test('no daily limit while premium is switched off', async () => {
  const { kiAllowance } = await import('../../src/ai/tutor.js');
  let s = defaultState();
  for (let i = 0; i < 9; i++) s = consumeKi(s, T);
  assert.equal(kiAllowance(s, T, false), Infinity);
  assert.equal(kiAllowance(s, T, true), 0);
});
