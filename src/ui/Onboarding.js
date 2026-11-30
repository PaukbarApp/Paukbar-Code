import { useState } from 'preact/hooks';
import { html } from './html.js';
import { Mascot } from './Mascot.js';
import { IconBack } from './icons.js';
import { SUBJECTS, TRACK_SUBJECTS, TRACKS_FOR_DEGREE, TRACK_LABEL } from '../content/catalog.js';

export const BUNDESLAENDER = ['Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern', 'Niedersachsen', 'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen', 'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen'];
export const SCHULFORMEN = ['Fachoberschule', 'Berufsoberschule', 'Berufliches Gymnasium', 'Gymnasium', 'Gesamtschule', 'Oberschule', 'Realschule', 'Andere'];
export const GRADES = [9, 10, 11, 12, 13];
export const DEFAULT_EXAM_DATE = '2027-05-03';
const TRACK_HINT = { wirtschaft: 'BWL, VWL, Marketing', technik: 'Physik, Technik', soziales: 'Pädagogik, Gesundheit', allgemein: 'ohne Schwerpunkt' };

export function ProfileFields({ p, set }) {
  return html`
    <div class="field"><label for="f-name">Vorname oder Spitzname</label>
      <input id="f-name" autocomplete="given-name" value=${p.name} onInput=${e => set({ name: e.target.value })} /></div>
    <div class="field"><label for="f-school">Schule</label>
      <input id="f-school" value=${p.school} placeholder="z. B. BBS am Markt" onInput=${e => set({ school: e.target.value })} /></div>
    <div class="field"><label for="f-type">Schulform</label>
      <select id="f-type" value=${p.schoolType} onChange=${e => set({ schoolType: e.target.value })}>
        <option value="">Bitte wählen</option>${SCHULFORMEN.map(s => html`<option value=${s}>${s}</option>`)}
      </select></div>
    <div class="field"><label for="f-grade">Klasse</label>
      <select id="f-grade" value=${p.grade ?? ''} onChange=${e => set({ grade: e.target.value ? Number(e.target.value) : null })}>
        <option value="">Bitte wählen</option>${GRADES.map(g => html`<option value=${g}>${g}</option>`)}
      </select></div>`;
}

export function DegreeFields({ p, set }) {
  const tracks = p.degree ? TRACKS_FOR_DEGREE[p.degree] : [];
  const pickDegree = degree => set({ degree, track: TRACKS_FOR_DEGREE[degree].includes(p.track) ? p.track : null });
  return html`
    <div class="choice-grid" style="grid-template-columns:1fr 1fr;margin-bottom:18px">
      <button class="choice" aria-pressed=${p.degree === 'fachabi'} onClick=${() => pickDegree('fachabi')}><span>Fachabi<small>Fachhochschulreife</small></span></button>
      <button class="choice" aria-pressed=${p.degree === 'abi'} onClick=${() => pickDegree('abi')}><span>Abi<small>Abitur</small></span></button>
    </div>
    ${tracks.length > 0 && html`<p style="font-weight:700;margin-bottom:8px">Fachrichtung</p>
      <div class="choice-grid" style="margin-bottom:18px">
        ${tracks.map(t => html`<button class="choice" aria-pressed=${p.track === t} onClick=${() => set({ track: t, subjects: p.track === t ? p.subjects : [] })}><span>${TRACK_LABEL[t]}<small>${TRACK_HINT[t]}</small></span></button>`)}
      </div>`}
    <div class="field"><label for="f-land">Bundesland</label>
      <select id="f-land" value=${p.bundesland} onChange=${e => set({ bundesland: e.target.value })}>
        <option value="">Bitte wählen</option>${BUNDESLAENDER.map(b => html`<option value=${b}>${b}</option>`)}
      </select></div>`;
}

export function SubjectPicker({ selected, onToggle }) {
  return html`<div class="chips-wrap">${SUBJECTS.map(s => html`<button class="checkchip" aria-pressed=${selected.includes(s.id)} onClick=${() => onToggle(s.id)} style=${`--c:${s.color}`}>
    <span class="badge" style=${`--c:${s.color}`}>${s.abbr}</span>${s.short}</button>`)}</div>`;
}

export function Onboarding({ onDone }) {
  const [step, setStep] = useState(0);
  const [p, setP] = useState({ name: '', school: '', schoolType: '', grade: null, degree: null, track: null, bundesland: '', examDate: DEFAULT_EXAM_DATE, subjects: [] });
  const set = patch => setP(prev => ({ ...prev, ...patch }));
  const next = () => {
    if (step === 3 && !p.subjects.length) set({ subjects: TRACK_SUBJECTS[p.track] || [] });
    setStep(step + 1);
  };
  const toggle = id => set({ subjects: p.subjects.includes(id) ? p.subjects.filter(x => x !== id) : [...p.subjects, id] });
  const canNext = [true, p.name.trim().length > 0, !!(p.degree && p.track), !!p.examDate, p.subjects.length > 0][step];

  if (step === 0) return html`<main class="onb">
    <div class="onb-body">
      <div class="hero-welcome"><${Mascot} mood="happy" /></div>
      <h1>Willkommen bei <span class="mark">Paukbar</span></h1>
      <p class="lead">Kurze Quizze, klare Lernzettel, ein Planer für deine Hausaufgaben und eine KI, die dir Schritt für Schritt hilft. Erst ein paar Fragen, dann geht's los.</p>
    </div>
    <div class="onb-foot"><button class="btn primary" onClick=${() => setStep(1)}>Los geht's</button></div>
  </main>`;

  const titles = ['', 'Erzähl kurz von dir', 'Worauf lernst du hin?', 'Wann ist deine Prüfung?', 'Deine Fächer'];
  const leads = ['', 'Damit die App zu deiner Schule passt. Alles bleibt privat.', 'Danach richten sich Fächer und Inhalte.', 'Wir zählen die Tage für dich runter. Du kannst das Datum später ändern.', 'Vorausgewählt nach deiner Fachrichtung. Tippe, um Fächer an- oder abzuwählen.'];
  return html`<main class="onb">
    <div class="onb-progress" aria-hidden="true"><i style=${`width:${step * 25}%`}></i></div>
    <div class="onb-body">
      <h1>${titles[step]}</h1>
      <p class="lead">${leads[step]}</p>
      ${step === 1 && html`<${ProfileFields} p=${p} set=${set} />`}
      ${step === 2 && html`<${DegreeFields} p=${p} set=${set} />`}
      ${step === 3 && html`<div class="field"><label for="f-exam">Datum deiner Abschlussprüfung</label>
        <input id="f-exam" type="date" value=${p.examDate} onInput=${e => set({ examDate: e.target.value })} /></div>`}
      ${step === 4 && html`<${SubjectPicker} selected=${p.subjects} onToggle=${toggle} />`}
    </div>
    <div class="onb-foot">
      <button class="icon-btn" aria-label="Zurück" onClick=${() => setStep(step - 1)}><${IconBack} /></button>
      ${step < 4
        ? html`<button class="btn primary" disabled=${!canNext} onClick=${next}>Weiter</button>`
        : html`<button class="btn primary" disabled=${!canNext} onClick=${() => onDone(p)}>Fertig</button>`}
    </div>
  </main>`;
}
