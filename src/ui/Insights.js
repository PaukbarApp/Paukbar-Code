import { useState, useRef, useLayoutEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet } from './Sheet.js';
import { Mascot } from './Mascot.js';
import { IconX } from './icons.js';
import { Rich, plain } from './Rich.js';
import { getSubject, getTopic, subjectsForProfile } from '../content/catalog.js';
import { heatmapWeeks, gradeSeries, pickRandomQuestions, examSoon, quickQuizItems } from '../logic/insights.js';
import { formatDE } from '../logic/dates.js';
import { hasFormeln } from './Tools.js';
import { Quiz } from './Quiz.js';
import { mixGenerated } from '../logic/practice.js';

// ---------- Notenverlauf: one subject, grade 1 at the top ----------
export function GradeChart({ list, color }) {
  const box = useRef(null);
  const [w, setW] = useState(320);
  const [sel, setSel] = useState(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 320));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pts = gradeSeries(list);
  if (pts.length === 0) return null;
  const H = 170, L = 28, R = 14, T = 12, B = 26;
  const x = i => (pts.length === 1 ? (L + w - R) / 2 : L + (i * (w - L - R)) / (pts.length - 1));
  const y = v => T + ((v - 1) * (H - T - B)) / 5;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const cur = sel !== null ? pts[sel] : pts.at(-1);
  return html`<div class="gchart" ref=${box}>
    <svg width=${w} height=${H} role="img" aria-label=${`Notenverlauf: ${pts.map(p => p.v).join(', ')}`}>
      ${[1, 2, 3, 4, 5, 6].map(v => html`<g><line x1=${L} x2=${w - R} y1=${y(v)} y2=${y(v)} class="grid" /><text x=${L - 8} y=${y(v) + 4} class="tick">${v}</text></g>`)}
      ${pts.length > 1 && html`<path d=${line} fill="none" stroke=${color} stroke-width="2" stroke-linejoin="round" />`}
      ${pts.map((p, i) => html`<circle class="pt" cx=${x(i)} cy=${y(p.v)} r=${sel === i ? 7 : 5} fill=${color} stroke="var(--bg)" stroke-width="2" onClick=${() => setSel(i)}><title>${p.date ? formatDE(p.date) : 'ohne Datum'}: ${p.v}</title></circle>`)}
      ${pts[0].date && html`<text x=${L} y=${H - 6} class="tick start">${formatDE(pts[0].date)}</text>`}
      ${pts.length > 1 && pts.at(-1).date && html`<text x=${w - R} y=${H - 6} class="tick">${formatDE(pts.at(-1).date)}</text>`}
    </svg>
    <p class="gchart-sel">${cur.date ? formatDE(cur.date) : 'ohne Datum'}: <b>Note ${cur.v}</b> (${cur.kind === 'schriftlich' ? 'schriftlich' : 'mündlich'})${cur.title ? ` – ${cur.title}` : ''}</p>
  </div>`;
}

// ---------- Lernkalender (heatmap) ----------
export function LearnCalendar() {
  const { state, today } = useApp();
  const weeks = heatmapWeeks(state, today, 17);
  const [sel, setSel] = useState(null);
  const days = weeks.flat().filter(d => !d.future);
  const active = days.filter(d => d.level > 0).length;
  const cur = sel || days.at(-1);
  return html`<div class="card"><h2>Lernkalender</h2>
    <p class="entry-meta" style="margin-bottom:10px">${active} Lerntage in den letzten 4 Monaten</p>
    <div class="heat-wrap"><div class="heat-days"><span>Mo</span><span></span><span>Mi</span><span></span><span>Fr</span><span></span><span>So</span></div>
      <div class="heat">${weeks.map(col => html`<div class="heat-col">${col.map(d => html`<button class=${`l${d.level} ${d.future ? 'future' : ''} ${d.date === today ? 'today' : ''}`} data-date=${d.date} disabled=${d.future} aria-label=${`${formatDE(d.date)}: ${d.xp} XP`} onClick=${() => setSel(d)}></button>`)}</div>`)}</div></div>
    <div class="heat-legend"><span class="entry-meta">${formatDE(cur.date)}: ${cur.xp} XP</span><span class="heat-scale">weniger <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> mehr</span></div>
  </div>`;
}

