import { useState, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { IconX } from './icons.js';
import { Rich, plain } from './Rich.js';
import { QuestionView, isRight } from './Quiz.js';
import { getSubject, getTopic, subjectsForProfile } from '../content/catalog.js';
import { formelnFor } from '../content/formeln.js';
import { estimateGrade } from '../logic/grades.js';
import { formatDE } from '../logic/dates.js';
import * as A from '../state/actions.js';

const GRADE_WORD = ['', 'sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'];
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const shuffle = a => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

export function Probeklausur({ preset, max = 15, onDone }) {
  const app = useApp();
  const { state, today } = app;
  const exams = state.planner.entries.filter(e => e.kind === 'exam' && e.date >= today && e.topicIds?.length);
  const sources = [
    ...exams.map(e => ({ key: e.id, label: `${e.title} (${formatDE(e.date)})`, topicIds: e.topicIds.filter(id => getTopic(id)) })).filter(e => e.topicIds.length),
    ...subjectsForProfile(state.profile).filter(s => s.topics.length).map(s => ({ key: s.id, label: s.name, topicIds: s.topics.map(t => t.id) })),
  ];
  const [src, setSrc] = useState(preset || null);
  const [chosen, setChosen] = useState(preset?.topicIds || []);
  const [len, setLen] = useState(max);
  const pickSrc = s => { setSrc(s); setChosen(s.topicIds); };
  const toggle = id => setChosen(chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen, id]);
  const avail = chosen.reduce((n, id) => n + (getTopic(id)?.topic.quiz.length || 0), 0);
  const count = Math.min(preset ? max : len, avail);
  const [qs, setQs] = useState(null);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [sel, setSel] = useState(null);
  const [picked, setPicked] = useState([]);
  const [left, setLeft] = useState(0);
  const [result, setResult] = useState(null);
  const end = useRef(0);

  const start = () => {
    const all = chosen.flatMap(topicId => getTopic(topicId).topic.quiz.map((q, qi) => ({ topicId, qi, q })));
    const pick = shuffle(all).slice(0, count);
    setQs(pick); setI(0); setAnswers([]); setSel(null); setPicked([]);
    end.current = Date.now() + pick.length * 2 * 60000;
    setLeft(pick.length * 120);
  };
  const finish = list => {
    const correct = list.filter(a => a.ok).length;
    const pct = Math.round((correct / qs.length) * 100);
    let s = app.getState();
    list.forEach(a => { s = a.ok ? (s.mistakes[`${a.topicId}#${a.qi}`] ? A.resolveMistake(s, a.topicId, a.qi) : s) : A.recordMistake(s, a.topicId, a.qi, today); });
    s = A.rewardXp(s, today, correct * 10);
    app.dispatch(A.replaceState, s);
    const per = {};
    list.forEach(a => { per[a.topicId] = per[a.topicId] || { ok: 0, n: 0 }; per[a.topicId].n++; if (a.ok) per[a.topicId].ok++; });
    setResult({ correct, pct, grade: estimateGrade(pct), per });
    onDone?.(list);
  };
  useEffect(() => {
    if (!qs || result) return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((end.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) { clearInterval(t); finish([...answers, ...qs.slice(answers.length).map(x => ({ topicId: x.topicId, qi: x.qi, ok: false }))]); }
    }, 500);
    return () => clearInterval(t);
  }, [qs, result, answers]);
  const cur = qs?.[i];
  const nextQ = () => {
    const list = [...answers, { topicId: cur.topicId, qi: cur.qi, ok: isRight(cur.q, sel, picked) }];
    setAnswers(list); setSel(null); setPicked([]);
    if (i + 1 < qs.length) setI(i + 1); else finish(list);
  };

  return html`<div class="overlay" role="dialog" aria-label="Probeklausur"><div class="overlay-inner">
    <div class="ov-head">
      <button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button>
      <h1>Probeklausur</h1>
      ${qs && !result && html`<span class=${`timer-pill pill ${left < 60 ? 'warn' : ''}`}>${mmss(left)}</span>`}
    </div>
    ${!qs && html`
      <p style="color:var(--ink-2)">Gemischte Fragen wie in einer echten Klausur: ohne Hilfe, mit Zeitlimit (2 Minuten pro Frage). Am Ende bekommst du eine geschätzte Note.</p>
      ${sources.length === 0 && html`<p>Noch keine Inhalte für deine Fächer.</p>`}
      ${preset && html`<p><b>${preset.label}</b> · ${count} Fragen</p>`}
      ${!preset && html`
        <p class="up-label">1. Fach oder Klausur</p>
        <div class="choice-grid">${(src ? [src] : sources).map(s => html`<button class="choice" aria-pressed=${src?.key === s.key} onClick=${() => pickSrc(s)}><span>${s.label}<small>${s.topicIds.length} Themen</small></span></button>`)}</div>
        ${src && html`<button class="linkish" style="margin-top:8px" onClick=${() => { setSrc(null); setChosen([]); }}>Anderes Fach wählen</button>`}
        ${src && html`
          <div class="pk-head"><p class="up-label">2. Themen</p><span><button class="linkish" onClick=${() => setChosen(src.topicIds)}>Alle</button> · <button class="linkish" onClick=${() => setChosen([])}>Keine</button></span></div>
          <div class="topic-checks">${src.topicIds.map(id => html`<label><input type="checkbox" checked=${chosen.includes(id)} onChange=${() => toggle(id)} />${plain(getTopic(id).topic.title)}</label>`)}</div>
          <p class="up-label" style="margin-top:14px">3. Länge</p>
          <div class="seg" role="group" aria-label="Länge">${[10, 15, 20].map(n => html`<button aria-pressed=${len === n} onClick=${() => setLen(n)}>${n} Fragen</button>`)}</div>`}`}
      ${src && html`<p class="entry-meta">${count} Fragen · ${count * 2} Minuten</p>`}
      <div class="sheet-actions"><button class="btn primary block" disabled=${!src || count === 0} onClick=${start}>Start</button></div>`}
    ${qs && !result && html`
      <div class="ov-head" style="margin:0 0 10px"><div class="bar"><i style=${`width:${(i / qs.length) * 100}%`}></i></div><span class="q-count">${i + 1}/${qs.length}</span></div>
      <p class="kicker" style="text-align:left">${plain(getTopic(cur.topicId).topic.title)}</p>
      <${QuestionView} q=${cur.q} sel=${sel} setSel=${setSel} picked=${picked} setPicked=${setPicked} checked=${null} seed=${i + 3} key=${i} />
      <div class="q-spacer"></div>
      <div class="cta-row"><button class="btn primary block" onClick=${nextQ}>${i + 1 < qs.length ? 'Weiter' : 'Abgeben'}</button></div>`}
    ${result && html`
      <div class="result">
        <${Mascot} mood=${result.grade <= 3 ? 'happy' : 'encourage'} />
        <h1>${result.correct} von ${qs.length} richtig</h1>
        <div class="big">${result.pct} %</div>
        <span class="xp-gain">Geschätzte Note: ${result.grade} (${GRADE_WORD[result.grade]})</span>
        <p style="color:var(--ink-2);font-size:14px">Schätzung nach IHK-Schlüssel, deine Lehrkraft kann anders bewerten. Falsche Fragen landen im Fehler-Training.</p>
      </div>
      <div class="card" style="margin-top:14px"><h2>Nach Themen</h2>
        ${Object.entries(result.per).map(([tid, r]) => html`<div class="prog-row" style="grid-template-columns:1fr auto auto"><span>${plain(getTopic(tid).topic.title)}</span><span>${r.ok}/${r.n}</span>${r.ok < r.n ? html`<button class="btn small line" onClick=${() => app.openStation(tid)}>Üben</button>` : html`<span>✓</span>`}</div>`)}</div>
      <div class="sheet-actions"><button class="btn primary block" onClick=${app.closeOverlay}>Fertig</button></div>`}
  </div></div>`;
}

