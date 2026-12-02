import { useState, useMemo, useRef, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { IconX, IconBack } from './icons.js';
import { Rich, plain } from './Rich.js';
import { getTopic } from '../content/catalog.js';
import { canReverse, cardFaces, cardsForTopic, dueCards } from '../logic/cards.js';
import * as A from '../state/actions.js';

const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function Flashcards({ topicId }) {
  const app = useApp();
  const { subject, topic } = getTopic(topicId);
  const all = useMemo(() => cardsForTopic(topic), [topicId]);
  const byId = useMemo(() => Object.fromEntries(all.map(c => [c.id, c])), [all]);
  const [queue, setQueue] = useState(() => shuffle(dueCards(all, app.getState().cards, app.today)).map(c => c.id));
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const [started, setStarted] = useState(queue.length > 0);
  const card = byId[queue[0]];
  // About every third card is asked the other way round: explanation first, which term is it?
  const [rev] = useState(() => Object.fromEntries(all.map(c => [c.id, canReverse(c) && Math.random() < 0.35])));
  const faces = card ? cardFaces(card, rev[card.id]) : null;
  useEffect(() => { if (!card) app.dispatch(A.markPhase, topicId, 'cards'); }, [!card]);
  const history = useRef([]);
  const [canUndo, setCanUndo] = useState(false);
  const answer = ok => {
    history.current.push({ queue, known, global: app.getState() });
    setCanUndo(true);
    app.dispatch(A.reviewCard, card.id, ok, app.today);
    setFlipped(false);
    if (ok) { setKnown(k => k + 1); setQueue(q => q.slice(1)); } else setQueue(q => [...q.slice(1), q[0]]);
  };
  const undo = () => {
    const h = history.current.pop();
    if (!h) return;
    app.dispatch(A.replaceState, h.global);
    setQueue(h.queue); setKnown(h.known); setFlipped(false);
    setCanUndo(history.current.length > 0);
  };
  const practiceAll = () => { setQueue(shuffle(all).map(c => c.id)); setStarted(true); setKnown(0); };

  return html`<div class="overlay notes-ov" role="dialog" aria-label="Karteikarten" style=${`--c:${subject.color}`}><div class="overlay-inner">
    <div class="ov-head">
      <button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button>
      <h1>Karteikarten</h1>
      ${card && html`<span class="fc-count pill">Noch ${queue.length}</span>`}
    </div>
    <p class="kicker" style="text-align:left">${subject.name} · ${plain(topic.title)}</p>
    ${!started && html`<div class="empty"><${Mascot} mood="happy" /><h2>Für heute alles wiederholt</h2><p>Deine Karten kommen wieder, wenn du sie wiederholen solltest: erst nach einem Tag, dann nach 2, 4, 7 und 14 Tagen.</p>
      <button class="btn line" onClick=${practiceAll}>Trotzdem alle üben</button></div>`}
    ${started && !card && html`<div class="empty"><${Mascot} mood="happy" /><h2>Alle Karten geschafft!</h2><p>${known} gewusst, +${known * 2} XP. Was du heute nicht wusstest, kommt morgen wieder.</p>
      <button class="btn primary" onClick=${app.closeOverlay}>Fertig</button></div>`}
    ${card && html`
      <div class=${`flashcard ${flipped ? 'flipped' : ''}`} onClick=${() => setFlipped(f => !f)}>
        <div class="fc-inner">
          <div class="fc-face fc-front" aria-hidden=${flipped}>
            <span class="tape"></span>
            <span class="fc-label">${faces.label}</span>
            <div class=${rev[card.id] ? 'fc-q' : 'fc-term'}><${Rich} text=${faces.front} /></div>
            <span class="fc-hint">Tippen zum Umdrehen</span>
          </div>
          <div class="fc-face fc-back" aria-hidden=${!flipped}>
            <span class="fc-label">Antwort</span>
            <div class="fc-a"><${Rich} text=${faces.back} /></div>
          </div>
        </div>
      </div>
      <div class="sheet-actions">
        <button class="btn small ghost fc-undo" aria-label="Zurück zur letzten Karte" disabled=${!canUndo} onClick=${undo}><${IconBack} />Zurück</button>
        ${!flipped
          ? html`<button class="btn primary block" onClick=${() => setFlipped(true)}>Umdrehen</button>`
          : html`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
              <button class="btn fc-again" onClick=${() => answer(false)}>Nochmal</button>
              <button class="btn fc-ok" onClick=${() => answer(true)}>Wusste ich</button></div>`}
      </div>`}
  </div></div>`;
}
