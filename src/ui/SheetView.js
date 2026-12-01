import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { IconBack, IconBookmark, IconPlay, IconLock, IconDownload } from './icons.js';
import { Rich, plain } from './Rich.js';
import { getTopic } from '../content/catalog.js';
import * as A from '../state/actions.js';
import { PREMIUM_ENABLED } from '../config.js';
import { renderSheetPng, saveBlob } from '../logic/sheetImage.js';

export const officialId = topicId => `off-${topicId}`;

const Sec = ({ n, title, children }) => html`<section class="zettel-sec"><h2><span class="n">${n}</span>${title}</h2>${children}</section>`;

function Rest({ sh }) {
  const [ticked, setTicked] = useState([]);
  return html`
    <${Sec} n="2" title="Das musst du können"><ul>${sh.mustKnow.map(m => html`<li><${Rich} inline text=${m} /></li>`)}</ul><//>
    <${Sec} n="3" title="Beispiel mit Lösung">
      <div class="example-task"><${Rich} text=${sh.example.task} /></div>
      <ol>${sh.example.steps.map(s => html`<li><${Rich} inline text=${s} /></li>`)}</ol>
      <div class="example-result"><${Rich} text=${sh.example.result} /></div>
    <//>
    <${Sec} n="4" title="Prüfungsfallen"><ul class="traps">${sh.traps.map(t => html`<li><${Rich} inline text=${t} /></li>`)}</ul><//>
    <${Sec} n="5" title="Check vor der Prüfung"><ul class="checklist">${sh.checklist.map((c, i) => html`<li><label><input type="checkbox" checked=${ticked.includes(i)} onChange=${() => setTicked(ticked.includes(i) ? ticked.filter(x => x !== i) : [...ticked, i])} /><${Rich} inline text=${c} /></label></li>`)}</ul><//>`;
}

export function SheetView({ topicId }) {
  const app = useApp();
  const { subject, topic } = getTopic(topicId);
  const sh = topic.sheet;
  const premium = !PREMIUM_ENABLED || app.state.premium;
  const saved = app.state.saved.includes(officialId(topicId));
  const [busy, setBusy] = useState(false);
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
  return html`<div class="overlay" role="dialog" aria-label=${`Lernzettel: ${plain(topic.title)}`}><div class="overlay-inner">
    <div class="ov-head">
      <button class="icon-btn" aria-label="Zurück" onClick=${app.closeOverlay}><${IconBack} /></button>
      <h1>Lernzettel</h1>
      ${premium && html`<button class="btn small line" onClick=${() => app.dispatch(A.toggleSaved, officialId(topicId))}><${IconBookmark} fill=${saved ? 'currentColor' : 'none'} />${saved ? 'Gespeichert' : 'Speichern'}</button>`}
    </div>
    <div class="zettel-head"><span class="badge" style=${`--c:${subject.color}`}>${subject.abbr}</span><span class="pill">${subject.short}</span></div>
    <h1 style="font:700 26px/1.15 var(--display);letter-spacing:-.02em;margin:4px 0 14px">${plain(topic.title)}</h1>
    <${Sec} n="1" title="Auf einen Blick">
      <${Rich} text=${sh.overview.text} />
      <div class="merksatz"><${Rich} inline text=${sh.overview.merksatz} /></div>
    <//>
    ${premium ? html`<${Rest} sh=${sh} />` : html`<div class="locked-area">
      <div class="blurred" aria-hidden="true"><${Rest} sh=${sh} /></div>
      <div class="unlock-card">
        <h3><${IconLock} width="20" height="20" style="vertical-align:-3px" /> Der ganze Lernzettel</h3>
        <p style="margin:0;color:var(--ink-2)">Kernwissen, ein durchgerechnetes Beispiel, typische Prüfungsfallen und eine Checkliste.</p>
        <button class="btn primary block" onClick=${() => app.openPaywall('sheet')}>Mit Premium freischalten</button>
      </div>
    </div>`}
    <div class="sheet-actions">
      ${premium && html`<button class="btn primary block" disabled=${busy} onClick=${download}><${IconDownload} />${busy ? 'Wird erstellt …' : 'Als Bild speichern'}</button>`}
      <button class="btn line block" onClick=${() => app.startQuiz(topicId)}><${IconPlay} />Quiz zu diesem Thema</button>
    </div>
    <p class="disclaimer">Prototyp – Inhalte ohne Gewähr</p>
  </div></div>`;
}
