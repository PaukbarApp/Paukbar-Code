import { useState, useMemo, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { IconX } from './icons.js';
import { Rich, plain } from './Rich.js';
import { getTopic } from '../content/catalog.js';
import * as A from '../state/actions.js';

function shuffled(n, seed) {
  const idx = Array.from({ length: n }, (_, i) => i);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = n - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [idx[k], idx[j]] = [idx[j], idx[k]]; }
  if (idx.every((v, k) => v === k)) idx.reverse();
  return idx;
}

function Confetti() {
  const colors = ['#e4ff3a', '#5527d8', '#ff7aa2', '#3ecf8e', '#ffb020'];
  return html`<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, k) => html`<i style=${`left:${(k * 37) % 100}%;background:${colors[k % 5]};animation-delay:${(k % 9) * 0.07}s;transform:rotate(${k * 23}deg)`}></i>`)}</div>`;
}

const TYPE_LABEL = { mc: 'Wähle die richtige Antwort', tf: 'Richtig oder falsch?', order: 'Bring es in die richtige Reihenfolge' };

export function Quiz({ topicId }) {
  const app = useApp();
  const { topic } = getTopic(topicId);
  const qs = topic.quiz;
  const [i, setI] = useState(0);
  const [sel, setSel] = useState(null);
  const [picked, setPicked] = useState([]);
  const [checked, setChecked] = useState(null);
  const [correct, setCorrect] = useState(0);
  const [result, setResult] = useState(null);
  const top = useRef(null);
  const fb = useRef(null);
  useEffect(() => { if (checked) fb.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [checked]);
  const q = qs[i];
  const pool = useMemo(() => (q?.type === 'order' ? shuffled(q.items.length, i + 7 + topicId.length) : []), [i, topicId]);
  useEffect(() => { top.current?.closest('.overlay')?.scrollTo(0, 0); }, [i, result]);

  const ready = q && (q.type === 'order' ? picked.length === q.items.length : sel !== null);
  const check = () => {
    const ok = q.type === 'order' ? picked.every((v, k) => v === k) : sel === q.answer;
    setChecked({ ok });
    if (ok) setCorrect(c => c + 1);
  };
  const next = () => {
    if (i + 1 < qs.length) { setI(i + 1); setSel(null); setPicked([]); setChecked(null); return; }
    const r = A.recordQuiz(app.getState(), topicId, correct, qs.length, app.today);
    app.dispatch(A.replaceState, r.state);
    setResult({ ...r, correct });
  };
  const restart = () => { setI(0); setSel(null); setPicked([]); setChecked(null); setCorrect(0); setResult(null); };

  if (result) {
    const { passed, xp, newlyPassed } = result;
    return html`<div class="overlay" role="dialog" aria-label="Quiz-Ergebnis"><div class="overlay-inner" ref=${top}>
      ${passed && html`<${Confetti} />`}
      <div class="result">
        <${Mascot} mood=${passed ? 'happy' : 'encourage'} />
        <h1>${passed ? (newlyPassed ? 'Station geschafft!' : 'Stark wiederholt!') : 'Fast geschafft!'}</h1>
        <div class="big">${result.correct} von ${qs.length}</div>
        <span class="xp-gain">+${xp} XP</span>
        <p style="color:var(--ink-2);max-width:32ch">${passed ? 'Die nächste Station ist frei. Weiter so!' : 'Ab 4 richtigen Antworten ist die Station geschafft. Lies kurz den Lernzettel und versuch es nochmal.'}</p>
      </div>
      <div class="q-spacer"></div>
      <div class="sheet-actions">
        <button class="btn primary block" onClick=${app.closeOverlay}>Weiter lernen</button>
        ${!passed && html`<button class="btn line block" onClick=${() => app.openZettel(topicId)}>Lernzettel ansehen</button>`}
        <button class="btn ghost block" onClick=${restart}>Nochmal</button>
      </div>
    </div></div>`;
  }

  const optClass = k => {
    if (!checked) return '';
    if (k === q.answer) return 'right';
    return k === sel ? 'wrong' : '';
  };
  return html`<div class="overlay" role="dialog" aria-label=${`Quiz: ${plain(topic.title)}`}><div class="overlay-inner" ref=${top}>
    <div class="ov-head">
      <button class="icon-btn" aria-label="Quiz schließen" onClick=${app.closeOverlay}><${IconX} /></button>
      <div class="bar" aria-hidden="true"><i style=${`width:${((i + (checked ? 1 : 0)) / qs.length) * 100}%`}></i></div>
      <span class="q-count">${i + 1}/${qs.length}</span>
    </div>
    <div class="q-type">${TYPE_LABEL[q.type]}</div>
    <${Rich} class="q-text" text=${q.q} />
    ${q.type === 'mc' && html`<div class="options">${q.options.map((o, k) => html`<button class=${`option ${optClass(k)}`} aria-pressed=${sel === k} disabled=${!!checked} onClick=${() => setSel(k)}><${Rich} inline text=${o} /></button>`)}</div>`}
    ${q.type === 'tf' && html`<div class="options tf">${[[true, 'Richtig'], [false, 'Falsch']].map(([v, label]) => html`<button class=${`option ${checked ? (v === q.answer ? 'right' : v === sel ? 'wrong' : '') : ''}`} aria-pressed=${sel === v} disabled=${!!checked} onClick=${() => setSel(v)}>${label}</button>`)}</div>`}
    ${q.type === 'order' && html`
      <div class="order-answer">${picked.map((k, pos) => html`<button class=${`option order-item ${checked ? (k === pos ? 'right' : 'wrong') : ''}`} disabled=${!!checked} onClick=${() => setPicked(picked.filter(x => x !== k))}><b>${pos + 1}</b><${Rich} inline text=${q.items[k]} /></button>`)}</div>
      <div class="options pool">${pool.filter(k => !picked.includes(k)).map(k => html`<button class="option" data-i=${k} disabled=${!!checked} onClick=${() => setPicked([...picked, k])}><${Rich} inline text=${q.items[k]} /></button>`)}</div>`}
    ${checked && html`<div class=${`feedback ${checked.ok ? 'ok' : 'bad'}`} role="status" ref=${fb}>
        <${Mascot} mood=${checked.ok ? 'happy' : 'encourage'} />
        <div>
          <h3>${checked.ok ? 'Richtig!' : 'Nicht ganz.'}</h3>
          ${!checked.ok && q.type === 'mc' && html`<p><b>Richtig ist:</b> <${Rich} inline text=${q.options[q.answer]} /></p>`}
          ${!checked.ok && q.type === 'tf' && html`<p><b>Die Aussage ist ${q.answer ? 'richtig' : 'falsch'}.</b></p>`}
          ${!checked.ok && q.type === 'order' && html`<ol>${q.items.map(it => html`<li><${Rich} inline text=${it} /></li>`)}</ol>`}
          <${Rich} text=${q.explain} />
        </div>
      </div>`}
    <div class="q-spacer"></div>
    <div class="cta-row">
      ${checked
        ? html`<button class="btn primary block" onClick=${next}>Weiter</button>`
        : html`<button class="btn primary block" disabled=${!ready} onClick=${check}>Prüfen</button>`}
    </div>
  </div></div>`;
}
