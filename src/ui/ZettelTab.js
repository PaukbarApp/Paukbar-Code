import { COHORTS, cohortOf, cohortLabel } from '../logic/cohort.js';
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
const MAX_PAGES = 6;

// Own note: saved on this account; on the website it can also be shared in the Materialbörse.
// Several photos at once: each page becomes its own note "Titel (Seite i/n)".
function UploadSheet({ share: shareFirst = false, onShared, cohort: cohortFirst = null }) {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  const canShare = !!app.server;
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id);
  const [pages, setPages] = useState([]); // [{ dataUrl, name, file }]
  const [busy, setBusy] = useState(false);
  // Website, opened from the Börse: always shared (there is no private "Eigene" area on the website).
  const always = canShare && shareFirst;
  const [share, setShare] = useState(always);
  const [cohort, setCohort] = useState(cohortFirst || cohortOf(app.state.profile) || '');
  const [own, setOwn] = useState(false);
  const [err, setErr] = useState('');
  const pick = async e => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    setErr('');
    if (files.some(f => !f.type.startsWith('image/'))) { setErr('Das ist kein Bild. Bitte wähle Fotos oder Screenshots.'); return; }
    if (files.length > MAX_PAGES) { setErr(`Höchstens ${MAX_PAGES} Fotos auf einmal.`); return; }
    setBusy(true);
    try { setPages(await Promise.all(files.map(async f => ({ dataUrl: await downscaleImage(f, 1024, 0.72, 280 * 1024), name: f.name, file: f })))); }
    catch { setErr('Ein Bild konnte nicht gelesen werden.'); }
    setBusy(false);
  };
  const titleOf = i => (pages.length > 1 ? `${title.trim()} (Seite ${i + 1}/${pages.length})` : title.trim());
  const save = async () => {
    setBusy(true); setErr('');
    let msg = pages.length > 1 ? `${pages.length} Seiten gespeichert` : 'Zettel gespeichert';
    if (share) {
      // All pages go into ONE note in the Börse (swipe through them there).
      let pending = false;
      try {
        const blobs = [];
        for (const p of pages) blobs.push(dataUrlToBlob(await downscaleImage(p.file, 1600, 0.85, 300 * 1024)));
        const r = await app.server.uploadZettel({ title: title.trim(), subjectId, blobs, cohort: cohort || null });
        pending = r.status === 'pending';
      } catch (e) {
        setErr(SHARE_ERRORS[e?.code] || 'Teilen hat nicht geklappt.');
        setBusy(false);
        return;
      }
      msg = pending ? (pages.length > 1 ? `${pages.length} Seiten geteilt – warten auf Freigabe` : 'Geteilt – wartet auf Freigabe') : 'In der Börse geteilt';
    }
    for (let i = 0; i < (always ? 0 : pages.length); i++) {
      const id = `u-${Date.now().toString(36)}-${i}`;
      await app.store.saveThumb(id, pages[i].dataUrl);
      app.dispatch(A.addUpload, { id, title: titleOf(i), subjectId, kind: 'image', fileName: pages[i].name });
    }
    app.closeSheet();
    app.toast(msg);
    if (share) onShared?.();
  };
  return html`<${Sheet} onClose=${app.closeSheet} label="Eigener Zettel">
    <h2>Eigenen Zettel hochladen</h2>
    <p class="sub">Fotos oder Screenshots deines Lernzettels, bis zu ${MAX_PAGES} Seiten auf einmal. ${share ? 'Alle sehen sie in der Materialbörse (nach Freigabe).' : 'Nur du siehst sie.'}</p>
    <div class="field"><label for="up-title">Titel</label><input id="up-title" maxlength="60" value=${title} onInput=${e => setTitle(e.target.value)} placeholder="z. B. Mitschrift Polynomdivision" /></div>
    <div class="field"><label for="up-subject">Fach</label><select id="up-subject" value=${subjectId} onChange=${e => setSubjectId(e.target.value)}>${subjects.map(s => html`<option value=${s.id}>${s.name}</option>`)}</select></div>
    <label class="btn line block">${busy && !pages.length ? 'Wird verkleinert …' : pages.length ? 'Andere Fotos wählen' : 'Fotos wählen'}<input type="file" accept="image/*" multiple hidden onChange=${pick} /></label>
    ${pages.length > 1 && html`<p class="entry-meta" style="margin:8px 0 0">${pages.length} Seiten – werden „${title.trim() || 'Titel'} (Seite 1/${pages.length})“ usw.</p>`}
    ${pages.length > 0 && html`<div class="preview-row">${pages.map((p, i) => html`<img class="preview" src=${p.dataUrl} alt=${`Vorschau Seite ${i + 1}`} />`)}</div>`}
    ${canShare && !always && html`<label class="share-check"><input type="checkbox" checked=${share} onChange=${e => { setShare(e.target.checked); setOwn(false); }} /><span>In der Börse teilen (alle können sie sehen)</span></label>`}
    ${share && html`<div class="field"><label for="up-cohort">Für welche Klasse?</label><select id="up-cohort" value=${cohort} onChange=${e => setCohort(e.target.value)}><option value="">Alle Klassen</option>${COHORTS.map(c => html`<option value=${c}>${cohortLabel(c)}</option>`)}</select></div>`}
    ${share && html`<label class="share-check confirm-check"><input type="checkbox" checked=${own} onChange=${e => setOwn(e.target.checked)} /><span>Selbst erstellt – keine Arbeitsblätter oder Klausuren von Lehrkräften, keine Namen oder Gesichter.</span></label>`}
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <div class="sheet-actions"><button class="btn primary block" disabled=${busy || !title.trim() || !pages.length || (share && !own)} onClick=${save}>${busy && share ? 'Wird geteilt …' : 'Speichern'}</button></div>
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
    <div class="seg" role="group" aria-label="Ansicht">${[['all', 'Alle'], ['saved', 'Gespeichert'], ...(app.server ? [['boerse', 'Börse']] : [['own', 'Eigene']])].map(([k, l]) => html`<button aria-pressed=${view === k} onClick=${() => setView(k)}>${l}</button>`)}</div>
    ${view === 'boerse' && html`<${BoersePanel} rev=${rev} onShare=${(_, c) => app.openSheet(() => html`<${UploadSheet} share cohort=${c} onShared=${() => setRev(r => r + 1)} />`)} />`}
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
