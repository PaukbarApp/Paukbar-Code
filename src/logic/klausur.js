import { evalPoly, derive, fromRoots, divideLinear, fmtNum, fmtExpr, fmtPoly, fmtPoint, fmtSubst } from './polynomial.js';

export const KLAUSUR_TYPES = [
  { id: 'extrem4', label: 'Extrempunkte (4. Grad)', nr: 1 },
  { id: 'polydiv3', label: 'Polynomdivision (3. Grad)', nr: 2 },
  { id: 'wende3', label: 'Wendepunkt (3. Grad)', nr: 3 },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
const linFactor = r => (r < 0 ? `(x + ${fmtNum(-r)})` : `(x ${'−'} ${fmtNum(r)})`);
const near = (a, b) => Math.abs(a - b) < 0.011;

// pq-Formel lines for 0 = x² + px + q (already normalised); returns [lines, [xPlus, xMinus]].
function pqLines(p, q, idx = '₂,₃', names = ['x₂', 'x₃']) {
  const h = -p / 2;
  const disc = (p / 2) ** 2 - q;
  const root = Math.sqrt(disc);
  const lines = [
    `0 = ${fmtExpr([q, p, 1])}   (p = ${fmtNum(p)} und q = ${fmtNum(q)})`,
    `x${idx} = ${fmtNum(h)} ± √(${fmtNum((p / 2) ** 2)} ${q < 0 ? '+' : '−'} ${fmtNum(Math.abs(q))}) = ${fmtNum(h)} ± √${fmtNum(disc)} = ${fmtNum(h)} ± ${fmtNum(root)}`,
    `${names[0]} = ${fmtNum(h + root)}; ${names[1]} = ${fmtNum(h - root)}`,
  ];
  return [lines, [h + root, h - root]];
}

function polydiv3(rnd) {
  const r1 = pick(rnd, [1, -1, 2, -2]);
  const pool = [-4, -3, -2, -1, 1, 2, 3, 4].filter(x => x !== r1);
  const r2 = pick(rnd, pool);
  const r3 = pick(rnd, pool.filter(x => x !== r2));
  const a = pick(rnd, [1, 1, 1, 2, -1]);
  const coeffs = fromRoots([r1, r2, r3], a);
  const tries = [1, -1, 2, -2];
  const first = tries.find(t => evalPoly(coeffs, t) === 0);
  const tryLines = [];
  for (const t of tries) {
    const v = evalPoly(coeffs, t);
    tryLines.push(`f(${fmtNum(t)}) = ${fmtSubst(coeffs, t)} = ${fmtNum(v)}`);
    if (t === first) break;
  }
  const { q } = divideLinear(coeffs, first);
  const [a3, a2, a1, a0] = [coeffs[3], coeffs[2], coeffs[1], coeffs[0]];
  const b1 = a2 + first * a3, b0 = a1 + first * b1;
  const divLines = [
    `(${fmtExpr(coeffs)}) : ${linFactor(first)} = ${fmtExpr(q)}`,
    `−(${fmtExpr([0, 0, -a3 * first, a3])})`,
    ...(b1 !== 0 ? [`      ${fmtExpr([0, a1, b1])}`, `   −(${fmtExpr([0, -b1 * first, b1])})`] : []),
    `            ${fmtExpr([a0, b0])}`,
    `         −(${fmtExpr([-b0 * first, b0])})`,
    '                 0',
  ];
  const lead = q[2];
  const norm = [q[0] / lead, q[1] / lead];
  const [pq, [xa, xb]] = pqLines(norm[1], norm[0]);
  const pqHead = lead !== 1 ? [`0 = ${fmtExpr(q)}   | : ${lead < 0 ? `(${fmtNum(lead)})` : fmtNum(lead)}`] : [];
  return {
    coeffs,
    title: 'Polynomdivision (3. Grad)',
    prompt: `Berechne alle Nullstellen von ${fmtPoly(coeffs)}.`,
    steps: [
      { title: 'Schritt 1: Erste Nullstelle durch Ausprobieren finden', lines: ['Ansatz: f(x) = 0', `Teiler des Absolutglieds ${fmtNum(a0)} ausprobieren:`, ...tryLines, `x₁ = ${fmtNum(first)}`] },
      { title: 'Schritt 2: Polynomdivision durchführen', lines: divLines },
      { title: 'Schritt 3: p-q-Formel anwenden', lines: [...pqHead, ...pq] },
      { title: 'Ergebnis', lines: [`x₁ = ${fmtNum(first)}; x₂ = ${fmtNum(xa)}; x₃ = ${fmtNum(xb)}`] },
    ],
    answer: { roots: [first, xa, xb] },
  };
}

function extrem4(rnd) {
  let r, s;
  do {
    r = pick(rnd, [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
    s = pick(rnd, [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
  } while (r === s || (r + s) % 3 !== 0 || r + s === 0);
  const k = pick(rnd, [1, 1, -1]);
  const c = pick(rnd, [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
  const coeffs = [c, 0, (k * r * s) / 2, (-k * (r + s)) / 3, k / 4];
  const d1 = derive(coeffs), d2 = derive(d1);
  const inner = [d1[1], d1[2], d1[3]];
  const [pq, [xa, xb]] = pqLines(inner[1] / inner[2], inner[0] / inner[2]);
  const xs = [0, xa, xb];
  const points = xs.map(x => ({ kind: evalPoly(d2, x) < 0 ? 'H' : 'T', x, y: evalPoly(coeffs, x) }));
  const names = ['x₁', 'x₂', 'x₃'];
  return {
    coeffs,
    title: 'Extrempunkte (4. Grad)',
    prompt: `Berechne alle Extrempunkte (Hoch- und Tiefpunkte) des Graphen von ${fmtPoly(coeffs)}. Weise die Art mit der 2. Ableitung nach.`,
    steps: [
      { title: 'Schritt 1: 1. und 2. Ableitung bilden', lines: [fmtPoly(d1, 'f', 1), fmtPoly(d2, 'f', 2)] },
      { title: 'Schritt 2: Nullstellen der 1. Ableitung berechnen', lines: ["Ansatz: f'(x) = 0", `0 = ${fmtExpr(d1)}`, `0 = x · (${fmtExpr(inner)})`, 'x₁ = 0', ...(inner[2] !== 1 ? [`0 = ${fmtExpr(inner)}   | : (${fmtNum(inner[2])})`] : []), ...pq] },
      { title: 'Schritt 3: Überprüfen, ob Hoch- oder Tiefpunkt vorliegt', lines: points.map((p, i) => `f''(${names[i]}) = f''(${fmtNum(p.x)}) = ${fmtNum(evalPoly(d2, p.x))} ${p.kind === 'H' ? '< 0 → Hochpunkt' : '> 0 → Tiefpunkt'}`) },
      { title: 'Schritt 4: y-Koordinaten berechnen', lines: points.map(p => `f(${fmtNum(p.x)}) = ${fmtNum(p.y)} → ${fmtPoint(p.kind, p.x, p.y)}`) },
    ],
    answer: { points },
  };
}

function wende3(rnd) {
  const a = pick(rnd, [1, -1, 0.5, 2, 1]);
  const xw = pick(rnd, [-3, -2, -1, 0, 1, 2, 3]);
  const b = -3 * a * xw;
  const c = pick(rnd, [-9, -6, -4, -3, -2, 0, 1, 2, 3, 5, 6, 9]);
  const d = pick(rnd, [-8, -5, -3, -2, -1, 0, 1, 2, 4, 6]);
  const coeffs = [d, c, b, a];
  const d1 = derive(coeffs), d2 = derive(d1), d3 = derive(d2);
  const y = evalPoly(coeffs, xw);
  const s = d2[1], t = d2[0];
  const div = s < 0 ? `(${fmtNum(s)})` : fmtNum(s);
  const solve = t !== 0
    ? [`0 = ${fmtExpr(d2)}   | ${t < 0 ? '+' : '−'} ${fmtNum(Math.abs(t))}`, `${fmtExpr([0, s])} = ${fmtNum(-t)}   | : ${div}`, `x = ${fmtNum(xw)}`]
    : [`0 = ${fmtExpr(d2)}   | : ${div}`, 'x = 0'];
  return {
    coeffs,
    title: 'Wendepunkt (3. Grad)',
    prompt: `Berechne den Wendepunkt des Graphen von ${fmtPoly(coeffs)}. Prüfe notwendige und hinreichende Bedingung.`,
    steps: [
      { title: 'Schritt 1: Ableitungsfunktionen bilden', lines: [fmtPoly(d1, 'f', 1), fmtPoly(d2, 'f', 2), fmtPoly(d3, 'f', 3)] },
      { title: 'Schritt 2: Nullstelle der 2. Ableitung berechnen', lines: ["Ansatz: f''(x) = 0", ...solve] },
      { title: 'Schritt 3: Überprüfen, ob die 3. Ableitung ungleich null ist', lines: [`f'''(${fmtNum(xw)}) = ${fmtNum(d3[0])} ≠ 0`] },
      { title: 'Schritt 4: y-Koordinate berechnen', lines: [`f(${fmtNum(xw)}) = ${fmtSubst(coeffs, xw)} = ${fmtNum(y)}`, `Lösung: ${fmtPoint('W', xw, y)}`] },
    ],
    answer: { points: [{ kind: 'W', x: xw, y }] },
  };
}

const GEN = { polydiv3, extrem4, wende3 };
export function generateTask(type, seed) {
  const task = GEN[type](mulberry32(seed));
  return { type, seed, ...task };
}

export function checkAnswer(task, input) {
  const feedback = [];
  if (task.answer.roots) {
    const left = [...task.answer.roots];
    for (const r of input.roots || []) {
      const i = left.findIndex(x => near(x, r));
      if (i >= 0) left.splice(i, 1);
      else feedback.push(`x = ${fmtNum(r)} ist keine Nullstelle.`);
    }
    if (left.length) feedback.push(left.length === 1 ? 'Eine Nullstelle fehlt noch.' : `Es fehlen noch ${left.length} Nullstellen.`);
  } else {
    const left = [...task.answer.points];
    for (const p of input.points || []) {
      const i = left.findIndex(q => near(q.x, p.x) && near(q.y, p.y));
      if (i >= 0) left.splice(i, 1);
      else feedback.push(`(${fmtNum(p.x)}|${fmtNum(p.y)}) ist kein gesuchter Punkt. Prüfe x und y.`);
    }
    if (left.length) feedback.push(left.length === 1 ? 'Ein Punkt fehlt noch.' : `Es fehlen noch ${left.length} Punkte.`);
  }
  return { correct: feedback.length === 0, feedback };
}

// '−2,5' → -2.5; empty or invalid → NaN.
export function parseNum(str) {
  const t = String(str ?? '').trim().replace(/\u2212/g, '-').replace(',', '.');
  return t === '' ? NaN : Number(t);
}
