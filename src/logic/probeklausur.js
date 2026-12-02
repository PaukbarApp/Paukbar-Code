// Mathe-Probeklausur (FOW 12, 90 min, 54 P.) like the class template: 1. Funktionsuntersuchung of a
// biquadratic function, 2. Ökonomische Anwendung (Monopol). Every exam comes from a seed with "nice"
// numbers (integers or simple roots) and a full solution path. Coefficient arrays: lowest degree first.
import { mulberry32 } from './klausur.js';
import { estimateGrade } from './grades.js';
import { evalPoly, derive, fromRoots, divideLinear, fmtNum, fmtExpr, fmtSubst } from './polynomial.js';

const MINUS = '−';
const pickFrom = rnd => arr => arr[Math.floor(rnd() * arr.length)];
const intIn = rnd => (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

// √d simplified: √12 → 2√3, √9 → 3.
function sqrtText(d) {
  const r = Math.sqrt(d);
  if (Number.isInteger(r)) return fmtNum(r);
  let k = 1, m = d;
  for (let f = Math.floor(Math.sqrt(d)); f > 1; f--) if (d % (f * f) === 0) { k = f; m = d / (f * f); break; }
  return `${k === 1 ? '' : k}√${m}`;
}
// c ± √d as text (c may be 0); perfect squares become two numbers.
function pmText(c, d) {
  const r = Math.sqrt(d);
  if (Number.isInteger(r)) return `${fmtNum(c - r)} und ${fmtNum(c + r)}`;
  return `${c === 0 ? '±' : `${fmtNum(c)} ± `}${sqrtText(d)}`;
}
// "x² − 2x − 8 = 0" without zero terms, and the pq line for it: x = −p/2 ± √((p/2)² − q).
const quadText = (P, Q) => `${fmtExpr([Q, P, 1])} = 0`;
function pqLine(P, Q) {
  const c = -P / 2;
  if (c === 0) return `x = ±√(${fmtNum(-Q)})`;
  return `x = ${fmtNum(c)} ± √(${fmtNum(c * c)} ${Q <= 0 ? '+' : MINUS} ${fmtNum(Math.abs(Q))})`;
}
// Grade from the exact share (66,7 % is below the 67 % mark); the shown percentage is rounded.
export const examGrade = (sum, total) => ({ pct: Math.round((sum / total) * 100), grade: estimateGrade((sum / total) * 100) });
const div = v => (v < 0 ? `(${fmtNum(v)})` : fmtNum(v));
const approx = v => (Number.isInteger(Math.round(v * 1e9) / 1e9) ? fmtNum(v) : `≈ ${fmtNum(v)}`);
const xfac = (f, inner) => (f === 1 ? `x(${inner})` : f === -1 ? `${MINUS}x(${inner})` : `${fmtNum(f)}x(${inner})`);

const FIRMS = [
  { name: 'Seifenmanufaktur „Schaumkrone“', prod: 'handgemachte Naturseifen' },
  { name: 'Kaffeerösterei „Bohnenglück“', prod: 'Spezialitätenkaffee in Kleinmengen' },
  { name: 'Imkerei „Goldtropfen“', prod: 'regionalen Bio-Honig' },
  { name: 'Brauerei „Hopfenhof“', prod: 'Craft-Bier aus der Region' },
  { name: 'Kerzenwerkstatt „Flammenspiel“', prod: 'handgezogene Bienenwachskerzen' },
  { name: 'Manufaktur „Holzliebe“', prod: 'Schneidebretter aus heimischem Holz' },
];

function analysis(rnd) {
  const pick = pickFrom(rnd), int = intIn(rnd);
  const s = pick([1, -1]), a = pick([0.25, 0.5]), k = pick([6, 9]), c = int(2, 12), r = pick([2, -2]);
  const x0 = pick([-3, -1, 1, 3].filter(v => v * v !== k)); // not at an extremum (slope 0)
  const b = 2 * a * k;
  const g = [c, 0, -s * b, 0, s * a];
  const g1 = derive(g), g2 = derive(g1), g3 = derive(g2);
  const lead = 4 * s * a; // g′(x) = lead · x · (x² − k)
  const yOut = c - s * a * k * k;
  const extrema = [{ x: 0, y: c, type: s > 0 ? 'H' : 'T' }, { x: -Math.sqrt(k), y: yOut, type: s > 0 ? 'T' : 'H' }, { x: Math.sqrt(k), y: yOut, type: s > 0 ? 'T' : 'H' }];
  const w2 = k / 3, yW = c - (5 * s * a * k * k) / 9;
  const inflections = [{ x: -Math.sqrt(w2), y: yW }, { x: Math.sqrt(w2), y: yW }];
  const m0 = evalPoly(g1, x0);
  const m = evalPoly(g1, r);
  const cubic = [-m, g1[1], 0, g1[3]]; // g′(x) − m
  const { q: quad } = divideLinear(cubic, r);
  const d = k - 3, cx = -r / 2;
  const xs = [r, cx - Math.sqrt(d), cx + Math.sqrt(d)];
  const G = t => `g(x) = ${fmtExpr(t)}`;
  const H = s > 0 ? 'H' : 'T', T = s > 0 ? 'T' : 'H';
  const parts = [
    { id: 'a', points: 2, text: 'Beschreibe das Verhalten der Funktionswerte von g für x → +∞ und x → −∞.',
      steps: [`Der Summand mit der höchsten Potenz bestimmt das Verhalten: ${fmtExpr([0, 0, 0, 0, s * a])}.`, `Gerader Grad (4) und ${s > 0 ? 'positiver' : 'negativer'} Leitkoeffizient.`],
      result: `Für x → ±∞ gilt g(x) → ${s > 0 ? '+∞' : '−∞'}.` },
    { id: 'b', points: 2, text: 'Untersuche den Graphen von g auf Symmetrie.',
      steps: ['In g(x) kommen nur gerade Exponenten vor (x⁴, x², x⁰).', 'Nachweis: g(−x) = g(x).'], result: 'Achsensymmetrisch zur y-Achse.' },
    { id: 'c', points: 2, text: 'Berechne den Schnittpunkt des Graphen von g mit der y-Achse.',
      steps: [`g(0) = ${fmtSubst(g, 0)} = ${fmtNum(c)}`], result: `Sy(0|${fmtNum(c)})` },
    { id: 'd', points: 11, text: 'Bestimme rechnerisch die Koordinaten der Hoch- und Tiefpunkte des Graphen von g.',
      steps: [
        `Ableitungen: g′(x) = ${fmtExpr(g1)}; g″(x) = ${fmtExpr(g2)}`,
        `Notwendige Bedingung: g′(x) = 0 ⇔ ${xfac(lead, `x² ${MINUS} ${k}`)} = 0`,
        `Stellen: x₁ = 0, x₂,₃ = ${pmText(0, k)}`,
        `Hinreichende Bedingung: g″(0) = ${fmtNum(evalPoly(g2, 0))} ${s > 0 ? '< 0 (Hochpunkt)' : '> 0 (Tiefpunkt)'}; g″(±${sqrtText(k)}) = ${fmtNum(evalPoly(g2, Math.sqrt(k)))} ${s > 0 ? '> 0 (Tiefpunkte)' : '< 0 (Hochpunkte)'}`,
        `Funktionswerte: g(0) = ${fmtNum(c)}; g(±${sqrtText(k)}) = ${fmtNum(yOut)}`,
      ],
      result: `${H}(0|${fmtNum(c)}), ${T}₁(${MINUS}${sqrtText(k)}|${fmtNum(yOut)}), ${T}₂(${sqrtText(k)}|${fmtNum(yOut)})` },
    { id: 'e', points: 7, text: 'Berechne die Koordinaten der Wendepunkte des Graphen von g.',
      steps: [
        `Notwendige Bedingung: g″(x) = 0 ⇔ ${fmtExpr(g2)} = 0 ⇔ x² = ${fmtNum(w2)}`,
        `Stellen: x = ${pmText(0, w2)}`,
        `Hinreichende Bedingung: g‴(x) = ${fmtExpr(g3)} ≠ 0 an beiden Stellen`,
        `Funktionswerte: g(±${sqrtText(w2)}) = ${fmtNum(yW)}`,
      ],
      result: `W₁(${MINUS}${sqrtText(w2)}|${fmtNum(yW)}), W₂(${sqrtText(w2)}|${fmtNum(yW)})` },
    { id: 'f', points: 2, text: `Bestimme die Steigung des Graphen von g an der Stelle x = ${fmtNum(x0)}.`,
      steps: [`g′(${fmtNum(x0)}) = ${fmtSubst(g1, x0)} = ${fmtNum(m0)}`], result: `m = ${fmtNum(m0)}` },
    { id: 'g', points: 4, text: `Berechne alle Stellen x, an denen der Graph von g die Steigung m = ${fmtNum(m)} hat.`,
      steps: [
        `Ansatz: g′(x) = ${fmtNum(m)} ⇔ ${fmtExpr(cubic)} = 0`,
        `Erste Lösung durch Raten: x₁ = ${fmtNum(r)}, denn ${fmtSubst(cubic, r)} = 0`,
        `Polynomdivision: (${fmtExpr(cubic)}) : (x ${r > 0 ? MINUS : '+'} ${Math.abs(r)}) = ${fmtExpr(quad)}`,
        `${quad[2] !== 1 ? `| : ${div(quad[2])} ⇒ ` : ''}${quadText(r, r * r - k)}`,
        `pq-Formel: ${pqLine(r, r * r - k)} = ${pmText(cx, d)}`,
      ],
      result: `x₁ = ${fmtNum(r)}, x₂,₃ = ${pmText(cx, d)} (${approx(xs[1])} und ${approx(xs[2])})` },
  ];
  return { task: { nr: 1, title: 'Funktionsuntersuchung', points: 30, intro: 'Gegeben ist die ganzrationale Funktion g mit', given: [G(g)], parts },
    check: { g, extrema, inflections, slopeAt: { x: x0, m: m0 }, slopeM: { m, xs } } };
}

function economics(rnd) {
  const pick = pickFrom(rnd), int = intIn(rnd);
  const firm = pick(FIRMS);
  const k3 = pick([0.5, 1]);
  // Given profit function for c): G = −k3 (x − s)(x − t)(x + n) with an integer maximum equation.
  let s = 2, t = 5, n = 4;
  for (let i = 0; i < 200; i++) {
    const S = int(1, 3), T = int(S + 2, S + 6), N = int(2, 8);
    if ((S + T - N) % 3 === 0 && (N * S + N * T - S * T) % 3 === 0) { s = S; t = T; n = N; break; }
  }
  const Gc = fromRoots([s, t, -n], -k3);
  const cap = t + int(2, 4);
  const xW = pick([2, 3, 4]);
  const k2 = 3 * k3 * xW, k1 = 3 * k3 * xW * xW + int(3, 10), kf = 5 * int(2, 8);
  const K = [kf, k1, -k2, k3];
  const p1 = pick([2, 3, 4]);
  // Price high enough that the firm can make a profit somewhere up to the capacity.
  let p0 = p1 * (cap + int(3, 8));
  const bestProfit = pp => { let m = -Infinity; for (let x = 0; x <= cap; x += 0.05) m = Math.max(m, evalPoly([-kf, pp - k1, -p1 + k2, -k3], x)); return m; };
  while (bestProfit(p0) <= 0) p0 += p1;
  const E = [0, p0, -p1];
  const Gp = [-kf, p0 - k1, -p1 + k2, -k3];
  const { q: quad } = divideLinear(Gc, s);
  const g1 = derive(Gc);
  const P = g1[1] / g1[2], Q = g1[0] / g1[2]; // x² + Px + Q = 0
  const c0 = -P / 2, D = c0 * c0 - Q;
  const xmax = c0 + Math.sqrt(D);
  const gMax = evalPoly(Gc, xmax);
  const g2 = derive(g1);
  const gCap = evalPoly(Gc, cap);
  const K1 = derive(K), K2 = derive(K1);
  const parts = [
    { id: 'a', points: 4, text: 'Stelle die Erlösfunktion E(x) und die Gewinnfunktion G(x) auf.',
      steps: [`E(x) = pN(x) · x = (${fmtExpr([p0, -p1])}) · x = ${fmtExpr(E)}`, `G(x) = E(x) ${MINUS} K(x) = (${fmtExpr(E)}) ${MINUS} (${fmtExpr(K)})`],
      result: `E(x) = ${fmtExpr(E)}; G(x) = ${fmtExpr(Gp)}` },
    { id: 'b', points: 7, text: 'Berechne den Punkt der Kostenfunktion, in dem der Übergang vom degressiven zum progressiven Kostenwachstum stattfindet.',
      steps: [`K′(x) = ${fmtExpr(K1)}; K″(x) = ${fmtExpr(K2)}; K‴(x) = ${fmtNum(6 * k3)}`, `Wendestelle: K″(x) = 0 ⇔ ${fmtExpr(K2)} = 0 ⇔ x = ${xW} (K‴(${xW}) = ${fmtNum(6 * k3)} ≠ 0)`,
        `Kostenwert: K(${xW}) = ${fmtSubst(K, xW)} = ${fmtNum(evalPoly(K, xW))}`],
      result: `W(${xW}|${fmtNum(evalPoly(K, xW))})` },
    { id: 'c', points: 11, text: `Im Folgenden gilt G(x) = ${fmtExpr(Gc)}. Die Gewinnschwelle liegt bei x = ${s} ME. Berechne die Gewinngrenze mithilfe der Polynomdivision sowie das Gewinnmaximum.`,
      steps: [`Gewinngrenze: (${fmtExpr(Gc)}) : (x ${MINUS} ${s}) = ${fmtExpr(quad)}`, `${fmtExpr(quad)} = 0 | : ${div(quad[2])} ⇒ ${quadText(n - t, -t * n)}`,
        `pq-Formel: ${pqLine(n - t, -t * n)} ⇒ x = ${t} (x = ${MINUS}${n} liegt nicht im ökonomischen Bereich)`,
        `Gewinnmaximum: G′(x) = ${fmtExpr(g1)} = 0 | : ${div(g1[2])} ⇒ ${quadText(P, Q)}`,
        `pq-Formel: ${pqLine(P, Q)} = ${pmText(c0, D)}; die größere Lösung ist die gesuchte Stelle`,
        `Hinreichende Bedingung: G″(x) = ${fmtExpr(g2)}; G″(${approx(xmax).replace('≈ ', '')}) ${approx(evalPoly(g2, xmax))} < 0 ⇒ Maximum`,
        `Maximaler Gewinn: G(${approx(xmax).replace('≈ ', '')}) ${approx(gMax)} GE`],
      result: `Gewinngrenze x = ${t} ME; Gewinnmaximum bei x = ${Number.isInteger(Math.sqrt(D)) ? fmtNum(xmax) : `${c0 === 0 ? '' : `${fmtNum(c0)} + `}${sqrtText(D)}`} ME (${approx(xmax)} ME), maximaler Gewinn ${approx(gMax)} GE` },
    { id: 'd', points: 2, text: `Berechne das Ergebnis für die Gewinnfunktion aus c), wenn an der Kapazitätsgrenze produziert wird, und bewerte es kurz.`,
      steps: [`G(${cap}) = ${fmtSubst(Gc, cap)} = ${fmtNum(gCap)}`], result: `G(${cap}) = ${fmtNum(gCap)} GE – ein Verlust: Die Kapazitätsgrenze liegt hinter der Gewinngrenze (${t} ME).` },
  ];
  return {
    task: { nr: 2, title: `Ökonomische Anwendungen (${firm.name.split(' ')[0]})`, points: 24,
      intro: `Die ${firm.name} stellt ${firm.prod} her und hat auf dem regionalen Markt eine Monopolstellung. Der Preis p (in GE pro ME) hängt von der Menge x (in ME) ab. Die Gesamtkosten K (in GE) beschreibt die Kostenfunktion (Kapazitätsgrenze: ${cap} ME):`,
      given: [`pN(x) = ${fmtExpr([p0, -p1])}`, `K(x) = ${fmtExpr(K)}`], parts },
    check: { E, K, G: Gp, kW: { x: xW, y: evalPoly(K, xW) }, Gc, xGS: s, xGG: t, xmax, gMax, cap, gCap, p0, p1 },
  };
}

export function mathExam(seed) {
  const rnd = mulberry32(seed);
  const a = analysis(rnd), b = economics(rnd);
  return { seed, nr: (seed % 90) + 10, minutes: 90, total: 54, tasks: [a.task, b.task], check: { ...a.check, ...b.check } };
}
