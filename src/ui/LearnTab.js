import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { IconCheck, IconClock, IconTrophy } from './icons.js';
import { subjectsForProfile, getSubject } from '../content/catalog.js';
import { topicPhases } from '../logic/phases.js';
import { daysUntil } from '../logic/dates.js';
import { upNext } from '../logic/planner.js';
import { studyPlan } from '../logic/studyplan.js';
import { getTopic } from '../content/catalog.js';
import { plain } from './Rich.js';
import { NotfallBanner } from './Insights.js';

export function Countdown() {
  const { state, today } = useApp();
  const { examDate, degree } = state.profile;
  if (!examDate) return null;
  const n = daysUntil(today, examDate);
  const label = degree === 'abi' ? 'Abi' : 'Fachabi';
  if (n < 0) return html`<span class="countdown">${label}-Prüfung vorbei</span>`;
  if (n === 0) return html`<span class="countdown"><b>${label} ist heute!</b></span>`;
  return html`<span class="countdown">${label} in <b>${n}</b> ${n === 1 ? 'Tag' : 'Tagen'}</span>`;
}

function TopicList({ subject }) {
  const app = useApp();
  const phases = subject.topics.map(t => topicPhases(app.state, t.id));
  const nextIdx = phases.findIndex(p => !p.done);
  return html`<ol class="topics">${subject.topics.map((t, i) => {
    const p = phases[i];
    return html`<li><button class=${`topic-card ${p.done ? 'done' : ''} ${i === nextIdx ? 'next' : ''}`} style=${`--c:${subject.color}`} onClick=${() => app.openStation(t.id)}>
      <span class="tnum">${p.done ? html`<${IconCheck} />` : i + 1}</span>
      <span class="tbody"><b>${plain(t.title)}</b><span class="tshort">${plain(t.short)}</span>
        <span class="tphases" aria-label=${`${p.count} von 3 Lernphasen`}><i class=${p.zettel ? 'on' : ''}></i><i class=${p.cards ? 'on' : ''}></i><i class=${p.quiz ? 'on' : ''}></i>${i === nextIdx && html`<span class="nexttag">Als Nächstes</span>`}</span></span>
    </button></li>`;
  })}</ol>`;
}

function Goal() {
  const app = useApp();
  const { state, today } = app;
  const log = state.log?.[today] || {};
  const q = Math.min(1, log.quizzes || 0), c = Math.min(10, log.cards || 0);
  const exams = state.planner.entries.filter(e => e.kind === 'exam' && e.date >= today && e.topicIds?.length).sort((a, b) => a.date.localeCompare(b.date));
  const exam = exams[0];
  const todays = exam ? (studyPlan(exam, today, state.progress)[today] || []).filter(id => getTopic(id)) : [];
  return html`<div class="goal">
    <div class="goal-head"><h2>Heute</h2>${q && c === 10 ? html`<span class="pill" style="background:var(--ok-soft);color:var(--ok)">Tagesziel geschafft</span>` : null}</div>
    <div class="goal-row">
      <div class=${`goal-item ${q ? 'done' : ''}`}><span>Quiz <span>${q}/1</span></span><div class="bar"><i style=${`width:${q * 100}%`}></i></div></div>
      <div class=${`goal-item ${c === 10 ? 'done' : ''}`}><span>Karteikarten <span>${c}/10</span></span><div class="bar"><i style=${`width:${c * 10}%`}></i></div></div>
    </div>
    ${todays.length > 0 && html`<div class="goal-plan"><span>Lernplan für <b>${exam.title}</b>: ${todays.map(id => plain(getTopic(id).topic.title)).join(', ')}</span><button class="btn small marker" onClick=${() => app.openStation(todays[0])}>Üben</button></div>`}
  </div>`;
}

export function LearnTab() {
  const app = useApp();
  const { state, openKlausur } = app;
  const subjects = subjectsForProfile(state.profile);
  const [sel, setSel] = useState(() => (subjects.find(s => s.topics.length) || subjects[0])?.id);
  const subject = getSubject(sel) || subjects[0];
  const done = subject ? subject.topics.filter(t => state.progress[t.id]?.passed).length : 0;
  return html`<div class="page">
    <div class="hello"><h1>Hallo ${state.profile.name}!</h1><${Countdown} /></div>
    <${NotfallBanner} />
    <${Goal} />
    <div class="subject-bar" role="group" aria-label="Fach wählen">
      ${subjects.map(s => html`<button class="subject-chip" aria-pressed=${s.id === sel} style=${`--c:${s.color}`} onClick=${() => setSel(s.id)}><span class="dot"></span>${s.short}</button>`)}
    </div>
    <div class="tools">
      ${Object.keys(state.mistakes || {}).length > 0 && html`<button class="btn small line" onClick=${() => app.openMistakes()}>Fehler-Training (${Object.values(state.mistakes).filter(m => getTopic(m.topicId)).length})</button>`}
      <button class="btn small line" onClick=${() => app.openRandom()}>Zufallsprüfung</button>
      <button class="btn small line" onClick=${() => app.openExam()}>Probeklausur</button>
      <button class="btn small line" onClick=${() => app.openNotfall(null, subject?.topics.length ? subject.id : null)}>Klausur-Notfall</button>
      <button class="btn small line" onClick=${app.openTimer}>Lerntimer</button>
    </div>
    ${subject && html`
      <div class="subject-head"><h2>${subject.name}</h2>${subject.topics.length > 0 && html`<span class="pill">${done}/${subject.topics.length} geschafft</span>`}</div>
      ${subject.id === 'mathe' && html`<button class="btn marker klausur-btn" onClick=${openKlausur}><${IconTrophy} />Klausur-Training: die 3 Aufgabentypen</button>`}
      ${subject.topics.length > 0 && html`<${TopicList} subject=${subject} />`}
      ${subject.comingSoon.length > 0 && html`<div class="soon"><h3><${IconClock} width="18" height="18" />Kommt bald</h3><ul>${subject.comingSoon.map(c => html`<li>${c}</li>`)}</ul></div>`}`}
  </div>`;
}
