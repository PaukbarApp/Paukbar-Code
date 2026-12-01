import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet } from './Sheet.js';
import { plannerSubjects, plannerSubject } from '../content/catalog.js';
import { badges, weekSummary } from '../logic/badges.js';
import { subjectAverage, overallAverage } from '../logic/grades.js';
import * as A from '../state/actions.js';

const de = x => String(x).replace('.', ',');

export function BadgesCard() {
  const { state } = useApp();
  const list = badges(state);
  return html`<div class="card"><h2>Abzeichen</h2>
    <p class="entry-meta" style="margin-bottom:10px">${list.filter(b => b.earned).length} von ${list.length} gesammelt</p>
    <div class="badges">${list.map(b => html`<div class=${`badge-item ${b.earned ? 'on' : ''}`} title=${b.desc}><span class="medal">${b.earned ? '★' : '?'}</span><b>${b.title}</b><span>${b.desc}</span></div>`)}</div>
  </div>`;
}

export function WeekCard() {
  const { state, today } = useApp();
  const w = weekSummary(state, today);
  const max = Math.max(20, ...w.days.map(d => d.xp));
  return html`<div class="card"><h2>Diese Woche</h2>
    <div class="week-bars">${w.days.map(d => html`<div><i class=${d.xp ? '' : 'off'} style=${`height:${Math.max(4, (d.xp / max) * 64)}px`}></i>${d.wd}</div>`)}</div>
    <p class="entry-meta">${w.activeDays} Lerntage · ${w.xp} XP · ${w.quizzes} Quizze · ${w.cards} Karteikarten · ${w.minutes} Min. Timer</p>
  </div>`;
}

export function GradesSheet() {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id);
  const [v, setV] = useState('2');
  const [kind, setKind] = useState('schriftlich');
  const grades = app.state.grades || {};
  const add = () => app.dispatch(A.setGrades, subjectId, [...(grades[subjectId] || []), { v: Number(v), kind }]);
  const remove = (sid, idx) => app.dispatch(A.setGrades, sid, grades[sid].filter((_, i) => i !== idx));
  const total = overallAverage(grades);
  return html`<${Sheet} onClose=${app.closeSheet} label="Notenrechner">
    <h2>Notenrechner</h2>
    <p class="sub">Schriftlich zählt 60 %, mündlich 40 % – wie in deinem LG-4-Merkblatt. Nur zur Orientierung.</p>
    <div class="field"><label for="g-subj">Fach</label><select id="g-subj" value=${subjectId} onChange=${e => setSubjectId(e.target.value)}>${subjects.map(s => html`<option value=${s.id}>${s.name}</option>`)}</select></div>
    <div class="answer-grid two">
      <div class="field"><label for="g-v">Note</label><select id="g-v" value=${v} onChange=${e => setV(e.target.value)}>${[1, 2, 3, 4, 5, 6].map(n => html`<option value=${n}>${n}</option>`)}</select></div>
      <div class="field"><label for="g-k">Art</label><select id="g-k" value=${kind} onChange=${e => setKind(e.target.value)}><option value="schriftlich">schriftlich</option><option value="muendlich">mündlich</option></select></div>
    </div>
    <button class="btn primary block" onClick=${add}>Hinzufügen</button>
    <div style="margin-top:14px">
      ${Object.entries(grades).filter(([, l]) => l.length).map(([sid, l]) => html`<div class="grade-row">
        <div><b>${plannerSubject(app.state, sid).name}</b><div class="grade-chips">${l.map((g, i) => html`<button class="grade-chip" aria-label=${`Note ${g.v} entfernen`} onClick=${() => remove(sid, i)}>${g.v} ${g.kind === 'schriftlich' ? 's' : 'm'} ×</button>`)}</div></div>
        <span class="pill">Schnitt ${de(subjectAverage(l))}</span>
      </div>`)}
      ${total !== null && html`<p style="font-weight:800;margin-top:12px">Gesamtschnitt ${de(total)}</p>`}
    </div>
  <//>`;
}
