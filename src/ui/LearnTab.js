import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Confirm } from './Sheet.js';
import { StationSheet } from './StationSheet.js';
import { IconCheck, IconLock, IconPlay, IconClock, IconTrophy } from './icons.js';
import { subjectsForProfile, getSubject } from '../content/catalog.js';
import { stationStatuses } from '../logic/progress.js';
import { daysUntil } from '../logic/dates.js';
import { upNext } from '../logic/planner.js';
import { studyPlan } from '../logic/studyplan.js';
import { hasFormeln } from './Tools.js';
import { getTopic } from '../content/catalog.js';
import { plain } from './Rich.js';

const ROW = 112;
const OFFSETS = [0, 22, 0, -22];
const xOf = i => 50 + OFFSETS[i % 4];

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

function Trail({ count, doneUntil }) {
  const H = count * ROW;
  const pts = Array.from({ length: count }, (_, i) => [xOf(i), i * ROW + 54]);
  const d = (upto) => pts.slice(0, upto + 1).map(([x, y], i) => (i === 0 ? `M${x} ${y}` : `C${pts[i - 1][0]} ${pts[i - 1][1] + 56} ${x} ${y - 56} ${x} ${y}`)).join(' ');
  return html`<svg class="trail" viewBox=${`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden="true">
    <path d=${d(count - 1)} fill="none" stroke="var(--line)" stroke-width="10" stroke-dasharray="2 16" stroke-linecap="round" vector-effect="non-scaling-stroke" />
    ${doneUntil > 0 && html`<path d=${d(doneUntil)} fill="none" stroke="var(--marker)" stroke-width="18" stroke-linecap="round" opacity=".9" vector-effect="non-scaling-stroke" />`}
  </svg>`;
}

function Path({ subject }) {
  const app = useApp();
  const ids = subject.topics.map(t => t.id);
  const statuses = stationStatuses(ids, app.state.progress);
  const lastReached = Math.max(0, statuses.lastIndexOf('done') + 1, statuses.indexOf('current'));
  const open = (id, status) => {
    if (status !== 'locked') return app.openSheet(() => html`<${StationSheet} topicId=${id} />`);
    app.openSheet(() => html`<${Confirm} title="Station noch gesperrt" text="Normalerweise schaltest du Stationen der Reihe nach frei. Du kannst aber auch direkt hierhin springen." yes="Trotzdem öffnen" onYes=${() => app.openSheet(() => html`<${StationSheet} topicId=${id} />`)} onClose=${app.closeSheet} />`);
  };
  return html`<div class="path" style=${`height:${ids.length * ROW}px`}>
    <${Trail} count=${ids.length} doneUntil=${Math.min(lastReached, ids.length - 1)} />
    ${subject.topics.map((t, i) => html`<div class="station-row" style=${`position:absolute;left:0;right:0;top:${i * ROW}px`}>
      <button class=${`station ${statuses[i]}`} style=${`left:${xOf(i)}%`} onClick=${() => open(t.id, statuses[i])} aria-label=${`Station ${i + 1}: ${plain(t.title)} (${{ done: 'geschafft', current: 'als Nächstes', locked: 'gesperrt' }[statuses[i]]})`}>
        <span class="disc">${statuses[i] === 'done' ? html`<${IconCheck} />` : statuses[i] === 'current' ? html`<${IconPlay} />` : html`<${IconLock} />`}</span>
        <span class="label">${plain(t.title)}</span>
      </button>
    </div>`)}
  </div>`;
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
    <${Goal} />
    <div class="subject-bar" role="group" aria-label="Fach wählen">
      ${subjects.map(s => html`<button class="subject-chip" aria-pressed=${s.id === sel} style=${`--c:${s.color}`} onClick=${() => setSel(s.id)}><span class="dot"></span>${s.short}</button>`)}
    </div>
    <div class="tools">
      ${Object.keys(state.mistakes || {}).length > 0 && html`<button class="btn small line" onClick=${() => app.openMistakes()}>Fehler-Training (${Object.values(state.mistakes).filter(m => getTopic(m.topicId)).length})</button>`}
      <button class="btn small line" onClick=${app.openExam}>Probeklausur</button>
      ${subject && hasFormeln(subject.id) && html`<button class="btn small line" onClick=${() => app.openFormeln(subject.id)}>Formeln</button>`}
      <button class="btn small line" onClick=${app.openTimer}>Lerntimer</button>
    </div>
    ${subject && html`
      <div class="subject-head"><h2>${subject.name}</h2>${subject.topics.length > 0 && html`<span class="pill">${done}/${subject.topics.length} geschafft</span>`}</div>
      ${subject.id === 'mathe' && html`<button class="btn marker klausur-btn" onClick=${openKlausur}><${IconTrophy} />Klausur-Training: die 3 Aufgabentypen</button>`}
      ${subject.topics.length > 0 && html`<${Path} subject=${subject} />`}
      ${subject.comingSoon.length > 0 && html`<div class="soon"><h3><${IconClock} width="18" height="18" />Kommt bald</h3><ul>${subject.comingSoon.map(c => html`<li>${c}</li>`)}</ul></div>`}`}
  </div>`;
}
