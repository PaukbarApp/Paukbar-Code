import { useState, useMemo, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { IconX } from './icons.js';
import { Rich, plain } from './Rich.js';
import { getTopic } from '../content/catalog.js';
import * as A from '../state/actions.js';
import { optionOrder, shuffle } from '../logic/practice.js';

export function shuffled(n, seed) {
  const idx = Array.from({ length: n }, (_, i) => i);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = n - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [idx[k], idx[j]] = [idx[j], idx[k]]; }
  if (idx.every((v, k) => v === k)) idx.reverse();
  return idx;
}
const sameSet = (a, b) => a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);
export const isRight = (q, sel, picked) => (q.type === 'order' ? picked.length === q.items.length && picked.every((v, k) => v === k)
  : q.type === 'multi' ? sameSet(picked, q.answers) : sel === q.answer);
export const TYPE_LABEL = { mc: 'Wähle die richtige Antwort', tf: 'Richtig oder falsch?', order: 'Bring es in die richtige Reihenfolge', multi: 'Mehrere Antworten sind richtig' };

// Renders one question's input; `checked` (null | {ok}) switches to the solved view.
export function QuestionView({ q, sel, setSel, picked, setPicked, checked, seed }) {
  const pool = useMemo(() => (q.type === 'order' ? shuffled(q.items.length, seed) : []), [q, seed]);
  // Answer options in a new order for every attempt (seed); sel/picked keep the original indices.
  const order = useMemo(() => (q.type === 'mc' || q.type === 'multi' ? optionOrder(q.options.length, seed) : null), [q, seed]);
  if (typeof window !== 'undefined' && window.__PAUKBAR_TEST__) window.__PAUKBAR_TEST__.quizQ = { q, order };
  const optClass = k => (!checked ? '' : k === q.answer ? 'right' : k === sel ? 'wrong' : '');
  const multiClass = k => (!checked ? '' : q.answers.includes(k) ? 'right' : picked.includes(k) ? 'wrong' : '');
  return html`
    <div class="q-type">${TYPE_LABEL[q.type]}</div>
    <${Rich} class="q-text" text=${q.q} />
    ${q.type === 'mc' && html`<div class="options">${order.map(k => html`<button class=${`option ${optClass(k)}`} aria-pressed=${sel === k} disabled=${!!checked} onClick=${() => setSel(k)}><${Rich} inline text=${q.options[k]} /></button>`)}</div>`}
    ${q.type === 'multi' && html`<div class="options multi">${order.map(k => html`<button class=${`option ${multiClass(k)}`} aria-pressed=${picked.includes(k)} disabled=${!!checked} onClick=${() => setPicked(picked.includes(k) ? picked.filter(x => x !== k) : [...picked, k])}><span class="mbox" aria-hidden="true">${picked.includes(k) ? '✓' : ''}</span><${Rich} inline text=${q.options[k]} /></button>`)}</div>`}
    ${q.type === 'tf' && html`<div class="options tf">${[[true, 'Richtig'], [false, 'Falsch']].map(([v, label]) => html`<button class=${`option ${checked ? (v === q.answer ? 'right' : v === sel ? 'wrong' : '') : ''}`} aria-pressed=${sel === v} disabled=${!!checked} onClick=${() => setSel(v)}>${label}</button>`)}</div>`}
    ${q.type === 'order' && html`
      <div class="order-answer">${picked.map((k, pos) => html`<button class=${`option order-item ${checked ? (k === pos ? 'right' : 'wrong') : ''}`} disabled=${!!checked} onClick=${() => setPicked(picked.filter(x => x !== k))}><b>${pos + 1}</b><${Rich} inline text=${q.items[k]} /></button>`)}</div>
      <div class="options pool">${pool.filter(k => !picked.includes(k)).map(k => html`<button class="option" data-i=${k} disabled=${!!checked} onClick=${() => setPicked([...picked, k])}><${Rich} inline text=${q.items[k]} /></button>`)}</div>`}`;
}

function Confetti() {
  const colors = ['#e4ff3a', '#5527d8', '#ff7aa2', '#3ecf8e', '#ffb020'];
  return html`<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, k) => html`<i style=${`left:${(k * 37) % 100}%;background:${colors[k % 5]};animation-delay:${(k % 9) * 0.07}s;transform:rotate(${k * 23}deg)`}></i>`)}</div>`;
}

