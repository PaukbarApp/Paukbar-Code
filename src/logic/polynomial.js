// Polynomials as coefficient arrays, lowest degree first: [c0, c1, c2, ...].
const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
const sup = k => String(k).split('').map(d => SUP[d]).join('');
const clean = v => Math.round(v * 1e9) / 1e9;
const MINUS = '−';

export const evalPoly = (c, x) => clean(c.reduceRight((acc, v) => acc * x + v, 0));
export const derive = c => (c.length > 1 ? c.slice(1).map((v, i) => clean(v * (i + 1))) : [0]);
export function mulPoly(a, b) {
  const out = Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] += x * y; }));
  return out.map(clean);
}
export const fromRoots = (roots, a = 1) => roots.reduce((p, r) => mulPoly(p, [-r, 1]), [a]);
export function divideLinear(c, r) {
  const n = c.length - 1;
  const q = Array(n).fill(0);
  let carry = c[n];
  for (let k = n - 1; k >= 0; k--) { q[k] = clean(carry); carry = clean(c[k] + r * carry); }
  return { q, rest: carry };
}

export function fmtNum(n) {
  const r = Math.round(n * 100) / 100;
  if (Object.is(r, -0) || r === 0) return '0';
  const s = String(Math.abs(r)).replace('.', ',');
  return r < 0 ? MINUS + s : s;
}
const term = (a, k) => {
  const abs = Math.abs(a);
  const coef = k > 0 && abs === 1 ? '' : fmtNum(abs);
  return coef + (k === 0 ? '' : k === 1 ? 'x' : 'x' + sup(k));
};
export function fmtExpr(c) {
  const parts = [];
  for (let k = c.length - 1; k >= 0; k--) {
    const a = Math.round(c[k] * 100) / 100;
    if (a === 0) continue;
    const t = term(a, k);
    parts.push(parts.length === 0 ? (a < 0 ? MINUS + t : t) : `${a < 0 ? ` ${MINUS} ` : ' + '}${t}`);
  }
  return parts.length ? parts.join('') : '0';
}
export const fmtPoly = (c, name = 'f', prime = 0) => `${name}${"'".repeat(prime)}(x) = ${fmtExpr(c)}`;
export const fmtPoint = (label, x, y) => `${label}(${fmtNum(x)}|${fmtNum(y)})`;

// "1³ − 6 · 1² + 11 · 1 − 6": the substitution as written in class.
export function fmtSubst(c, x) {
  const base = x < 0 ? `(${fmtNum(x)})` : fmtNum(x);
  const parts = [];
  for (let k = c.length - 1; k >= 0; k--) {
    const a = c[k];
    if (a === 0) continue;
    const abs = Math.abs(a);
    const t = k === 0 ? fmtNum(abs) : `${abs === 1 ? '' : fmtNum(abs) + ' · '}${base}${k > 1 ? sup(k) : ''}`;
    parts.push(parts.length === 0 ? (a < 0 ? MINUS + t : t) : `${a < 0 ? ` ${MINUS} ` : ' + '}${t}`);
  }
  return parts.join('') || '0';
}
