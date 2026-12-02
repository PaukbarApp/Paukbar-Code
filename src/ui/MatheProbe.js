import { useState, useMemo } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { IconX } from './icons.js';
import { Mascot } from './Mascot.js';
import { mathExam, examGrade } from '../logic/probeklausur.js';
import * as A from '../state/actions.js';

// Ganze Mathe-Probeklausur like the class template: rechnen auf Papier, Lösung aufdecken, eigene Punkte eintragen.
export function MatheProbeView() {
  const app = useApp();
  const [seed, setSeed] = useState(() => 1 + Math.floor(Math.random() * 1e6));
  const exam = useMemo(() => mathExam(seed), [seed]);
  const [shown, setShown] = useState({});
  const [pts, setPts] = useState({});
  const [evaluated, setEvaluated] = useState(false);
  const [xpDone, setXpDone] = useState(false);
  const sum = Object.values(pts).reduce((a, b) => a + b, 0);
  const result = evaluated ? examGrade(sum, exam.total) : null; // follows later changes of the points
  const again = () => { setSeed(s => s + 7919); setShown({}); setPts({}); setEvaluated(false); setXpDone(false); document.querySelector('.probe')?.closest('.overlay')?.scrollTo(0, 0); };
  const finish = () => {
    if (!xpDone && sum > 0) { app.dispatch(A.rewardXp, app.today, sum); setXpDone(true); } // once per exam
    setEvaluated(true);
  };
  return html`<div class="overlay" role="dialog" aria-label="Mathe-Probeklausur"><div class="overlay-inner probe">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>Probeklausur Nr. ${exam.nr}</h1></div>
    <div class="probe-info"><b>90 Minuten · 54 Punkte</b><span>Rechne auf Papier. Dann Lösung aufdecken und deine Punkte eintragen.</span></div>
    ${exam.tasks.map(t => html`<section class="card probe-task">
      <div class="probe-h"><h2>Aufgabe ${t.nr}: ${t.title}</h2><span>(${t.points} Punkte)</span></div>
      <p>${t.intro}</p>
      ${t.given.map(g => html`<p class="probe-formula">${g}</p>`)}
      ${t.parts.map(p => { const key = `${t.nr}${p.id}`; return html`<div class="probe-part">
        <div class="probe-q"><b>${p.id})</b><span>${p.text}</span><em>(${p.points} P.)</em></div>
        ${shown[key]
          ? html`<div class="probe-sol">${p.steps.map(st => html`<p>${st}</p>`)}<p class="probe-res">${p.result}</p></div>
            <div class="probe-pts" role="group" aria-label=${`Punkte für ${t.nr} ${p.id})`}><span>Deine Punkte:</span>${Array.from({ length: p.points + 1 }, (_, n) => html`<button aria-pressed=${pts[key] === n} onClick=${() => setPts({ ...pts, [key]: n })}>${n}</button>`)}</div>`
          : html`<button class="btn small line" aria-label=${`Lösung zeigen: ${t.nr} ${p.id})`} onClick=${() => setShown({ ...shown, [key]: true })}>Lösung zeigen</button>`}
      </div>`; })}
    </section>`)}
    ${result && html`<div class="card probe-result"><${Mascot} mood=${result.grade <= 3 ? 'happy' : 'encourage'} /><div>
      <h2>Note ${result.grade} <small>(geschätzt)</small></h2><p>${sum} von 54 Punkten (${result.pct} %). Schätzung nach IHK-Schlüssel – deine Lehrkraft kann anders bewerten.</p></div></div>`}
    <div class="probe-bar"><b>${sum} / 54 Punkte</b>
      ${result ? html`<button class="btn primary" onClick=${again}>Neue Probeklausur</button>` : html`<button class="btn primary" onClick=${finish}>Auswerten</button>`}</div>
  </div></div>`;
}