// Station quiz (topicId) or Fehler-Training (items = [{topicId, qi}]).
export function Quiz({ topicId, items, title: customTitle, kind = 'mistakes' }) {
  const app = useApp();
  // Every attempt: station questions in a new order and a new seed for the answer order.
  const [attempt, setAttempt] = useState(0);
  const seedBase = useMemo(() => Math.floor(Math.random() * 1e6), [attempt]);
  const list = useMemo(() => (items || shuffle(getTopic(topicId).topic.quiz.map((_, qi) => ({ topicId, qi })))).map(it => ({ ...it, q: it.q || getTopic(it.topicId).topic.quiz[it.qi] })), [topicId, attempt]);
  const title = customTitle || (items ? 'Fehler-Training' : plain(getTopic(topicId).topic.title));
  const [i, setI] = useState(0);
  const [sel, setSel] = useState(null);
  const [picked, setPicked] = useState([]);
  const [checked, setChecked] = useState(null);
  const [correct, setCorrect] = useState(0);
  const [result, setResult] = useState(null);
  const top = useRef(null);
  const fb = useRef(null);
  const cur = list[i];
  useEffect(() => { top.current?.closest('.overlay')?.scrollTo(0, 0); }, [i, result]);
  useEffect(() => { if (checked) fb.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [checked]);

  const ready = cur && (cur.q.type === 'order' ? picked.length === cur.q.items.length : cur.q.type === 'multi' ? picked.length > 0 : sel !== null);
  const check = () => {
    const ok = isRight(cur.q, sel, picked);
    setChecked({ ok });
    const known = Number.isInteger(cur.qi); // generated questions have no fixed id: not in the Fehler-Training
    if (ok) { setCorrect(c => c + 1); if (known && app.getState().mistakes[`${cur.topicId}#${cur.qi}`]) app.dispatch(A.resolveMistake, cur.topicId, cur.qi); }
    else if (known) app.dispatch(A.recordMistake, cur.topicId, cur.qi, app.today);
  };
  const next = () => {
    if (i + 1 < list.length) { setI(i + 1); setSel(null); setPicked([]); setChecked(null); return; }
    if (items) {
      app.dispatch(A.rewardXp, app.today, correct * 10);
      setResult({ correct, xp: correct * 10, passed: correct === list.length, newlyPassed: false, mistakes: kind === 'mistakes', free: kind !== 'mistakes' });
      return;
    }
    const r = A.recordQuiz(app.getState(), topicId, correct, list.length, app.today);
    app.dispatch(A.replaceState, r.state);
    setResult({ ...r, correct });
  };
  const restart = () => { setAttempt(a => a + 1); setI(0); setSel(null); setPicked([]); setChecked(null); setCorrect(0); setResult(null); };

  if (result) {
    const { passed, xp, newlyPassed } = result;
    return html`<div class="overlay" role="dialog" aria-label="Quiz-Ergebnis"><div class="overlay-inner" ref=${top}>
      ${passed && html`<${Confetti} />`}
      <div class="result">
        <${Mascot} mood=${passed ? 'happy' : 'encourage'} />
        <h1>${result.free ? (result.correct / list.length >= 0.67 ? 'Stark!' : 'Da geht noch was!') : result.mistakes ? (passed ? 'Alle Fehler ausgebügelt!' : 'Schon besser!') : passed ? (newlyPassed ? 'Thema geschafft!' : 'Stark wiederholt!') : 'Fast geschafft!'}</h1>
        <div class="big">${result.correct} von ${list.length}</div>
        <span class="xp-gain">+${xp} XP</span>
        <p style="color:var(--ink-2);max-width:32ch">${result.free ? 'Falsche Antworten aus den Lernzetteln landen im Fehler-Training, neu erzeugte Fragen nicht.' : result.mistakes ? 'Richtig beantwortete Fragen verschwinden aus deinem Fehler-Training.' : passed ? 'Die nächste Station ist frei. Weiter so!' : 'Ab 4 richtigen Antworten ist die Station geschafft. Falsche Fragen landen im Fehler-Training.'}</p>
      </div>
      <div class="q-spacer"></div>
      <div class="sheet-actions">
        <button class="btn primary block" onClick=${app.closeOverlay}>Weiter lernen</button>
        ${!passed && !items && html`<button class="btn line block" onClick=${() => app.openZettel(topicId)}>Lernzettel ansehen</button>`}
        ${!items && html`<button class="btn ghost block" onClick=${restart}>Nochmal</button>`}
      </div>
    </div></div>`;
  }
  return html`<div class="overlay" role="dialog" aria-label=${`Quiz: ${title}`}><div class="overlay-inner" ref=${top}>
    <div class="ov-head">
      <button class="icon-btn" aria-label="Quiz schließen" onClick=${app.closeOverlay}><${IconX} /></button>
      <div class="bar" aria-hidden="true"><i style=${`width:${((i + (checked ? 1 : 0)) / list.length) * 100}%`}></i></div>
      <span class="q-count">${i + 1}/${list.length}</span>
    </div>
    ${items && html`<p class="kicker" style="text-align:left">${plain(getTopic(cur.topicId).topic.title)}</p>`}
    <${QuestionView} q=${cur.q} sel=${sel} setSel=${setSel} picked=${picked} setPicked=${setPicked} checked=${checked} seed=${seedBase + i} />
    ${checked && html`<div class=${`feedback ${checked.ok ? 'ok' : 'bad'}`} role="status" ref=${fb}>
      <${Mascot} mood=${checked.ok ? 'happy' : 'encourage'} />
      <div>
        <h3>${checked.ok ? 'Richtig!' : 'Nicht ganz.'}</h3>
        ${!checked.ok && cur.q.type === 'mc' && html`<p><b>Richtig ist:</b> <${Rich} inline text=${cur.q.options[cur.q.answer]} /></p>`}
        ${!checked.ok && cur.q.type === 'tf' && html`<p><b>Die Aussage ist ${cur.q.answer ? 'richtig' : 'falsch'}.</b></p>`}
        ${!checked.ok && cur.q.type === 'order' && html`<ol>${cur.q.items.map(it => html`<li><${Rich} inline text=${it} /></li>`)}</ol>`}
        ${!checked.ok && cur.q.type === 'multi' && html`<p><b>Richtig sind:</b> ${cur.q.answers.map((a, n) => html`${n ? ', ' : ''}<${Rich} inline text=${cur.q.options[a]} />`)}</p>`}
        <${Rich} text=${cur.q.explain} />
      </div>
    </div>`}
    <div class="q-spacer"></div>
    <div class="cta-row">
      ${checked ? html`<button class="btn primary block" onClick=${next}>Weiter</button>` : html`<button class="btn primary block" disabled=${!ready} onClick=${check}>Prüfen</button>`}
    </div>
  </div></div>`;
}
