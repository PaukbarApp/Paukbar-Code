import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { IconX } from './icons.js';
import { getTopic } from '../content/catalog.js';
import { renderSheetPages, saveBlob } from '../logic/sheetImage.js';
import { ZettelViewer } from './Boerse.js';

const plain = s => String(s ?? '').replace(/\*\*/g, '');

// A Paukbar-Lernzettel as 4 pictures to swipe through – drawn on the phone, nothing is uploaded.
export function SheetBundleView({ topicId }) {
  const app = useApp();
  const t = getTopic(topicId);
  const title = plain(t?.topic.title);
  const [pages, setPages] = useState(null);
  const [blobs, setBlobs] = useState([]);
  useEffect(() => {
    let alive = true, urls = [];
    renderSheetPages(t.topic, t.subject).then(bs => { if (!alive) return; urls = bs.map(b => URL.createObjectURL(b)); setBlobs(bs); setPages(urls); }).catch(() => alive && setPages([]));
    return () => { alive = false; urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [topicId]);
  const share = async () => {
    const name = title.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '') || 'lernzettel';
    const files = typeof File === 'function' ? blobs.map((b, i) => new File([b], `${name}-${i + 1}.jpg`, { type: 'image/jpeg' })) : [];
    const save = async () => { for (let i = 0; i < blobs.length; i++) await saveBlob(blobs[i], `${name}-${i + 1}.jpg`, app.caps?.downloads); app.toast('Bilder gespeichert'); };
    try {
      // Claude version: its download capability first (sharing is often blocked in a frame).
      if (!app.caps?.downloads && files.length && navigator.canShare?.({ files })) await navigator.share({ files, title: `Lernzettel: ${title}` });
      else await save();
    } catch (e) {
      if (e?.name === 'AbortError') return; // share sheet closed
      try { await save(); } catch { app.toast('Teilen hat nicht geklappt.'); }
    }
  };
  if (!pages || !pages.length) return html`<div class="overlay" role="dialog" aria-label=${title}><div class="overlay-inner">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>${title}</h1></div>
    <p class="entry-meta">${pages ? 'Die Bilder konnten nicht erstellt werden.' : 'Bilder werden erstellt …'}</p></div></div>`;
  return html`<${ZettelViewer} z=${{ title, pages, imageUrl: pages[0] }} onShare=${share} />`;
}
