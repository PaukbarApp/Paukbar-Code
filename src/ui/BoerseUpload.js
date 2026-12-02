import { useState, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet } from './Sheet.js';
import { plannerSubjects } from '../content/catalog.js';
import { COHORTS, cohortOf, cohortLabel } from '../logic/cohort.js';
import { CATEGORIES, CATEGORY_LABEL, MAX_COHORTS, LIMITS, UPLOAD_ERROR_TEXT, cleanCohorts, uploadError, formatBytes } from '../logic/boerse.js';
import { downscaleImage, dataUrlToBlob } from '../logic/image.js';
import { pdfInfo } from '../logic/pdf.js';

const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
const text = code => UPLOAD_ERROR_TEXT[code] || 'Das hat nicht geklappt. Versuch es nochmal.';

// Lernzettel or Mitschrift.
export function CategoryPick({ value, onChange }) {
  return html`<div class="seg small cat-pick" role="group" aria-label="Kategorie">${CATEGORIES.map(c => html`<button type="button" aria-pressed=${value === c} onClick=${() => onChange(c)}>${CATEGORY_LABEL[c]}</button>`)}</div>`;
}

// 0–3 classes (Bildungsgang + Jahrgang). Only for sorting and finding – everybody signed in can see the entry.
export function CohortPick({ value, onChange }) {
  const app = useApp();
  const own = cohortOf(app.state.profile);
  const degree = (own || 'fachabi').split('-')[0];
  const [all, setAll] = useState(() => value.some(c => !c.startsWith(`${degree}-`)));
  const shown = all ? COHORTS : COHORTS.filter(c => c.startsWith(`${degree}-`));
  const toggle = c => onChange(value.includes(c) ? value.filter(x => x !== c) : cleanCohorts([...value, c]));
  return html`<fieldset class="cohort-pick">
    <legend>Klassen (optional, bis zu ${MAX_COHORTS})</legend>
    <div class="chips-wrap">${shown.map(c => {
      const on = value.includes(c);
      return html`<button type="button" class="subject-chip" style="--c:var(--primary)" aria-pressed=${on} disabled=${!on && value.length >= MAX_COHORTS} onClick=${() => toggle(c)}>${cohortLabel(c)}${c === own ? ' (deine)' : ''}</button>`;
    })}</div>
    ${!all && html`<button type="button" class="linkish" onClick=${() => setAll(true)}>Alle Klassen zeigen</button>`}
    <p class="entry-meta pick-hint">Sehen können es alle angemeldeten Paukbar-Nutzer. Die Klassen helfen nur beim Sortieren und Finden.</p>
  </fieldset>`;
}

function MetaFields({ m, set }) {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  return html`
    <${CategoryPick} value=${m.category} onChange=${category => set({ category })} />
    <div class="field"><label for="bu-title">Titel</label><input id="bu-title" maxlength=${LIMITS.title} value=${m.title} onInput=${e => set({ title: e.target.value })} placeholder="z. B. Mitschrift Polynomdivision" /></div>
    <div class="field"><label for="bu-subject">Fach</label><select id="bu-subject" value=${m.subjectId} onChange=${e => set({ subjectId: e.target.value })}>${subjects.map(s => html`<option value=${s.id}>${s.name}</option>`)}</select></div>
    <div class="field"><label for="bu-desc">Beschreibung (optional)</label><textarea id="bu-desc" rows="2" maxlength=${LIMITS.description} value=${m.description} onInput=${e => set({ description: e.target.value })} placeholder="Worum geht es?"></textarea></div>
    <${CohortPick} value=${m.cohorts} onChange=${cohorts => set({ cohorts })} />`;
}