// Formeln of one topic, or of several (e.g. all topics of an exam) without repeats.
export function Formelsammlung({ topicIds, label }) {
  const app = useApp();
  const ids = [].concat(topicIds).filter(id => getTopic(id));
  const subject = getTopic(ids[0]).subject;
  const seen = new Set();
  const groups = ids.map(id => ({ id, title: plain(getTopic(id).topic.title), items: formelnFor(id).filter(f => !seen.has(f) && seen.add(f)) })).filter(g => g.items.length);
  const name = label || (ids.length === 1 ? groups[0]?.title : subject.name);
  return html`<div class="overlay notes-ov" role="dialog" aria-label=${`Formeln: ${name}`} style=${`--c:${subject.color}`}><div class="overlay-inner">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>Formeln</h1></div>
    <article class="paper">
      <header class="paper-head"><span class="tape tape-l"></span><span class="tape tape-r"></span><div class="kicker">${subject.name}</div><h1 class="hand-title"><span>${name}</span></h1></header>
      ${groups.map(g => html`<section class="note">${ids.length > 1 && html`<h2 class="h-banner">${g.title}</h2>`}<ul class="arrows">${g.items.map(it => html`<li><${Rich} inline text=${it} /></li>`)}</ul></section>`)}
      <p class="paper-foot">Paukbar · Prototyp – Inhalte ohne Gewähr</p>
    </article>
  </div></div>`;
}
export const hasFormeln = topicIds => [].concat(topicIds).some(id => formelnFor(id).length > 0);

