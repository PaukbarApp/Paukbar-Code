import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet, Confirm } from './Sheet.js';
import { Mascot } from './Mascot.js';
import { IconX } from './icons.js';
import { plain } from './Rich.js';
import { subjectsForProfile, plannerSubjects, plannerSubject } from '../content/catalog.js';
import { officialId } from './SheetView.js';
import { downscaleImage, dataUrlToBlob } from '../logic/image.js';
import { BoersePanel } from './Boerse.js';
import * as A from '../state/actions.js';

const norm = s => plain(s).toLowerCase();

const SHARE_ERRORS = { banned: 'Dein Konto ist gesperrt. Du kannst keine Zettel teilen.', offline: 'Keine Verbindung. Versuch es gleich nochmal.', not_signed_in: 'Bitte melde dich erst an.' };

// Own note: saved on this account; on the website it can also be shared in the Materialbörse.
function UploadSheet({ share: shareFirst = false, onShared }) {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  const canShare = !!app.server;
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id);
  const [img, setImg] = useState(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState(canShare && shareFirst);
  const [own, setOwn] = useState(false);
  const [err, setErr] = useState('');
  const pick = async e => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setErr('');
    if (!f.type.startsWith('image/')) { setErr('Das ist kein Bild. Bitte wähle ein Foto oder einen Screenshot.'); return; }
    setBusy(true);
    try { setImg({ dataUrl: await downscaleImage(f, 1024, 0.72, 280 * 1024), name: f.name }); setFile(f); } catch { setErr('Das Bild konnte nicht gelesen werden.'); }
    setBusy(false);
  };
  const save = async () => {
    setBusy(true); setErr('');
    let msg = 'Zettel gespeichert';
    if (share) {
      try {
        const big = await downscaleImage(file, 1600, 0.85, 300 * 1024);
        const r = await app.server.uploadZettel({ title: title.trim(), subjectId, blob: dataUrlToBlob(big) });
        msg = r.status === 'pending' ? 'Geteilt – wartet auf Freigabe' : 'In der Börse geteilt';
      } catch (e) { setErr(SHARE_ERRORS[e?.code] || 'Teilen hat nicht geklappt.'); setBusy(false); return; }
    }
    const id = `u-${Date.now().toString(36)}`;
    await app.store.saveThumb(id, img.dataUrl);
    app.dispatch(A.addUpload, { id, title: title.trim(), subjectId, kind: 'image', fileName: img.name });
    app.closeSheet();
    app.toast(msg);
    if (share) onShared?.();
  };
  return html`<${Sheet} onClose=${app.closeSheet} label="Eigener Zettel">
    <h2>Eigenen Zettel hochladen</h2>
    <p class="sub">Foto oder Screenshot deines Lernzettels. ${share ? 'Alle sehen ihn in der Materialbörse.' : 'Nur du siehst ihn.'}</p>
    <div class="field"><label for="up-title">Titel</label><input id="up-title" value=${title} onInput=${e => setTitle(e.target.value)} placeholder="z. B. Mitschrift Polynomdivision" /></div>
    <div class="field"><label for="up-subject">Fach</label><select id="up-subject" value=${subjectId} onChange=${e => setSubjectId(e.target.value)}>${subjects.map(s => html`<option value=${s.id}>${s.name}</option>`)}</select></div>
    <label class="btn line block">${busy ? 'Wird verkleinert …' : img ? 'Anderes Foto wählen' : 'Foto wählen'}<input type="file" accept="image/*" hidden onChange=${pick} /></label>
    ${img && html`<img class="preview" src=${img.dataUrl} alt="Vorschau" />`}
    ${canShare && html`<label class="share-check"><input type="checkbox" checked=${share} onChange=${e => { setShare(e.target.checked); setOwn(false); }} /><span>In der Börse teilen (alle können ihn sehen)</span></label>`}
    ${share && html`<label class="share-check confirm-check"><input type="checkbox" checked=${own} onChange=${e => setOwn(e.target.checked)} /><span>Selbst erstellt – keine Arbeitsblätter oder Klausuren von Lehrkräften, keine Namen oder Gesichter.</span></label>`}
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <div class="sheet-actions"><button class="btn primary block" disabled=${busy || !title.trim() || !img || (share && !own)} onClick=${save}>${busy && share ? 'Wird geteilt …' : 'Speichern'}</button></div>
  <//>`;
}

