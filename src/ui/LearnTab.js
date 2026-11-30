import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { subjectsForProfile } from '../content/catalog.js';
import { daysUntil } from '../logic/dates.js';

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

export function LearnTab() {
  const { state } = useApp();
  const subjects = subjectsForProfile(state.profile);
  const [sel, setSel] = useState(() => (subjects.find(s => s.topics.length) || subjects[0])?.id);
  return html`<div class="page">
    <div class="hello"><h1>Hallo ${state.profile.name}!</h1><${Countdown} /></div>
    <div class="subject-bar" role="group" aria-label="Fach wählen">
      ${subjects.map(s => html`<button class="subject-chip" aria-pressed=${s.id === sel} style=${`--c:${s.color}`} onClick=${() => setSel(s.id)}><span class="dot"></span>${s.short}</button>`)}
    </div>
  </div>`;
}
