// Browser-only: draws a Lernzettel as a notebook page (Karopapier, Handschrift, Textmarker), 1240 px wide (A4 at 150 dpi).
const W = 1240, A4H = 1754, PAD = 90;
const PEN = '#2a2440', GRID = '#dfe6f1', PAPER = '#fffef9', HILITE = 'rgba(255,230,109,.85)', STICKY = '#fff3a6';
const HAND = "'Kalam', 'Figtree', cursive";
const BRUSH = "'Caveat Brush', 'Kalam', cursive";
const SANS = "'Figtree', system-ui, sans-serif";

function mix(hex, amount) { // blend subject colour with white
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = v => Math.round(v * amount + 255 * (1 - amount));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
const runs = s => String(s).split('**').map((t, i) => ({ t, b: i % 2 === 1 })).filter(r => r.t);

function wrap(ctx, text, maxW, size, boldAll = false) {
  const words = [];
  for (const r of runs(text)) for (const w of r.t.split(/(\s+)/)) if (w) words.push({ t: w, b: r.b });
  const lines = [[]];
  let x = 0;
  for (const w of words) {
    ctx.font = `${w.b || boldAll ? 700 : 400} ${size}px ${HAND}`;
    const ww = ctx.measureText(w.t).width;
    if (/^\s+$/.test(w.t)) { if (x > 0) { lines.at(-1).push({ ...w, w: ww }); x += ww; } continue; }
    if (x + ww > maxW && x > 0) { while (lines.at(-1).length && /^\s+$/.test(lines.at(-1).at(-1).t)) lines.at(-1).pop(); lines.push([]); x = 0; }
    lines.at(-1).push({ ...w, w: ww }); x += ww;
  }
  return lines;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function tape(g, cx, cy, w, angle, color) {
  g.save(); g.translate(cx, cy); g.rotate(angle); g.fillStyle = color; g.fillRect(-w / 2, -16, w, 32); g.restore();
}

// Parts drawn: all by default; a page of the swipe bundle draws only some of them.
function layout(ctx, topic, subject, s, only = null) {
  const has = part => !only || only.includes(part);
  const ops = [];
  const soft = mix(subject.color, 0.3), mid = mix(subject.color, 0.6), dark = subject.color;
  const fs = n => Math.round(n * s);
  let y = 0;
  const text = (t, x, maxW, size, opts = {}) => {
    const lh = opts.lh || 1.45;
    for (const line of wrap(ctx, t, maxW, size, !!opts.bold)) {
      const yy = y; let xx = x;
      for (const w of line) {
        const xw = xx, bold = w.b || opts.bold;
        ops.push(g => {
          if (w.b && !/^\s+$/.test(w.t)) { g.fillStyle = HILITE; g.fillRect(xw - 1, yy + size * 0.62, w.w + 2, size * 0.5); }
          g.font = `${bold ? 700 : 400} ${size}px ${HAND}`; g.fillStyle = PEN; g.fillText(w.t, xw, yy + size);
        });
        xx += w.w;
      }
      y += size * lh;
    }
  };
  // header
  y = fs(70);
  ops.push(g => { tape(g, 120, 40, 190, -0.4, mix(subject.color, 0.4)); tape(g, W - 120, 40, 190, 0.38, mix(subject.color, 0.4)); });
  const kicker = subject.name.toUpperCase().split('').join(' ');
  ops.push(g => { g.font = `700 ${fs(24)}px ${SANS}`; g.fillStyle = dark; g.textAlign = 'center'; g.fillText(kicker, W / 2, fs(92)); g.textAlign = 'left'; });
  y = fs(120);
  ctx.font = `400 ${fs(92)}px ${BRUSH}`;
  const title = topic.title.replace(/\*\*/g, '');
  const tLines = (() => { const words = title.split(' '); const out = ['']; for (const w of words) { const t = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (ctx.measureText(t).width > W - PAD * 2 && out.at(-1)) out.push(w); else out[out.length - 1] = t; } return out; })();
  tLines.forEach(line => {
    const yy = y;
    ops.push(g => { g.font = `400 ${fs(92)}px ${BRUSH}`; const tw = g.measureText(line).width; g.fillStyle = soft; g.fillRect((W - tw) / 2 - 14, yy + fs(52), tw + 28, fs(40)); g.fillStyle = PEN; g.textAlign = 'center'; g.fillText(line, W / 2, yy + fs(84)); g.textAlign = 'left'; });
    y += fs(100);
  });
  const squY = y;
  ops.push(g => { g.strokeStyle = mid; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 8; i++) { const x = W / 2 - 80 + i * 20; const yy = squY + (i % 2 ? -8 : 8); if (i === 0) g.moveTo(x, yy); else g.quadraticCurveTo(x - 10, i % 2 ? squY - 16 : squY + 16, x, yy); } g.stroke(); });
  y += fs(40);
  const inner = W - PAD * 2;
  // 1 banner
  const banner = (label) => {
    const yy = y;
    ops.push(g => { g.font = `700 ${fs(34)}px ${HAND}`; const tw = g.measureText(label).width; g.fillStyle = soft; g.beginPath(); g.moveTo(PAD, yy); g.lineTo(PAD + tw + 70, yy); g.lineTo(PAD + tw + 46, yy + fs(28)); g.lineTo(PAD + tw + 70, yy + fs(56)); g.lineTo(PAD, yy + fs(56)); g.closePath(); g.fill(); g.fillStyle = PEN; g.fillText(label, PAD + 22, yy + fs(40)); });
    y += fs(76);
  };
  const spaced = (label) => {
    const yy = y;
    ops.push(g => { g.font = `700 ${fs(26)}px ${SANS}`; g.fillStyle = PEN; g.fillText(label.toUpperCase().split('').join(' '), PAD, yy + fs(28)); g.strokeStyle = mid; g.lineWidth = 3; g.setLineDash([3, 9]); g.beginPath(); g.moveTo(PAD, yy + fs(44)); g.lineTo(W - PAD, yy + fs(44)); g.stroke(); g.setLineDash([]); });
    y += fs(66);
  };
  const marker = (label) => {
    const yy = y;
    ops.push(g => { g.font = `700 ${fs(36)}px ${HAND}`; const tw = g.measureText(label).width; g.fillStyle = soft; g.fillRect(PAD - 6, yy + fs(22), tw + 12, fs(22)); g.fillStyle = PEN; g.fillText(label, PAD, yy + fs(38)); });
    y += fs(64);
  };
  const box = (fill, stroke, draw, { padTop = fs(26), sticky = false } = {}) => {
    const y0 = y; y += padTop; const start = ops.length; draw(); y += fs(22);
    const h = y - y0;
    ops.splice(start, 0, g => {
      if (sticky) { g.fillStyle = 'rgba(60,50,0,.10)'; g.fillRect(PAD + 8, y0 + 10, inner, h); }
      g.fillStyle = fill; roundRect(g, PAD, y0, inner, h, sticky ? 6 : 22); g.fill();
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 4; roundRect(g, PAD, y0, inner, h, 22); g.stroke(); }
      if (sticky) tape(g, W / 2, y0, 200, -0.05, 'rgba(255,255,255,.7)');
    });
    y += fs(26);
  };
  const sh = topic.sheet;
  if (has('overview')) {
  banner('Auf einen Blick');
  text(sh.overview.text, PAD, inner, fs(30));
  y += fs(14);
  box('rgba(255,255,255,.85)', mid, () => text(`💡 ${sh.overview.merksatz}`, PAD + fs(26), inner - fs(52), fs(31), { bold: true }), { padTop: fs(20) });
  }
  if (has('mustKnow')) {
  spaced('Das musst du können');
  sh.mustKnow.forEach(m => { const yy = y; ops.push(g => { g.font = `700 ${fs(30)}px ${HAND}`; g.fillStyle = dark; g.fillText('→', PAD, yy + fs(30)); }); text(m, PAD + fs(44), inner - fs(44), fs(29)); y += fs(6); });
  y += fs(16);
  }
  if (has('example')) {
  const tabY = y;
  box('rgba(255,255,255,.75)', mid, () => {
    ops.push(g => { g.font = `700 ${fs(28)}px ${HAND}`; const tw = g.measureText('Beispiel mit Lösung').width; g.fillStyle = soft; roundRect(g, PAD + 24, tabY - fs(20), tw + 36, fs(46), 12); g.fill(); g.fillStyle = PEN; g.fillText('Beispiel mit Lösung', PAD + 42, tabY + fs(12)); });
    y += fs(14);
    text(sh.example.task, PAD + fs(26), inner - fs(52), fs(29), { bold: true });
    y += fs(6);
    sh.example.steps.forEach((st, i) => text(`**${i + 1}.** ${st}`, PAD + fs(26), inner - fs(52), fs(28)));
    y += fs(8);
    const ry = y;
    const start = ops.length;
    text(`**Ergebnis:** ${sh.example.result}`, PAD + fs(46), inner - fs(80), fs(28));
    const rh = y - ry;
    ops.splice(start, 0, g => { g.fillStyle = mix(subject.color, 0.14); g.fillRect(PAD + fs(26), ry - 6, inner - fs(52), rh + 12); g.fillStyle = dark; g.fillRect(PAD + fs(26), ry - 6, 8, rh + 12); });
  }, { padTop: fs(30) });
  }
  if (has('traps')) box(STICKY, null, () => {
    const yy = y;
    ops.push(g => { g.font = `700 ${fs(34)}px ${HAND}`; g.fillStyle = PEN; g.fillText('⚠ Prüfungsfallen', PAD + fs(26), yy + fs(34)); });
    y += fs(56);
    sh.traps.forEach(t => { const ty = y; ops.push(g => { g.fillStyle = PEN; g.beginPath(); g.arc(PAD + fs(38), ty + fs(18), 5, 0, Math.PI * 2); g.fill(); }); text(t, PAD + fs(58), inner - fs(84), fs(28)); });
  }, { padTop: fs(34), sticky: true });
  if (has('checklist')) {
  marker('Check vor der Prüfung');
  sh.checklist.forEach(c => { const cy = y; ops.push(g => { g.strokeStyle = PEN; g.lineWidth = 3.5; roundRect(g, PAD + 2, cy + fs(6), fs(28), fs(28), 6); g.stroke(); }); text(c, PAD + fs(46), inner - fs(46), fs(29)); y += fs(4); });
  }
  y += fs(30);
  const footY = y;
  ops.push(g => { g.font = `500 ${fs(22)}px ${SANS}`; g.fillStyle = '#7a7590'; g.textAlign = 'center'; g.fillText('Paukbar · Prototyp – Inhalte ohne Gewähr', W / 2, footY + fs(22)); g.textAlign = 'left'; });
  return { ops, height: y + fs(60) };
}