function OwnCard({ u }) {
  const app = useApp();
  const [src, setSrc] = useState(null);
  useEffect(() => { app.store.loadThumb(u.id).then(setSrc); }, [u.id]);
  const subj = plannerSubject(app.state, u.subjectId);
  const open = () => src && app.openOverlay({ render: () => html`<div class="overlay" role="dialog" aria-label=${u.title}><div class="overlay-inner"><div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>${u.title}</h1></div><img class="own-full" src=${src} alt=${u.title} /></div></div>` });
  const del = () => app.openSheet(() => html`<${Confirm} title="Zettel löschen?" text=${u.title} yes="Ja, löschen" onYes=${() => { app.dispatch(A.deleteUpload, u.id); app.closeSheet(); }} onClose=${app.closeSheet} />`);
  return html`<div class="own-card" style=${`--c:${subj.color}`}>
    <button class="own-thumb" onClick=${open} aria-label=${`Öffnen: ${u.title}`}>${src ? html`<img src=${src} alt="" />` : html`<span class="entry-meta">Bild nicht gefunden</span>`}</button>
    <div class="own-info"><b>${u.title}</b><span class="entry-meta">${subj.name}</span></div>
    <button class="btn small ghost" onClick=${del}>Löschen</button>
  </div>`;
}

export function ZettelTab() {
  const app = useApp();
  const { state } = app;
  const [view, setView] = useState('all');
  const [rev, setRev] = useState(0);
  const [q, setQ] = useState('');
  const [subj, setSubj] = useState('');
  const subjects = subjectsForProfile(state.profile).filter(s => s.topics.length);
  const all = subjects.flatMap(s => s.topics.map(t => ({ s, t })));
  const list = (view === 'saved' ? all.filter(({ t }) => state.saved.includes(officialId(t.id))) : all)
    .filter(({ s, t }) => (!subj || s.id === subj) && (!q.trim() || norm(`${t.title} ${t.short} ${s.name}`).includes(q.trim().toLowerCase())));
  return html`<div class="page zettel">
    <div class="subject-head" style="margin-top:14px"><h2 style="font:700 24px/1.15 var(--display)">Zettel</h2></div>
    <div class="seg" role="group" aria-label="Ansicht">${[['all', 'Alle'], ['saved', 'Gespeichert'], ['own', 'Eigene'], ...(app.server ? [['boerse', 'Börse']] : [])].map(([k, l]) => html`<button aria-pressed=${view === k} onClick=${() => setView(k)}>${l}</button>`)}</div>
    ${view === 'boerse' && html`<${BoersePanel} rev=${rev} onShare=${() => app.openSheet(() => html`<${UploadSheet} share onShared=${() => setRev(r => r + 1)} />`)} />`}
    ${(view === 'all' || view === 'saved') && html`
      <div class="field"><label class="sr" for="z-q">Lernzettel suchen</label><input id="z-q" type="search" placeholder="Suchen, z. B. Polynomdivision" value=${q} onInput=${e => setQ(e.target.value)} /></div>
      <div class="subject-bar">${[{ id: '', short: 'Alle Fächer', color: 'var(--primary)' }, ...subjects].map(s => html`<button class="subject-chip" aria-pressed=${subj === s.id} style=${`--c:${s.color}`} onClick=${() => setSubj(s.id)}>${s.id && html`<span class="dot"></span>`}${s.short}</button>`)}</div>
      ${list.length === 0 && html`<div class="empty"><${Mascot} mood="encourage" /><h2>${view === 'saved' ? 'Noch nichts gespeichert' : 'Nichts gefunden'}</h2><p>${view === 'saved' ? 'Öffne einen Lernzettel und tippe auf „Speichern“.' : 'Versuch einen anderen Suchbegriff.'}</p></div>`}
      <div class="zgrid">${list.map(({ s, t }) => html`<button class="zcard" style=${`--c:${s.color}`} onClick=${() => app.openZettel(t.id)}>
        <span class="zcard-kicker">${s.short}</span><span class="zcard-title">${plain(t.title)}</span><span class="zcard-short">${plain(t.short)}</span>
      </button>`)}</div>`}
    ${view === 'own' && html`
      <button class="btn primary block" style="margin-bottom:14px" onClick=${() => app.openSheet(() => html`<${UploadSheet} />`)}>Eigenen Zettel hochladen</button>
      ${state.uploads.length === 0 && html`<div class="empty"><${Mascot} mood="happy" /><h2>Deine eigenen Zettel</h2><p>Fotografiere deine Mitschriften und Lernzettel, dann hast du alles an einem Ort. Nur du siehst sie.</p></div>`}
      ${[...state.uploads].reverse().map(u => html`<${OwnCard} u=${u} key=${u.id} />`)}`}
  </div>`;
}
