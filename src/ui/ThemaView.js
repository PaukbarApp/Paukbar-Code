import { html } from './html.js';
import { useApp } from './context.js';
import { IconBack, IconCheck, IconSpark } from './icons.js';
import { plain } from './Rich.js';
import { getTopic } from '../content/catalog.js';
import { topicPhases } from '../logic/phases.js';
import { hasFormeln } from './Tools.js';

export function ThemaView({ topicId }) {
  const app = useApp();
  const { subject, topic, index } = getTopic(topicId);
  const p = topicPhases(app.state, topicId);
  const best = app.state.progress[topicId]?.best;
  const phases = [
    { id: 'zettel', n: 1, title: 'Lernzettel lesen', sub: 'Alles Wichtige auf einer Seite, mit Beispiel und Prüfungsfallen.', btn: 'Lernzettel ansehen', done: p.zettel, go: () => app.openZettel(topicId) },
    { id: 'cards', n: 2, title: 'Karteikarten', sub: 'Begriffe wiederholen, bis sie sitzen – manchmal andersrum.', btn: 'Karteikarten', done: p.cards, go: () => app.openCards(topicId) },
    { id: 'quiz', n: 3, title: 'Quiz', sub: best !== undefined ? `Bestes Ergebnis: ${best} von 6 · ab 4 geschafft` : '6 Fragen · ab 4 richtigen ist das Thema geschafft.', btn: 'Quiz starten', done: p.quiz, go: () => app.startQuiz(topicId) },
  ];
  if (p.mistakes) phases.push({ id: 'mistakes', n: 4, title: 'Fehler wiederholen', sub: `${p.mistakes} ${p.mistakes === 1 ? 'Frage' : 'Fragen'}, die du falsch hattest.`, btn: 'Fehler wiederholen', done: false, go: () => app.openMistakes(topicId) });
  const next = phases.find(ph => ph.id === p.next);
  return html`<div class="overlay" role="dialog" aria-label=${`Thema: ${plain(topic.title)}`} style=${`--c:${subject.color}`}><div class="overlay-inner thema">
    <div class="ov-head"><button class="icon-btn" aria-label="Zurück zur Themenliste" onClick=${app.closeOverlay}><${IconBack} /></button><span class="pill">${subject.short} · Thema ${index + 1}</span></div>
    <h1 class="thema-title">${plain(topic.title)}</h1>
    <p class="thema-short">${plain(topic.short)}</p>
    <div class="thema-progress"><div class="bar"><i style=${`width:${(p.count / 3) * 100}%`}></i></div><span>${p.done ? 'Geschafft ✓' : `${p.count} von 3 Phasen`}</span></div>
    <ol class="phases">${phases.map(ph => html`<li class=${`phase ${ph.done ? 'done' : ''} ${ph.id === p.next ? 'now' : ''}`}>
      <span class="phase-nr">${ph.done ? html`<${IconCheck} />` : ph.n}</span>
      <div class="phase-body"><b>${ph.title}</b><span>${ph.sub}</span></div>
      <button class=${`btn small ${ph.id === p.next ? 'primary' : 'line'}`} onClick=${ph.go}>${ph.btn}</button>
    </li>`)}</ol>
    ${next && html`<button class="btn primary block" style="margin-top:8px" onClick=${next.go}>Weiter: ${next.title}</button>`}
    ${!next && html`<p class="thema-done">Stark! Dieses Thema hast du durch. Wiederhole ab und zu die Karteikarten.</p>`}
    <div class="card practice-card"><div><b>Mehr üben</b><span>8 gemischte Fragen, jedes Mal andere – auch mit mehreren richtigen Antworten.</span></div>
      <button class="btn small primary" onClick=${() => app.openPractice(topicId)}>Mehr üben</button></div>
    <div class="thema-extras">
      ${app.caps.sample && html`<button class="btn small ghost" onClick=${() => app.openKi({ topicId })}><${IconSpark} />KI zu diesem Thema fragen</button>`}
      ${hasFormeln(topicId) && html`<button class="btn small line" onClick=${() => app.openFormeln(topicId)}>Formeln</button>`}
    </div>
  </div></div>`;
}