// The swipe bundle: 4 short pages instead of one long Lernzettel.
export const SHEET_PAGES = [
  { parts: ['overview'], label: 'Auf einen Blick' },
  { parts: ['mustKnow'], label: 'Das musst du können' },
  { parts: ['example'], label: 'Beispiel' },
  { parts: ['traps', 'checklist'], label: 'Fallen & Check' },
];
async function loadFonts() {
  try { await Promise.all(['400 60px "Caveat Brush"', '400 28px Kalam', '700 28px Kalam', '700 24px Figtree'].map(f => document.fonts.load(f))); } catch { /* fallback fonts */ }
}
function paint(plan, height) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = height;
  const g = canvas.getContext('2d');
  g.fillStyle = PAPER; g.fillRect(0, 0, canvas.width, canvas.height);
  g.strokeStyle = GRID; g.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 36) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, canvas.height); g.stroke(); }
  for (let yy = 0; yy <= canvas.height; yy += 36) { g.beginPath(); g.moveTo(0, yy + 0.5); g.lineTo(W, yy + 0.5); g.stroke(); }
  plan.ops.forEach(op => op(g));
  return canvas;
}
// One image per page (JPEG, phone friendly: as tall as its content).
export async function renderSheetPages(topic, subject) {
  await loadFonts();
  const probe = document.createElement('canvas').getContext('2d');
  return Promise.all(SHEET_PAGES.map(pg => {
    const plan = layout(probe, topic, subject, 1.5, pg.parts); // bigger writing: readable on a phone
    return new Promise(res => paint(plan, Math.max(1000, Math.ceil(plan.height))).toBlob(res, 'image/jpeg', 0.86));
  }));
}

export async function renderSheetPng(topic, subject) {
  try { await Promise.all(['400 60px "Caveat Brush"', '400 28px Kalam', '700 28px Kalam', '700 24px Figtree'].map(f => document.fonts.load(f))); } catch { /* fallback fonts */ }
  const probe = document.createElement('canvas').getContext('2d');
  let scale = 1, plan = layout(probe, topic, subject, scale);
  while (plan.height > A4H && scale > 0.74) { scale -= 0.04; plan = layout(probe, topic, subject, scale); }
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = Math.max(A4H, Math.ceil(plan.height));
  const g = canvas.getContext('2d');
  g.fillStyle = PAPER; g.fillRect(0, 0, canvas.width, canvas.height);
  g.strokeStyle = GRID; g.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 36) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, canvas.height); g.stroke(); }
  for (let yy = 0; yy <= canvas.height; yy += 36) { g.beginPath(); g.moveTo(0, yy + 0.5); g.lineTo(W, yy + 0.5); g.stroke(); }
  plan.ops.forEach(op => op(g));
  return new Promise(res => canvas.toBlob(res, 'image/png'));
}

export async function saveBlob(blob, filename, downloads) {
  if (downloads) return downloads.save({ filename, data: blob });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
