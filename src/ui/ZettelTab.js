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
import { BoersePanel, SavedBoerse } from './Boerse.js';
import * as A from '../state/actions.js';

const norm = s => plain(s).toLowerCase();

// Own note (Claude version, "Eigene"): saved on this device/account only, never shared.
// Several photos at once: each page becomes its own note "Titel (Seite i/n)".
const MAX_PAGES = 6;
function UploadSheet() {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id);
  const [pages, setPages] = useState([]); // [{ dataUrl, name }]
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async e => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    setErr('');
    if (files.some(f => !f.type.startsWith('image/'))) { setErr('Das ist kein Bild. Bitte wähle Fotos oder Screenshots.'); return; }
    if (files.length > MAX_PAGES) { setErr(`Höchstens ${MAX_PAGES} Fotos auf einmal.`); return; }
    setBusy(true);
    try { setPages(await Promise.all(files.map(async f => ({ dataUrl: await downscaleImage(f, 1024, 0.72, 280 * 1024), name: f.name })))); }
    catch { setErr('Ein Bild konnte nicht gelesen werden.'); }
    setBusy(false);
  };
  const titleOf = i => (pages.length > 1 ? `${title.trim()} (Seite ${i + 1}/${pages.length})` : title.trim());
  const save = async () => {
    setBusy(true);
    for (let i = 0; i < pages.length; i++) {
      const id = `u-${Date.now().toString(36)}-${i}`;
      await app.store.saveThumb(id, pages[i].dataUrl);
      app.dispatch(A.addUpload, { id, title: titleOf(i), subjectId, kind: 'image', fileName: pages[i].name });
    }
    app.closeSheet();
    app.toast(pages.length > 1 ? `${pages.length} Seiten gespeichert` : 'Zettel gespeichert');
  };
  return html`<${Sheet} onClose=${app.closeSheet} label="Eigener Zettel">
    <h2>Eigenen Zettel hochladen</h2>
    <p class="sub">Fotos oder Screenshots deines Lernzettels, bis zu ${MAX_PAGES} Seiten auf einmal. Nur du siehst sie.</p>
    <div class="field"><label for="up-title">Titel</label><input id="up-title" maxlength="60" value=${title} onInput=${e => setTitle(e.target.value)} placeholder="z. B. Mitschrift Polynomdivision" /></div>
    <div class="field"><label for="up-subject">Fach</label><select id="up-subject" value=${subjectId} onChange=${e => setSubjectId(e.target.value)}>${subjects.map(s => html`<option value=${s.id}>${s.name}</option>`)}</select></div>
    <label class="btn line block">${busy && !pages.length ? 'Wird verkleinert …' : pages.length ? 'Andere Fotos wählen' : 'Fotos wählen'}<input type="file" accept="image/*" multiple hidden onChange=${pick} /></label>
    ${pages.length > 1 && html`<p class="entry-meta" style="margin:8px 0 0">${pages.length} Seiten – werden „${title.trim() || 'Titel'} (Seite 1/${pages.length})“ usw.</p>`}
    ${pages.length > 0 && html`<div class="preview-row">${pages.map((p, i) => html`<img class="preview" src=${p.dataUrl} alt=${`Vorschau Seite ${i + 1}`} />`)}</div>`}
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <div class="sheet-actions"><button class="btn primary block" disabled=${busy || !title.trim() || !pages.length} onClick=${save}>Speichern</button></div>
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
    <div class="seg" role="group" aria-label="Ansicht">${[['all', 'Alle'], ['saved', 'Gespeichert'], ...(app.server ? [['boerse', 'Börse']] : [['own', 'Eigene']])].map(([k, l]) => html`<button aria-pressed=${view === k} onClick=${() => setView(k)}>${l}</button>`)}</div>
    ${view === 'boerse' && html`<${BoersePanel} />`}
    ${view === 'saved' && app.server && html`<${SavedBoerse} />`}
    ${(view === 'all' || view === 'saved') && html`
      ${view === 'saved' && app.server && html`<h3 class="duel-sub">Paukbar-Lernzettel</h3>`}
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
