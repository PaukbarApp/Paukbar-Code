import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateTask, checkAnswer, KLAUSUR_TYPES } from '../../src/logic/klausur.js';
import { evalPoly, derive } from '../../src/logic/polynomial.js';

const near = (a, b) => Math.abs(a - b) < 1e-6;
const decimalsOk = c => c.every(v => near(Math.round(v * 100) / 100, v));

test('three Klausur types in class order', () => {
  assert.deepEqual(KLAUSUR_TYPES.map(t => [t.id, t.nr]), [['extrem4', 1], ['polydiv3', 2], ['wende3', 3]]);
});
test('polydiv3 tasks have integer roots that really are roots', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const t = generateTask('polydiv3', seed);
    assert.equal(t.coeffs.length, 4);
    assert.ok(decimalsOk(t.coeffs));
    assert.equal(t.answer.roots.length, 3);
    assert.equal(new Set(t.answer.roots).size, 3);
    for (const r of t.answer.roots) { assert.ok(Number.isInteger(r)); assert.ok(near(evalPoly(t.coeffs, r), 0)); }
    assert.ok(t.answer.roots.some(r => [-2, -1, 1, 2].includes(r)));
    assert.ok(t.steps.length >= 3);
  }
});
test('extrem4 tasks: extrema satisfy f\' = 0 and the kind matches f\'\'', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const t = generateTask('extrem4', seed);
    assert.equal(t.coeffs.length, 5);
    assert.ok(decimalsOk(t.coeffs), JSON.stringify(t.coeffs));
    assert.equal(t.answer.points.length, 3);
    const d1 = derive(t.coeffs), d2 = derive(d1);
    for (const p of t.answer.points) {
      assert.ok(near(evalPoly(d1, p.x), 0));
      assert.ok(near(evalPoly(t.coeffs, p.x), p.y));
      assert.equal(p.kind, evalPoly(d2, p.x) < 0 ? 'H' : 'T');
    }
    assert.ok(t.answer.points.some(p => p.x === 0), 'Ausklammern: x = 0 is an extremum');
    assert.ok(t.steps.length >= 4);
  }
});
test('wende3 tasks: f\'\'(x_W) = 0 and f\'\'\' ≠ 0 with integer x_W', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const t = generateTask('wende3', seed);
    assert.equal(t.coeffs.length, 4);
    assert.ok(decimalsOk(t.coeffs));
    const [w] = t.answer.points;
    assert.equal(w.kind, 'W');
    assert.ok(Number.isInteger(w.x) && Math.abs(w.x) <= 3);
    assert.ok(near(evalPoly(derive(derive(t.coeffs)), w.x), 0));
    assert.ok(evalPoly(derive(derive(derive(t.coeffs))), 0) !== 0);
    assert.ok(near(evalPoly(t.coeffs, w.x), w.y));
  }
});
test('same seed gives the same task; different seeds vary', () => {
  assert.deepEqual(generateTask('polydiv3', 42), generateTask('polydiv3', 42));
  const set = new Set(Array.from({ length: 20 }, (_, s) => JSON.stringify(generateTask('wende3', s + 1).coeffs)));
  assert.ok(set.size > 10);
});
test('checkAnswer accepts the right answer in any order and explains a wrong one', () => {
  const t = generateTask('polydiv3', 7);
  assert.equal(checkAnswer(t, { roots: [...t.answer.roots].reverse() }).correct, true);
  const wrong = checkAnswer(t, { roots: [t.answer.roots[0], t.answer.roots[1], 99] });
  assert.equal(wrong.correct, false);
  assert.ok(wrong.feedback.length > 0);
  const e = generateTask('extrem4', 3);
  assert.equal(checkAnswer(e, { points: e.answer.points.map(({ x, y }) => ({ x, y })) }).correct, true);
  assert.equal(checkAnswer(e, { points: [{ x: 0, y: 0 }] }).correct, false);
});
test('long division never shows an empty subtraction', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const lines = generateTask('polydiv3', seed).steps[1].lines;
    assert.ok(!lines.some(l => l.includes('−(0)')), `seed ${seed}: ${lines.join(' / ')}`);
  }
});
test('parseNum accepts comma, real minus and spaces', async () => {
  const { parseNum } = await import('../../src/logic/klausur.js');
  assert.equal(parseNum(' −2,5 '), -2.5);
  assert.equal(parseNum('-3'), -3);
  assert.equal(parseNum('4'), 4);
  assert.ok(Number.isNaN(parseNum('')));
  assert.ok(Number.isNaN(parseNum('abc')));
});