// ---------- Zufallsprüfung ----------
export function RandomExamSheet() {
  const app = useApp();
  const subjects = subjectsForProfile(app.state.profile).filter(s => s.topics.length);
  const [count, setCount] = useState(10);
  const [level, setLevel] = useState('mittel');
  const [picked, setPicked] = useState(subjects.map(s => s.id));
  const go = () => {
    const items = mixGenerated(pickRandomQuestions(app.getState(), { count, level, subjectIds: picked }), Math.random, 1 / 3, level);
    app.closeSheet();
    app.openOverlay({ render: () => html`<${Quiz} items=${items} title="Zufallsprüfung" kind="random" />` });
  };
  return html`<${Sheet} onClose=${app.closeSheet} label="Zufallsprüfung">
    <h2>Zufallsprüfung</h2>
    <p class="sub">Zufällige Fragen aus deinen Fächern – perfekt für zwischendurch.</p>
    <p class="up-label">Länge</p>
    <div class="seg" role="group" aria-label="Länge">${[5, 10, 20].map(n => html`<button aria-pressed=${count === n} onClick=${() => setCount(n)}>${n} Fragen</button>`)}</div>
    <p class="up-label">Schwierigkeit</p>
    <div class="seg" role="group" aria-label="Schwierigkeit">${[['leicht', 'Leicht'], ['mittel', 'Mittel'], ['schwer', 'Schwer']].map(([k, l]) => html`<button aria-pressed=${level === k} onClick=${() => setLevel(k)}>${l}</button>`)}</div>
    <p class="entry-meta" style="margin:-6px 0 12px">${level === 'leicht' ? 'Richtig/Falsch und Multiple Choice.' : level === 'schwer' ? 'Multiple Choice und Reihenfolgen, offene Themen und Fehler zuerst.' : 'Alle Fragetypen gemischt.'}</p>
    <p class="up-label">Fächer</p>
    <div class="chips-wrap" style="margin-bottom:14px">${subjects.map(s => html`<button class="checkchip" aria-pressed=${picked.includes(s.id)} onClick=${() => setPicked(picked.includes(s.id) ? picked.filter(x => x !== s.id) : [...picked, s.id])}>${s.short}</button>`)}</div>
    <button class="btn primary block" disabled=${!picked.length} onClick=${go}>Los geht’s</button>
  <//>`;
}

// ---------- Klausur-Notfallmodus ----------
export function NotfallBanner() {
  const app = useApp();
  const soon = examSoon(app.state, app.today);
  if (!soon) return null;
  const when = soon.daysLeft === 0 ? 'Heute' : soon.daysLeft === 1 ? 'Morgen' : 'Übermorgen';
  return html`<div class="notfall-banner"><div><b>🚨 ${when}: ${soon.entry.title}</b><span>Schnell das Wichtigste wiederholen.</span></div>
    <button class="btn small marker" onClick=${() => app.openNotfall(soon.entry)}>Notfallmodus</button></div>`;
}