// Share something in the Börse: a PDF (checked here first: pages, preview) or up to 6 photos (shrunk here).
export function BoerseUpload({ cohort = null, onDone }) {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  const [m, setM] = useState(() => ({ category: 'lernzettel', title: '', subjectId: subjects[0]?.id, description: '', cohorts: cleanCohorts([cohort || cohortOf(app.state.profile)]) }));
  const set = part => setM(x => ({ ...x, ...part }));
  const [file, setFile] = useState(null); // { kind: 'pdf', blob, name, pages, thumb, url } | { kind: 'images', blobs, thumb, urls }
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState(0);
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState('');
  const urls = useRef([]);
  useEffect(() => () => urls.current.forEach(u => URL.revokeObjectURL(u)), []);
  const keep = u => { urls.current.push(u); return u; };

  const pick = async e => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setErr('');
    if (files.some(isPdf)) {
      if (files.length > 1) { setErr('Wähl eine PDF oder Fotos – nicht beides auf einmal.'); return; }
      const f = files[0];
      if (f.size > LIMITS.pdfBytes) { setErr(text('too_big')); return; }
      setBusy('read');
      try {
        const info = await pdfInfo(f);
        if (info.pages > LIMITS.pdfPages) setErr(text('too_many_pages'));
        else {
          setFile({ kind: 'pdf', blob: f, name: f.name, pages: info.pages, thumb: info.thumb, url: keep(URL.createObjectURL(info.thumb)) });
          if (!m.title.trim()) set({ title: f.name.replace(/\.pdf$/i, '').slice(0, LIMITS.title) });
        }
      } catch (x) { setErr(text(x?.code === 'offline' ? 'offline' : x?.code || 'bad_pdf')); }
      setBusy('');
      return;
    }
    if (files.some(f => !f.type.startsWith('image/'))) { setErr('Das ist weder eine PDF noch ein Foto.'); return; }
    if (files.length > LIMITS.images) { setErr(text('too_many_images')); return; }
    setBusy('read');
    try {
      const blobs = [];
      for (const f of files) blobs.push(dataUrlToBlob(await downscaleImage(f, 1600, 0.85, 300 * 1024)));
      const thumb = dataUrlToBlob(await downscaleImage(files[0], 480, 0.7, 120 * 1024));
      setFile({ kind: 'images', blobs, thumb, urls: blobs.map(b => keep(URL.createObjectURL(b))) });
    } catch { setErr('Ein Foto konnte nicht gelesen werden.'); }
    setBusy('');
  };

  const send = async () => {
    const problem = uploadError({ ...m, images: file?.kind === 'images' ? file.blobs.length : 0, pdfBytes: file?.kind === 'pdf' ? file.blob.size : 0, pdfPages: file?.pages || 0 });
    if (problem) { setErr(text(problem)); return; }
    setBusy('send'); setProgress(0); setErr('');
    try {
      const r = await app.server.uploadEntry({
        title: m.title.trim(), description: m.description.trim(), subjectId: m.subjectId, category: m.category, cohorts: m.cohorts,
        ...(file.kind === 'pdf' ? { pdf: file.blob, fileName: file.name, pageCount: file.pages } : { images: file.blobs }),
        thumb: file.thumb, onProgress: setProgress,
      });
      app.closeSheet();
      app.toast(r.status === 'pending' ? 'Geteilt – wartet auf Freigabe' : 'In der Börse geteilt');
      onDone?.(r.status);
    } catch (x) {
      setErr(UPLOAD_ERROR_TEXT[x?.code] || 'Teilen hat nicht geklappt. Versuch es nochmal.');
      setBusy('');
    }
  };

  return html`<${Sheet} onClose=${app.closeSheet} label="In der Börse teilen">
    <h2>Material teilen</h2>
    <p class="sub">Eine PDF (bis 10 MB, 40 Seiten) oder bis zu ${LIMITS.images} Fotos. Nach der Freigabe sehen es alle angemeldeten Paukbar-Nutzer.</p>
    <${MetaFields} m=${m} set=${set} />
    <label class=${`btn line block ${busy === 'read' ? 'busy' : ''}`}>${busy === 'read' ? 'Wird gelesen …' : file ? 'Andere Datei wählen' : 'PDF oder Fotos wählen'}<input type="file" accept="application/pdf,.pdf,image/*" multiple hidden onChange=${pick} /></label>
    ${file?.kind === 'pdf' && html`<p class="entry-meta upload-file">${file.name} · ${file.pages} ${file.pages === 1 ? 'Seite' : 'Seiten'} · ${formatBytes(file.blob.size)}</p>
      <div class="preview-row"><img class="preview" src=${file.url} alt="Vorschau Seite 1" /></div>`}
    ${file?.kind === 'images' && html`<p class="entry-meta upload-file">${file.blobs.length} ${file.blobs.length === 1 ? 'Seite' : 'Seiten'}</p>
      <div class="preview-row">${file.urls.map((u, i) => html`<img class="preview" src=${u} alt=${`Vorschau Seite ${i + 1}`} />`)}</div>`}
    <label class="share-check confirm-check"><input type="checkbox" checked=${ok} onChange=${e => setOk(e.target.checked)} /><span>Selbst erstellt – keine Arbeitsblätter oder Klausuren von Lehrkräften, keine Namen oder Gesichter.</span></label>
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    ${busy === 'send' && html`<div class="upload-progress"><progress max="1" value=${progress}></progress><span class="entry-meta">Wird hochgeladen … ${Math.round(progress * 100)} %</span></div>`}
    <div class="sheet-actions"><button class="btn primary block" disabled=${!!busy || !file || !ok || !m.title.trim()} onClick=${send}>${busy === 'send' ? 'Wird geteilt …' : 'Teilen'}</button></div>
  <//>`;
}

// Change title, description, subject, category and classes of an own entry (the file stays).
export function EntryEditSheet({ entry, onDone }) {
  const app = useApp();
  const [m, setM] = useState({ category: entry.category, title: entry.title, subjectId: entry.subjectId, description: entry.description || '', cohorts: [...entry.cohorts] });
  const set = part => setM(x => ({ ...x, ...part }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    const problem = uploadError({ ...m, images: 1 });
    if (problem) { setErr(text(problem)); return; }
    setBusy(true);
    try { await app.server.updateEntry(entry.id, { ...m, title: m.title.trim(), description: m.description.trim() }); app.closeSheet(); app.toast('Gespeichert'); onDone?.(); }
    catch (x) { setErr(text(x?.code)); setBusy(false); }
  };
  return html`<${Sheet} onClose=${app.closeSheet} label="Eintrag bearbeiten">
    <h2>Eintrag bearbeiten</h2>
    <${MetaFields} m=${m} set=${set} />
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <div class="sheet-actions"><button class="btn primary block" disabled=${busy || !m.title.trim()} onClick=${save}>Speichern</button></div>
  <//>`;
}
