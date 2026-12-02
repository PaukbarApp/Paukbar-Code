import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mathExam } from '../../src/logic/probeklausur.js';
import { evalPoly, derive } from '../../src/logic/polynomial.js';

const near = (a, b) => Math.abs(a - b) < 1e-6;

test('structure like the template: 90 minutes, 54 points, 7 + 4 parts', () => {
  const e = mathExam(1);
  assert.equal(e.minutes, 90);
  assert.equal(e.total, 54);
  assert.deepEqual(e.tasks.map(t => t.parts.map(p => p.points)), [[2, 2, 2, 11, 7, 2, 4], [4, 7, 11, 2]]);
  assert.deepEqual(e.tasks.map(t => t.points), [30, 24]);
  for (const t of e.tasks) for (const p of t.parts) assert.ok(p.text && p.steps.length && p.result, `${t.title} ${p.id}`);
  assert.ok(new Set(Array.from({ length: 20 }, (_, i) => mathExam(i + 1).tasks[0].given[0])).size > 5); // different functions
});

test('every generated exam is mathematically right (200 seeds)', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const { check: c } = mathExam(seed);
    seen.add(c.g.join());
    const g1 = derive(c.g), g2 = derive(g1), g3 = derive(g2);
    // extrema: g' = 0, type by g''
    for (const e of c.extrema) { assert.ok(near(evalPoly(g1, e.x), 0)); assert.ok(near(evalPoly(c.g, e.x), e.y)); assert.equal(e.type, evalPoly(g2, e.x) < 0 ? 'H' : 'T'); }
    assert.equal(c.extrema.length, 3);
    // inflection points: g'' = 0, g''' ≠ 0
    for (const w of c.inflections) { assert.ok(near(evalPoly(g2, w.x), 0)); assert.ok(Math.abs(evalPoly(g3, w.x)) > 1e-9); assert.ok(near(evalPoly(c.g, w.x), w.y)); }
    assert.ok(near(evalPoly(g1, c.slopeAt.x), c.slopeAt.m));
    // all places with slope m: exactly three different solutions, the guessed one is ±2
    assert.equal(new Set(c.slopeM.xs.map(x => x.toFixed(6))).size, 3);
    for (const x of c.slopeM.xs) assert.ok(near(evalPoly(g1, x), c.slopeM.m), `seed ${seed}`);
    assert.ok([2, -2].includes(c.slopeM.xs[0]));
    // economics
    const E = c.E, K = c.K, G = c.G, K2 = derive(derive(K));
    for (let x = 0; x <= c.cap; x += 0.5) { assert.ok(near(evalPoly(E, x) - evalPoly(K, x), evalPoly(G, x))); assert.ok(evalPoly(derive(K), x) > 0, 'costs always rise'); assert.ok(evalPoly([c.p0, -c.p1], x) > 0, 'price stays positive'); }
    assert.ok(near(evalPoly(K2, c.kW.x), 0)); assert.ok(near(evalPoly(K, c.kW.x), c.kW.y));
    const Gc = c.Gc;
    assert.ok(near(evalPoly(Gc, c.xGS), 0)); assert.ok(near(evalPoly(Gc, c.xGG), 0)); assert.ok(c.xGS < c.xmax && c.xmax < c.xGG);
    assert.ok(near(evalPoly(derive(Gc), c.xmax), 0)); assert.ok(evalPoly(derive(derive(Gc)), c.xmax) < 0);
    assert.ok(c.cap > c.xGG && near(evalPoly(Gc, c.cap), c.gCap) && c.gCap < 0);
  }
  assert.ok(seen.size > 20, `only ${seen.size} different functions`);
});

test('texts read like a German exam and use the app writing rules', () => {
  const e = mathExam(7);
  const all = JSON.stringify(e.tasks);
  assert.ok(!/[$^\\]/.test(all.replace(/\\n|\\"|\\u/g, '')), 'no $, ^ or backslash');
  assert.match(e.tasks[0].given[0], /^g\(x\) = /);
  assert.match(e.tasks[1].given.join(' '), /pN\(x\) = .*K\(x\) = /);
  assert.ok(e.tasks[1].parts[2].text.includes('Polynomdivision'));
});

test('review fixes: profit is possible, maximum profit is computed, no "0x" terms, no slope question at an extremum', async () => {
  const { examGrade } = await import('../../src/logic/probeklausur.js');
  for (let seed = 1; seed <= 400; seed++) {
    const e = mathExam(seed), c = e.check;
    let best = -Infinity;
    for (let x = 0; x <= c.cap; x += 0.05) best = Math.max(best, evalPoly(c.G, x));
    assert.ok(best > 0, `seed ${seed}: the firm never makes a profit`);
    assert.ok(Math.abs(c.gMax - evalPoly(c.Gc, c.xmax)) < 1e-6);
    const p2c = e.tasks[1].parts[2];
    assert.match(p2c.steps.join(' '), /G″\(/);
    assert.match(p2c.result, /maximaler Gewinn/);
    assert.notEqual(c.slopeAt.m, 0, `seed ${seed}: slope 0 asked`);
    const text = JSON.stringify(e.tasks);
    assert.ok(!/[+−] 0x|√\(0 \+/.test(text), `seed ${seed}: zero term shown`);
  }
  assert.equal(examGrade(36, 54).grade, 4); // 66,7 % is below 67 %
  assert.equal(examGrade(16, 54).grade, 6); // 29,6 % is below 30 %
  assert.equal(examGrade(54, 54).grade, 1);
  assert.equal(examGrade(36, 54).pct, 67); // shown rounded
});