export function useTick(active) {
  const [, setN] = useState(0);
  useEffect(() => { if (!active) return; const t = setInterval(() => setN(n => n + 1), 500); return () => clearInterval(t); }, [active]);
}
export const timerLeft = t => (t.endAt ? Math.max(0, Math.round((t.endAt - Date.now()) / 1000)) : t.left);

export function TimerMini() {
  const app = useApp();
  useTick(!!app.timer.endAt);
  if (!app.timer.endAt) return null;
  return html`<button class="timer-mini" onClick=${app.openTimer} aria-label="Lerntimer öffnen">⏱ ${mmss(timerLeft(app.timer))}</button>`;
}

export function Lerntimer() {
  const app = useApp();
  const { timer, setTimer } = app;
  const running = !!timer.endAt;
  useTick(running);
  const total = timer.mode === 'focus' ? 25 * 60 : 5 * 60;
  const left = timerLeft(timer);
  const start = () => setTimer({ ...timer, endAt: Date.now() + left * 1000 });
  const pause = () => setTimer({ ...timer, endAt: null, left });
  const switchMode = m => setTimer({ mode: m, endAt: null, left: m === 'focus' ? 25 * 60 : 5 * 60 });
  const pct = 1 - left / total;
  return html`<div class="overlay" role="dialog" aria-label="Lerntimer"><div class="overlay-inner">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>Lerntimer</h1></div>
    <div class="seg" role="group" aria-label="Phase"><button aria-pressed=${timer.mode === 'focus'} onClick=${() => switchMode('focus')}>Lernen 25</button><button aria-pressed=${timer.mode === 'break'} onClick=${() => switchMode('break')}>Pause 5</button></div>
    <div class="timer-ring" style=${`--p:${pct}`}><div><b>${mmss(left)}</b><span>${timer.mode === 'focus' ? 'Konzentriert lernen' : 'Kurz durchatmen'}</span></div></div>
    <div class="sheet-actions">
      ${running ? html`<button class="btn line block" onClick=${pause}>Pause</button>` : html`<button class="btn primary block" onClick=${start}>Start</button>`}
      <button class="btn ghost block" onClick=${() => switchMode(timer.mode)}>Zurücksetzen</button>
    </div>
    <p class="disclaimer">Der Timer läuft weiter, auch wenn du dieses Fenster schließt – oben siehst du die Restzeit. Jede volle Lernrunde zählt für deine Serie.</p>
  </div></div>`;
}
