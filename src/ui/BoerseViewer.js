import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet } from './Sheet.js';
import { IconBack, IconStar, IconBookmark, IconDownload } from './icons.js';
import { PageSwiper } from './Boerse.js';
import { plannerSubject } from '../content/catalog.js';
import { cohortLabel } from '../logic/cohort.js';
import { CATEGORY_LABEL, REPORT_REASONS, LIMITS } from '../logic/boerse.js';
import { formatDE } from '../logic/dates.js';
import { renderPdfPages } from '../logic/pdf.js';
import { saveBlob } from '../logic/sheetImage.js';

const fileName = s => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'Paukbar';

// Report an entry: a reason is required (it helps the admin decide).
export function ReportSheet({ entry, onDone }) {
  const app = useApp();
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  const last = REPORT_REASONS.at(-1);
  const text = reason === last ? other.trim() || last : reason;
  const send = async () => {
    setBusy(true);
    try { await app.server.reportEntry(entry.id, text); app.closeSheet(); app.toast('Danke! Wir schauen es uns an.'); onDone?.(); }
    catch { setBusy(false); app.toast('Melden hat nicht geklappt. Bist du online?'); }
  };
  return html`<${Sheet} onClose=${app.closeSheet} label="Eintrag melden">
    <h2>Eintrag melden</h2>
    <p class="sub">Was stimmt nicht? Nach 3 Meldungen wird der Eintrag versteckt und geprüft.</p>
    <div class="report-list" role="radiogroup" aria-label="Grund">${REPORT_REASONS.map(r => html`<label><input type="radio" name="reason" checked=${reason === r} onChange=${() => setReason(r)} />${r}</label>`)}</div>
    ${reason === last && html`<div class="field"><label for="rep-other">Was genau?</label><input id="rep-other" maxlength=${LIMITS.report} value=${other} onInput=${e => setOther(e.target.value)} /></div>`}
    <div class="sheet-actions"><button class="btn primary block" disabled=${!reason || busy} onClick=${send}>Melden</button></div>
  <//>`;
}

// One Börse entry, full screen: pages to swipe (pictures or PDF pages drawn here), star, bookmark, download, report.
// moderation: opened by the admin (no star, bookmark or report – the entry may not be public).
export function EntryViewer({ entry, onChange, moderation = false }) {
  const app = useApp();
  const [e, setE] = useState(entry);
  const [pages, setPages] = useState(null);
  const [files, setFiles] = useState(null);
  const [err, setErr] = useState('');
  const [reported, setReported] = useState(false);
  const subject = plannerSubject(app.state, e.subjectId);

  useEffect(() => {
    let alive = true, stop = null;
    const made = [];
    const url = u => { made.push(u); return u; };
    app.server.entryFiles(entry).then(f => {
      if (!alive) return;
      setFiles(f);
      if (f.pdf) {
        const width = Math.min(1400, Math.round((window.innerWidth || 400) * (window.devicePixelRatio || 1)));
        stop = renderPdfPages(f.pdf, width, (i, u) => { url(u); if (alive) setPages(p => { const next = [...(p || [])]; next[i] = u; return next; }); },
          () => alive && setErr('Die PDF konnte nicht angezeigt werden.'));
      } else setPages(f.images ? f.images.map(b => url(URL.createObjectURL(b))) : f.pages);
    }).catch(x => alive && setErr(x?.code === 'offline' ? 'Keine Verbindung – zum Ansehen braucht es Internet.' : 'Der Eintrag ist nicht mehr verfügbar.'));
    return () => { alive = false; stop?.(); made.forEach(u => URL.revokeObjectURL(u)); };
  }, [entry.id]);

  const star = async () => {
    try { const r = await app.server.toggleHelpful(e.id); setE(x => ({ ...x, helpful: r.count, iVoted: r.on })); onChange?.(); }
    catch { app.toast('Hat nicht geklappt. Bist du online?'); }
  };
  const save = async () => {
    try { const r = await app.server.toggleSaved(e.id); setE(x => ({ ...x, iSaved: r.on })); app.toast(r.on ? 'Gespeichert' : 'Nicht mehr gespeichert'); onChange?.(); }
    catch { app.toast('Hat nicht geklappt. Bist du online?'); }
  };
  const download = async () => {
    const name = fileName(e.title);
    try {
      if (files.pdf) await saveBlob(files.pdf, e.fileName || `${name}.pdf`, app.caps?.downloads);
      else {
        const blobs = files.images || await Promise.all(files.pages.map(async u => (await fetch(u)).blob()));
        for (let i = 0; i < blobs.length; i++) await saveBlob(blobs[i], `${name}${blobs.length > 1 ? `-${i + 1}` : ''}.jpg`, app.caps?.downloads);
      }
      app.toast('Gespeichert in Downloads');
    } catch { app.toast('Herunterladen hat nicht geklappt.'); }
  };
  const report = () => app.openSheet(() => html`<${ReportSheet} entry=${e} onDone=${() => setReported(true)} />`);

  return html`<div class="overlay" role="dialog" aria-label=${e.title} style=${`--c:${subject.color}`}><div class="overlay-inner zv ev">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconBack} /></button><h1>${e.title}</h1></div>
    <p class="sheet-kicker">${subject.name} · ${CATEGORY_LABEL[e.category] || 'Lernzettel'}${e.createdAt ? ` · ${formatDE(e.createdAt.slice(0, 10))}` : ''}</p>
    ${e.cohorts.length > 0 && html`<div class="bchips ev-chips">${e.cohorts.map(c => html`<span class="bchip">${cohortLabel(c)}</span>`)}</div>`}
    ${e.description && html`<p class="ev-desc">${e.description}</p>`}
    ${err ? html`<p class="login-err" role="alert">${err}</p>`
      : !pages?.length ? html`<p class="entry-meta">${e.kind === 'pdf' ? 'PDF wird geöffnet …' : 'Lädt …'}</p>`
      : html`<${PageSwiper} pages=${pages.filter(Boolean)} title=${e.title} />`}
    <div class="ev-acts">
      ${!e.mine && !moderation && html`<button class="bstar" aria-label="Hilfreich" aria-pressed=${e.iVoted} onClick=${star}><${IconStar} />${e.helpful}</button>`}
      ${!moderation && html`<button class="bsave" aria-label="Speichern" aria-pressed=${e.iSaved} onClick=${save}><${IconBookmark} fill=${e.iSaved ? 'currentColor' : 'none'} />${e.iSaved ? 'Gespeichert' : 'Speichern'}</button>`}
      <button class="btn small line" disabled=${!files} onClick=${download}><${IconDownload} />Herunterladen</button>
      ${!e.mine && !moderation && (reported ? html`<button class="btn small ghost" disabled>Gemeldet</button>` : html`<button class="btn small ghost" onClick=${report}>Melden</button>`)}
    </div>
  </div></div>`;
}
