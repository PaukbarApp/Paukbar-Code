import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet, Confirm } from './Sheet.js';
import { Mascot } from './Mascot.js';
import { IconX } from './icons.js';
import { plain } from './Rich.js';
import { subjectsForProfile, plannerSubjects, plannerSubject } from '../content/catalog.js';
import { officialId } from './SheetView.js';
import { downscaleImage } from '../logic/image.js';
import * as A from '../state/actions.js';

const norm = s => plain(s).toLowerCase();

function UploadSheet() {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id);
  const [img, setImg] = useState(null);
  const [busy, setBusy] = useState(false);
  const pick = async e => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setBusy(true);
    try { setImg({ dataUrl: await downscaleImage(f, 1024, 0.72), name: f.name }); } catch { app.toast('Das Bild konnte nicht gelesen werden.'); }
    setBusy(false);
  };
  const save = async () => {
    const id = `u-${Date.now().toString(36)}`;
    await app.store.saveThumb(id, img.dataUrl);
    app.dispatch(A.addUpload, { id, title: title.trim(), subjectId, kind: 'image', fileName: img.name });
    app.closeSheet();
    app.toast('Zettel gespeichert');
  };
  return html`<${Sheet} onClose=${app.closeSheet} label="Eigener Zettel">
    <h2>Eigenen Zettel hochladen</h2>
    <p class="sub">Foto oder Screenshot deines Lernzettels. Nur du siehst ihn.</p>
    <div class="field"><label for="up-title">Titel</label><input id="up-title" value=${title} onInput=${e => setTitle(e.target.value)} placeholder="z. B. Mitschrift Polynomdivision" /></div>
    <div class="field"><label for="up-subject">Fach</label><select id="up-subject" value=${subjectId} onChange=${e => setSubjectId(e.target.value)}>${subjects.map(s => html`<option value=${s.id}>${s.name}</option>`)}</select></div>
    <label class="btn line block">${busy ? 'Wird verkleinert …' : img ? 'Anderes Foto wählen' : 'Foto wählen'}<input type="file" accept="image/*" hidden onChange=${pick} /></label>
    ${img && html`<img class="preview" src=${img.dataUrl} alt="Vorschau" />`}
    <div class="sheet-actions"><button class="btn primary block" disabled=${!title.trim() || !img} onClick=${save}>Speichern</button></div>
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
  const [q, setQ] = useState('');
  const [subj, setSubj] = useState('');
  const subjects = subjectsForProfile(state.profile).filter(s => s.topics.length);
  const all = subjects.flatMap(s => s.topics.map(t => ({ s, t })));
  const list = (view === 'saved' ? all.filter(({ t }) => state.saved.includes(officialId(t.id))) : all)
    .filter(({ s, t }) => (!subj || s.id === subj) && (!q.trim() || norm(`${t.title} ${t.short} ${s.name}`).includes(q.trim().toLowerCase())));
  return html`<div class="page zettel">
    <div class="subject-head" style="margin-top:14px"><h2 style="font:700 24px/1.15 var(--display)">Zettel</h2></div>
    <div class="seg" role="group" aria-label="Ansicht">${[['all', 'Alle'], ['saved', 'Gespeichert'], ['own', 'Eigene']].map(([k, l]) => html`<button aria-pressed=${view === k} onClick=${() => setView(k)}>${l}</button>`)}</div>
    ${view !== 'own' && html`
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
