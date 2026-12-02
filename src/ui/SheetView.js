import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { IconBack, IconBookmark, IconPlay } from './icons.js';
import { plain } from './Rich.js';
import { getTopic } from '../content/catalog.js';
import * as A from '../state/actions.js';
import { PREMIUM_ENABLED } from '../config.js';
import { renderSheetPages, saveBlob, SHEET_PAGES } from '../logic/sheetImage.js';
import { PageSwiper } from './Boerse.js';

export const officialId = topicId => `off-${topicId}`;

// The Lernzettel: always a bundle of 4 short pictures to swipe through (drawn on the phone, nothing is uploaded).
export function SheetView({ topicId }) {
  const app = useApp();
  const { subject, topic } = getTopic(topicId);
  const title = plain(topic.title);
  const unlocked = !PREMIUM_ENABLED || app.state.premium;
  const saved = app.state.saved.includes(officialId(topicId));
  const [pages, setPages] = useState(null);
  const [blobs, setBlobs] = useState([]);
  useEffect(() => { if (unlocked) app.dispatch(A.markPhase, topicId, 'zettel'); }, [topicId]);
  useEffect(() => {
    if (!unlocked) return undefined;
    let alive = true, urls = [];
    renderSheetPages(topic, subject)
      .then(bs => { if (!alive) return; const ok = bs.filter(Boolean); urls = ok.map(b => URL.createObjectURL(b)); setBlobs(ok); setPages(urls); })
      .catch(() => alive && setPages([]));
    return () => { alive = false; urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [topicId]);
  const share = async () => {
    const name = `Paukbar-${title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}`;
    const files = typeof File === 'function' ? blobs.map((b, i) => new File([b], `${name}-${i + 1}.jpg`, { type: 'image/jpeg' })) : [];
    const save = async () => { for (let i = 0; i < blobs.length; i++) await saveBlob(blobs[i], `${name}-${i + 1}.jpg`, app.caps?.downloads); app.toast('Bilder gespeichert'); };
    try {
      // Claude version: its download capability first (sharing is often blocked in a frame).
      if (!app.caps?.downloads && files.length && navigator.canShare?.({ files })) await navigator.share({ files, title: `Lernzettel: ${title}` });
      else await save();
    } catch (e) {
      if (e?.name === 'AbortError') return; // share sheet closed
      try { await save(); } catch { app.toast('Speichern hat nicht geklappt.'); }
    }
  };
  return html`<div class="overlay notes-ov" role="dialog" aria-label=${`Lernzettel: ${title}`} style=${`--c:${subject.color}`}><div class="overlay-inner zv">
    <div class="ov-head">
      <button class="icon-btn" aria-label="Zurück" onClick=${app.closeOverlay}><${IconBack} /></button>
      <h1>Lernzettel</h1>
      ${unlocked && html`<button class="btn small line" onClick=${() => app.dispatch(A.toggleSaved, officialId(topicId))}><${IconBookmark} fill=${saved ? 'currentColor' : 'none'} />${saved ? 'Gespeichert' : 'Speichern'}</button>`}
    </div>
    <p class="sheet-kicker">${subject.name} · <b>${title}</b></p>
    ${!unlocked ? html`<button class="btn primary block" onClick=${() => app.openPaywall('sheet')}>Mit Premium freischalten</button>`
      : !pages ? html`<p class="entry-meta">Lernzettel wird erstellt …</p>`
      : !pages.length ? html`<p class="login-err">Der Lernzettel konnte nicht erstellt werden.</p>`
      : html`<${PageSwiper} pages=${pages} title=${title} labels=${SHEET_PAGES.map(p => p.label)} />`}
    <div class="sheet-actions">
      <button class="btn primary block" onClick=${() => app.startQuiz(topicId)}><${IconPlay} />Jetzt das Quiz machen</button>
      <button class="btn line block" onClick=${() => app.openCards(topicId)}>Mit Karteikarten wiederholen</button>
      ${pages?.length > 0 && html`<button class="btn ghost block" onClick=${share}>Bilder teilen</button>`}
    </div>
  </div></div>`;
}