export function NotfallView({ entry, subjectId: chosen }) {
  const app = useApp();
  const subjects = subjectsForProfile(app.state.profile).filter(s => s.topics.length);
  const fromTopics = entry?.topicIds?.map(getTopic).find(Boolean)?.subject.id;
  const [subjectId, setSubjectId] = useState((getSubject(entry?.subjectId) && entry.subjectId) || fromTopics || chosen || null);
  const subject = subjectId ? getSubject(subjectId) : null;
  const own = (entry?.topicIds || []).filter(id => getTopic(id)?.subject.id === subjectId);
  const topicIds = own.length ? own : subject?.topics.map(t => t.id) || [];
  const gaps = topicIds.map(id => ({ id, n: Object.values(app.state.mistakes || {}).filter(m => m.topicId === id).length, best: app.state.progress[id]?.best })).filter(g => g.n > 0 || (g.best !== undefined && g.best < 4)).sort((a, b) => b.n - a.n);
  return html`<div class="overlay" role="dialog" aria-label="Klausur-Notfall"><div class="overlay-inner">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>Klausur-Notfall</h1></div>
    ${!subject && html`<p>Für welches Fach brauchst du schnell Hilfe?</p><div class="choice-grid">${subjects.map(s => html`<button class="choice" onClick=${() => setSubjectId(s.id)}><span>${s.name}</span></button>`)}</div>`}
    ${subject && html`
      <p class="kicker" style="text-align:left">${entry ? `${entry.title} · ${formatDE(entry.date)}` : subject.name} · ${topicIds.length} ${topicIds.length === 1 ? 'Thema' : 'Themen'}</p>
      <div class="nf-step"><span class="nf-n">1</span><div><h2>Die wichtigsten Formeln</h2>
        ${hasFormeln(topicIds) ? html`<button class="btn small line" onClick=${() => app.openFormeln(topicIds, entry?.title || subject.name)}>Formeln für diese Klausur</button>` : html`<ul class="nf-list">${topicIds.map(id => html`<li><${Rich} inline text=${getTopic(id).topic.sheet.overview.merksatz} /></li>`)}</ul>`}
      </div></div>
      <div class="nf-step"><span class="nf-n">2</span><div><h2>Typische Aufgaben</h2>
        ${subject.id === 'mathe' && html`<button class="btn small marker" style="margin-bottom:8px" onClick=${app.openKlausur}>Klausur-Training (3 Aufgabentypen)</button>`}
        <ul class="nf-list">${topicIds.map(id => html`<li><b>${plain(getTopic(id).topic.title)}:</b> <${Rich} inline text=${getTopic(id).topic.sheet.example.task.split(/(?<=[.?!])\s/)[0]} /> <button class="linkish" onClick=${() => app.openZettel(id)}>Lösung im Lernzettel</button></li>`)}</ul>
      </div></div>
      <div class="nf-step"><span class="nf-n">3</span><div><h2>Kurzes Wissensquiz</h2><p class="entry-meta">${quickQuizItems(topicIds, 2).length} schnelle Fragen, 2 pro Thema.</p>
        <button class="btn small primary" onClick=${() => app.openOverlay({ render: () => html`<${Quiz} items=${quickQuizItems(topicIds, 2)} title="Wissensquiz" kind="random" />` })}>Wissensquiz starten</button></div></div>
      <div class="nf-step"><span class="nf-n">4</span><div><h2>Mini-Probeklausur</h2><p class="entry-meta">8 Fragen, 16 Minuten, mit geschätzter Note.</p>
        <button class="btn small line" onClick=${() => app.openExam({ key: 'nf', label: entry?.title || subject.name, topicIds }, 8)}>Mini-Probeklausur starten</button></div></div>
      <div class="nf-step"><span class="nf-n">5</span><div><h2>Deine größten Lücken</h2>
        ${gaps.length === 0 ? html`<p class="entry-meta">Noch keine Lücken erkannt. Mach das Wissensquiz oder die Mini-Probeklausur – danach steht hier, was du nochmal anschauen solltest.</p>`
          : gaps.map(g => html`<div class="gap-row"><span><b>${plain(getTopic(g.id).topic.title)}</b><span class="entry-meta">${g.n ? `${g.n} Fehler` : ''}${g.best !== undefined ? ` · Quiz ${g.best}/6` : ''}</span></span><button class="btn small line" onClick=${() => app.openZettel(g.id)}>Lernzettel</button></div>`)}
      </div></div>
      <div class="empty" style="padding:10px 0"><${Mascot} mood="encourage" /><p>Du schaffst das! Schlaf genug und lies vor der Klausur nochmal die Merksätze.</p></div>`}
  </div></div>`;
}
