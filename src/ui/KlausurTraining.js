import { useState, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { IconX, IconBack } from './icons.js';
import { Rich } from './Rich.js';
import { KLAUSUR_TYPES, generateTask, checkAnswer, parseNum } from '../logic/klausur.js';
import { buildCheckTurns, ask } from '../ai/tutor.js';
import { downscaleImage, dataUrlToBlob } from '../logic/image.js';
import * as A from '../state/actions.js';

const newSeed = () => Math.floor(Math.random() * 1e9) + 1;

function Solution({ task }) {
  return html`<div class="solution">${task.steps.map(st => html`<div class="sol-step"><h4>${st.title}</h4><pre>${st.lines.join('\n')}</pre></div>`)}</div>`;
}

function KiCheck({ task }) {
  const app = useApp();
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null);
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true); setOut({ text: '' });
    const res = await ask(app.caps.sample, buildCheckTurns(task, text), { images: photo ? [dataUrlToBlob(photo)] : undefined, onText: ({ text: t }) => setOut({ text: t }) });
    setBusy(false);
    setOut(res.ok ? { text: res.text } : { text: 'Die KI konnte gerade nicht antworten. Versuch es später nochmal.', err: true });
  };
  return html`<div class="card" style="margin-top:14px">
    <h2>Rechenweg von der KI prüfen lassen</h2>
    <div class="field"><label for="kt-text">Dein Rechenweg (oder Foto)</label><textarea id="kt-text" rows="4" value=${text} onInput=${e => setText(e.target.value)}></textarea></div>
    <div class="chips-wrap" style="margin-bottom:10px">
      <label class="btn small line">Foto wählen<input type="file" accept="image/*" hidden onChange=${async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPhoto(await downscaleImage(f)); }} /></label>
      ${photo && html`<span class="pill">Foto ausgewählt</span>`}
    </div>
    <button class="btn primary block" disabled=${busy || (!text.trim() && !photo)} onClick=${run}>${busy ? 'KI prüft …' : 'Prüfen lassen'}</button>
    ${out && html`<div class=${`msg ai ${out.err ? 'err' : ''}`} style="max-width:100%;margin-top:12px">${out.text ? html`<${Rich} text=${out.text} />` : html`<span class="typing"><i></i><i></i><i></i></span>`}</div>`}
  </div>`;
}

export function KlausurTraining() {
  const app = useApp();
  const [type, setType] = useState(null);
  const [task, setTask] = useState(null);
  const [vals, setVals] = useState({});
  const [result, setResult] = useState(null);
  const [showSol, setShowSol] = useState(false);
  const top = useRef(null);

  const start = t => {
    const tk = generateTask(t, newSeed());
    if (window.__PAUKBAR_TEST__) window.__PAUKBAR_TEST__.lastTask = tk;
    setType(t); setTask(tk); setVals({}); setResult(null); setShowSol(false);
  };
  useEffect(() => { top.current?.closest('.overlay')?.scrollTo(0, 0); }, [task]);

  const isRoots = task?.type === 'polydiv3';
  const nPoints = task?.type === 'extrem4' ? 3 : 1;
  const set = (k, v) => setVals(p => ({ ...p, [k]: v }));
  const check = () => {
    const input = isRoots
      ? { roots: [0, 1, 2].map(i => parseNum(vals[`r${i}`])).filter(n => !Number.isNaN(n)) }
      : { points: Array.from({ length: nPoints }, (_, i) => ({ x: parseNum(vals[`x${i}`]), y: parseNum(vals[`y${i}`]) })).filter(p => !Number.isNaN(p.x) && !Number.isNaN(p.y)) };
    const r = checkAnswer(task, input);
    if (r.correct && !result?.correct) app.dispatch(A.recordTraining, app.today, true);
    setResult(r);
  };
  const meta = KLAUSUR_TYPES.find(t => t.id === type);

  return html`<div class="overlay" role="dialog" aria-label="Klausur-Training"><div class="overlay-inner" ref=${top}>
    <div class="ov-head">
      ${task
        ? html`<button class="icon-btn" aria-label="Zurück" onClick=${() => { setTask(null); setType(null); }}><${IconBack} /></button>`
        : html`<button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button>`}
      <h1>Klausur-Training</h1>
    </div>
    ${!task && html`
      <p style="color:var(--ink-2)">Genau die drei Aufgabentypen eurer Klausur, immer mit neuen Zahlen. Rechne auf Papier, trag dein Ergebnis ein und vergleiche mit der Musterlösung.</p>
      <button class="choice probe-choice" onClick=${app.openMatheProbe}><span class="badge" style="--c:var(--primary)">★</span><span>Ganze Probeklausur<small>90 Minuten · 54 Punkte · jedes Mal neue Zahlen</small></span></button>
      <div class="choice-grid">${KLAUSUR_TYPES.map(t => html`<button class="choice" onClick=${() => start(t.id)}><span class="badge" style="--c:#2f6fed">${t.nr}</span><span>${t.label}<small>Aufgabe ${t.nr} in der Klausur</small></span></button>`)}</div>`}
    ${task && html`
      <div class="q-type">Aufgabe ${meta.nr} · ${meta.label}</div>
      <p class="q-text">${task.prompt}</p>
      <p style="color:var(--ink-2);font-size:15px">Rechne auf Papier. Trag dann dein Ergebnis ein (Komma oder Punkt, Minus geht beides).</p>
      ${isRoots
        ? html`<div class="answer-grid">${['x₁', 'x₂', 'x₃'].map((l, i) => html`<div class="field"><label for=${`kt-r${i}`}>${l}</label><input id=${`kt-r${i}`} inputmode="decimal" value=${vals[`r${i}`] || ''} onInput=${e => set(`r${i}`, e.target.value)} /></div>`)}</div>`
        : Array.from({ length: nPoints }, (_, i) => html`<div class="answer-grid two">
            <div class="field"><label for=${`kt-x${i}`}>${nPoints > 1 ? `Punkt ${i + 1}: x` : 'Wendepunkt: x'}</label><input id=${`kt-x${i}`} inputmode="decimal" value=${vals[`x${i}`] || ''} onInput=${e => set(`x${i}`, e.target.value)} /></div>
            <div class="field"><label for=${`kt-y${i}`}>${nPoints > 1 ? `Punkt ${i + 1}: y` : 'Wendepunkt: y'}</label><input id=${`kt-y${i}`} inputmode="decimal" value=${vals[`y${i}`] || ''} onInput=${e => set(`y${i}`, e.target.value)} /></div>
          </div>`)}
      ${result && html`<div class=${`feedback ${result.correct ? 'ok' : 'bad'}`} role="status">
        <${Mascot} mood=${result.correct ? 'happy' : 'encourage'} />
        <div><h3>${result.correct ? 'Richtig!' : 'Noch nicht ganz.'}</h3>
          ${result.correct ? html`<p>+20 XP. Vergleiche deinen Weg mit der Musterlösung.</p>` : html`<ul style="margin:0;padding-left:18px">${result.feedback.map(f => html`<li>${f}</li>`)}</ul>`}</div>
      </div>`}
      ${(result?.correct || showSol) && html`<${Solution} task=${task} />`}
      <div class="q-spacer"></div>
      <div class="cta-row sheet-actions">
        <button class="btn primary block" onClick=${check}>Prüfen</button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <button class="btn line" onClick=${() => setShowSol(true)}>Lösung zeigen</button>
          <button class="btn ghost" onClick=${() => start(type)}>Neue Aufgabe</button>
        </div>
      </div>
      ${app.caps.sample && html`<${KiCheck} task=${task} key=${task.seed} />`}`}
  </div></div>`;
}
