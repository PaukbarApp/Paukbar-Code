// Browser-only: draws a Lernzettel as an A4 page (1240 × 1754 px, 150 dpi) on a canvas.
const W = 1240, A4H = 1754, PAD = 84;
const C = { purple: '#5527d8', ink: '#1b1533', ink2: '#5a5373', marker: '#e4ff3a', surface: '#f5f2fc', line: '#e6e1f3', warn: '#d6293b' };
const TEXT = "'Figtree', system-ui, sans-serif";
const DISPLAY = "'Unbounded', 'Figtree', system-ui, sans-serif";

// "a **b** c" → [{t:'a ',b:false},{t:'b',b:true},{t:' c',b:false}]
const runs = s => String(s).split('**').map((t, i) => ({ t, b: i % 2 === 1 })).filter(r => r.t);

function wrap(ctx, text, maxW, size) {
  const words = [];
  for (const r of runs(text)) for (const w of r.t.split(/(\s+)/)) if (w) words.push({ t: w, b: r.b });
  const lines = [[]];
  let x = 0;
  for (const w of words) {
    ctx.font = `${w.b ? 700 : 500} ${size}px ${TEXT}`;
    const ww = ctx.measureText(w.t).width;
    if (/^\s+$/.test(w.t)) { if (x > 0) { lines.at(-1).push({ ...w, w: ww }); x += ww; } continue; }
    if (x + ww > maxW && x > 0) { while (lines.at(-1).length && /^\s+$/.test(lines.at(-1).at(-1).t)) lines.at(-1).pop(); lines.push([]); x = 0; }
    lines.at(-1).push({ ...w, w: ww }); x += ww;
  }
  return lines;
}

function layout(ctx, topic, subject, s) {
  const ops = [];
  let y = 0;
  const body = (text, x, maxW, size, color = C.ink, lh = 1.4) => {
    for (const line of wrap(ctx, text, maxW, size)) {
      const yy = y; let xx = x;
      for (const w of line) { const xw = xx; ops.push(g => { g.font = `${w.b ? 700 : 500} ${size}px ${TEXT}`; g.fillStyle = color; g.fillText(w.t, xw, yy + size); }); xx += w.w; }
      y += size * lh;
    }
  };
  const fs = n => Math.round(n * s);
  // header band
  const headH = fs(250);
  ops.push(g => { g.fillStyle = C.purple; g.fillRect(0, 0, W, headH); const k = headH / 250, P = (x, y) => [W - x * k, y * k]; g.fillStyle = C.marker; g.beginPath(); g.moveTo(...P(210, 40)); [[290, 150], [245, 150], [262, 222], [172, 110], [220, 110]].forEach(([x, y]) => g.lineTo(...P(x, y))); g.closePath(); g.fill(); });
  ops.push(g => { g.font = `700 ${fs(24)}px ${TEXT}`; g.fillStyle = C.marker; g.fillText(`PAUKBAR · LERNZETTEL · ${subject.name.toUpperCase()}`, PAD, fs(70)); });
  ctx.font = `700 ${fs(54)}px ${DISPLAY}`;
  const titleLines = wrap(ctx, topic.title.replace(/\*\*/g, ''), W - PAD * 2 - 220, fs(54));
  titleLines.slice(0, 2).forEach((line, i) => ops.push(g => { g.font = `700 ${fs(54)}px ${DISPLAY}`; g.fillStyle = '#fff'; g.fillText(line.map(w => w.t).join(''), PAD, fs(140) + i * fs(66)); }));
  y = headH + fs(40);
  const section = (n, title) => {
    y += fs(18);
    const yy = y;
    ops.push(g => { g.fillStyle = C.purple; g.beginPath(); g.arc(PAD + fs(20), yy + fs(20), fs(20), 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.font = `700 ${fs(22)}px ${TEXT}`; g.textAlign = 'center'; g.fillText(String(n), PAD + fs(20), yy + fs(28)); g.textAlign = 'left'; g.fillStyle = C.ink; g.font = `700 ${fs(32)}px ${DISPLAY}`; g.fillText(title, PAD + fs(56), yy + fs(32)); });
    y += fs(58);
  };
  const bullets = (items, mark) => items.forEach(it => {
    const yy = y;
    ops.push(g => mark(g, yy));
    body(it, PAD + fs(44), W - PAD * 2 - fs(44), fs(27));
    y += fs(8);
  });
  const box = (fill, draw, pad = fs(22), border) => {
    const y0 = y; y += pad; const start = ops.length; draw(); y += pad;
    const h = y - y0; const y1 = y0;
    ops.splice(start, 0, g => { g.fillStyle = fill; roundRect(g, PAD, y1, W - PAD * 2, h, fs(18)); g.fill(); if (border) { g.fillStyle = border; g.fillRect(PAD, y1, fs(8), h); } });
    y += fs(14);
  };
  const sh = topic.sheet;
  section(1, 'Auf einen Blick');
  body(sh.overview.text, PAD, W - PAD * 2, fs(28));
  y += fs(10);
  box(C.marker, () => body(sh.overview.merksatz, PAD + fs(24), W - PAD * 2 - fs(48), fs(29), C.ink));
  section(2, 'Das musst du können');
  bullets(sh.mustKnow, (g, yy) => { g.fillStyle = C.purple; g.beginPath(); g.arc(PAD + fs(14), yy + fs(17), fs(7), 0, Math.PI * 2); g.fill(); });
  section(3, 'Beispiel mit Lösung');
  box(C.surface, () => { body(sh.example.task, PAD + fs(24), W - PAD * 2 - fs(48), fs(27)); y += fs(6); sh.example.steps.forEach((st, i) => body(`**${i + 1}.** ${st}`, PAD + fs(24), W - PAD * 2 - fs(48), fs(26), C.ink, 1.38)); });
  box('#ece7fa', () => body(`**Ergebnis:** ${sh.example.result}`, PAD + fs(32), W - PAD * 2 - fs(56), fs(27)), fs(18), C.purple);
  section(4, 'Prüfungsfallen');
  bullets(sh.traps, (g, yy) => { g.fillStyle = C.warn; g.beginPath(); g.moveTo(PAD + fs(14), yy + fs(4)); g.lineTo(PAD + fs(28), yy + fs(28)); g.lineTo(PAD, yy + fs(28)); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(PAD + fs(12.5), yy + fs(11), fs(3), fs(9)); g.fillRect(PAD + fs(12.5), yy + fs(22), fs(3), fs(3)); });
  section(5, 'Check vor der Prüfung');
  bullets(sh.checklist, (g, yy) => { g.strokeStyle = C.ink; g.lineWidth = fs(3); roundRect(g, PAD + fs(2), yy + fs(4), fs(24), fs(24), fs(5)); g.stroke(); });
  y += fs(30);
  const footY = y;
  ops.push(g => { g.fillStyle = C.ink2; g.font = `500 ${fs(20)}px ${TEXT}`; g.fillText('Paukbar · Prototyp – Inhalte ohne Gewähr', PAD, footY + fs(20)); });
  return { ops, height: y + fs(50) };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export async function renderSheetPng(topic, subject) {
  try { await Promise.all(['700 40px Unbounded', '500 28px Figtree', '700 28px Figtree'].map(f => document.fonts.load(f))); } catch { /* fallback fonts */ }
  const probe = document.createElement('canvas').getContext('2d');
  let scale = 1, plan = layout(probe, topic, subject, scale);
  while (plan.height > A4H && scale > 0.74) { scale -= 0.04; plan = layout(probe, topic, subject, scale); }
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = Math.max(A4H, Math.ceil(plan.height));
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.textBaseline = 'alphabetic';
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
