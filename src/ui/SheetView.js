import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { IconBack, IconBookmark, IconPlay, IconLock, IconDownload } from './icons.js';
import { Rich, plain } from './Rich.js';
import { getTopic } from '../content/catalog.js';
import * as A from '../state/actions.js';
import { PREMIUM_ENABLED } from '../config.js';
import { renderSheetPng, saveBlob } from '../logic/sheetImage.js';

export const officialId = topicId => `off-${topicId}`;

const Star = ({ cls }) => html`<svg class=${`doodle ${cls}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.4 6.6 7 .4-5.5 4.4 1.9 6.8L12 16.8l-5.8 3.9 1.9-6.8L2.6 9.5l7-.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const Squiggle = ({ cls }) => html`<svg class=${`doodle ${cls}`} viewBox="0 0 60 16" aria-hidden="true"><path d="M2 8c6-8 10 8 16 0s10 8 16 0 10 8 16 0 6-4 8-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const Bulb = ({ cls }) => html`<svg class=${`doodle ${cls}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function Body({ sh }) {
  const [ticked, setTicked] = useState([]);
  return html`
    <section class="note">
      <h2 class="h-spaced">Das musst du können</h2>
      <ul class="arrows">${sh.mustKnow.map(m => html`<li><${Rich} inline text=${m} /></li>`)}</ul>
    </section>
    <section class="note boxed">
      <span class="tab">Beispiel mit Lösung</span>
      <h2 class="sr">Beispiel mit Lösung</h2>
      <div class="task"><${Rich} text=${sh.example.task} /></div>
      <ol class="steps">${sh.example.steps.map(s => html`<li><${Rich} inline text=${s} /></li>`)}</ol>
      <div class="result"><b>Ergebnis:</b> <${Rich} inline text=${sh.example.result} /></div>
    </section>
    <section class="note sticky">
      <span class="tape"></span>
      <h2 class="h-sticky">⚠ Prüfungsfallen</h2>
      <ul>${sh.traps.map(t => html`<li><${Rich} inline text=${t} /></li>`)}</ul>
    </section>
    <section class="note">
      <h2 class="h-marker">Check vor der Prüfung</h2>
      <ul class="checks">${sh.checklist.map((c, i) => html`<li><label><input type="checkbox" checked=${ticked.includes(i)} onChange=${() => setTicked(ticked.includes(i) ? ticked.filter(x => x !== i) : [...ticked, i])} /><span><${Rich} inline text=${c} /></span></label></li>`)}</ul>
    </section>`;
}

export function SheetView({ topicId }) {
  const app = useApp();
  const { subject, topic } = getTopic(topicId);
  const sh = topic.sheet;
  const unlocked = !PREMIUM_ENABLED || app.state.premium;
  const saved = app.state.saved.includes(officialId(topicId));
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (unlocked) app.dispatch(A.markPhase, topicId, 'zettel'); }, [topicId]);
  const download = async () => {
    setBusy(true);
    try {
      const blob = await renderSheetPng(topic, subject);
      const name = `Paukbar-Lernzettel-${plain(topic.title).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}.png`;
      await saveBlob(blob, name, app.caps.downloads);
      app.toast('Lernzettel gespeichert');
    } catch { app.toast('Speichern hat nicht geklappt'); }
    setBusy(false);
  };
  return html`<div class="overlay notes-ov" role="dialog" aria-label=${`Lernzettel: ${plain(topic.title)}`} style=${`--c:${subject.color}`}><div class="overlay-inner">
    <div class="ov-head">
      <button class="icon-btn" aria-label="Zurück" onClick=${app.closeOverlay}><${IconBack} /></button>
      <h1>Lernzettel</h1>
      ${unlocked && html`<button class="btn small line" onClick=${() => app.dispatch(A.toggleSaved, officialId(topicId))}><${IconBookmark} fill=${saved ? 'currentColor' : 'none'} />${saved ? 'Gespeichert' : 'Speichern'}</button>`}
    </div>
    ${unlocked && html`<button class="btn line block sheet-swipe" onClick=${() => app.openSheetBundle(topicId)}>Als Bilder wischen (kurz, 4 Seiten)</button>`}
    <article class="paper">
      <header class="paper-head">
        <span class="tape tape-l"></span><span class="tape tape-r"></span>
        <div class="kicker">${subject.name}</div>
        <h1 class="hand-title"><span>${plain(topic.title)}</span></h1>
        <${Star} cls="d1" /><${Squiggle} cls="d2" />
      </header>
      <section class="note">
        <h2 class="h-banner">Auf einen Blick</h2>
        <${Rich} text=${sh.overview.text} />
        <p class="merk"><${Bulb} cls="inline" /> <${Rich} inline text=${sh.overview.merksatz} /></p>
      </section>
      ${unlocked ? html`<${Body} sh=${sh} />` : html`<div class="locked-area">
        <div class="blurred" aria-hidden="true"><${Body} sh=${sh} /></div>
        <div class="unlock-card">
          <h3><${IconLock} width="20" height="20" style="vertical-align:-3px" /> Der ganze Lernzettel</h3>
          <button class="btn primary block" onClick=${() => app.openPaywall('sheet')}>Mit Premium freischalten</button>
        </div>
      </div>`}
      <p class="paper-foot">Paukbar · Prototyp – Inhalte ohne Gewähr</p>
    </article>
    <div class="sheet-actions">
      <button class="btn primary block" onClick=${() => app.startQuiz(topicId)}><${IconPlay} />Jetzt das Quiz machen</button>
      <button class="btn line block" onClick=${() => app.openCards(topicId)}>Mit Karteikarten wiederholen</button>
      ${unlocked && html`<button class="btn line block" disabled=${busy} onClick=${download}><${IconDownload} />${busy ? 'Wird erstellt …' : 'Als Bild speichern'}</button>`}
    </div>
  </div></div>`;
}
