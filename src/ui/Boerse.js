import { useState, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Confirm } from './Sheet.js';
import { Mascot } from './Mascot.js';
import { IconX, IconStar, IconBookmark } from './icons.js';
import { subjectsForProfile, plannerSubject, getSubject } from '../content/catalog.js';
import { formatDE } from '../logic/dates.js';
import { SHEET_PAGES } from '../logic/sheetImage.js';
import { COHORTS, cohortOf, cohortLabel, cohortSubjects } from '../logic/cohort.js';
import { CATEGORY_LABEL, CATEGORY_PLURAL, STATUS_LABEL } from '../logic/boerse.js';
import { EntryViewer } from './BoerseViewer.js';
import { BoerseUpload, EntryEditSheet } from './BoerseUpload.js';

// Pages to swipe sideways (scroll snap) or step through with the arrows; optional page labels as heading.
export function PageSwiper({ pages, title, labels = null }) {
  const [i, setI] = useState(0);
  const track = useRef(null);
  const go = n => { const el = track.current; if (el) el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' }); setI(n); };
  const onScroll = e => { const el = e.currentTarget; setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); };
  return html`<div class="zv-swiper">
    ${(labels || pages.length > 1) && html`<div class="zv-top">${labels ? html`<h2 class="zv-label">${labels[i]}</h2>` : html`<span></span>`}${pages.length > 1 && html`<span class="q-count" aria-live="polite">${i + 1}/${pages.length}</span>`}</div>`}
    <div class="zv-track" ref=${track} onScroll=${onScroll}>${pages.map((src, n) => html`<div class="zv-page"><img src=${src} alt=${`${title} – ${labels ? labels[n] : `Seite ${n + 1}`} (${n + 1} von ${pages.length})`} /></div>`)}</div>
    ${pages.length > 1 && html`<div class="zv-nav">
      <button class="btn small line" aria-label="Vorherige Seite" disabled=${i === 0} onClick=${() => go(i - 1)}>‹</button>
      <div class="zv-dots" aria-hidden="true">${pages.map((_, n) => html`<i class=${n === i ? 'on' : ''}></i>`)}</div>
      <button class="btn small line" aria-label="Nächste Seite" disabled=${i === pages.length - 1} onClick=${() => go(i + 1)}>›</button>
    </div>`}
  </div>`;
}

// A shared note with all its pages.
export function ZettelViewer({ z }) {
  const app = useApp();
  const pages = z.pages?.length ? z.pages : [z.imageUrl];
  return html`<div class="overlay" role="dialog" aria-label=${z.title}><div class="overlay-inner zv">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>${z.title}</h1></div>
    <${PageSwiper} pages=${pages} title=${z.title} />
  </div></div>`;
}

// One entry as a card: preview, title, subject · category · date, classes; star and bookmark (not for gone entries).
export function EntryCard({ e, onOpen, onChange, actions = true, children = null }) {
  const app = useApp();
  const [st, setSt] = useState({ helpful: e.helpful, iVoted: e.iVoted, iSaved: e.iSaved });
  useEffect(() => setSt({ helpful: e.helpful, iVoted: e.iVoted, iSaved: e.iSaved }), [e]);
  const s = plannerSubject(app.state, e.subjectId);
  const gone = e.available === false;
  const star = async () => {
    try { const r = await app.server.toggleHelpful(e.id); setSt(x => ({ ...x, helpful: r.count, iVoted: r.on })); onChange?.(); }
    catch { app.toast('Hat nicht geklappt. Bist du online?'); }
  };
  const save = async () => {
    try { const r = await app.server.toggleSaved(e.id); setSt(x => ({ ...x, iSaved: r.on })); app.toast(r.on ? 'Gespeichert' : 'Nicht mehr gespeichert'); onChange?.(); }
    catch { app.toast('Hat nicht geklappt. Bist du online?'); }
  };
  const badge = e.kind === 'pdf' ? `PDF · ${e.pageCount} S.` : e.pageCount > 1 ? `${e.pageCount} Seiten` : '';
  return html`<div class=${`bcard ${gone ? 'gone' : ''}`} style=${`--c:${s.color}`}>
    <button class=${`bthumb ${e.thumbUrl ? '' : 'pdf'}`} disabled=${gone} onClick=${() => onOpen(e)} aria-label=${`Öffnen: ${e.title}`}>
      ${e.thumbUrl ? html`<img src=${e.thumbUrl} alt="" loading="lazy" />` : html`<span>${e.kind === 'pdf' ? 'PDF' : '…'}</span>`}${badge && html`<span class="bpages">${badge}</span>`}</button>
    <div class="binfo"><b>${e.title}</b><span class="entry-meta">${s.name} · ${CATEGORY_LABEL[e.category] || 'Lernzettel'}${e.createdAt ? ` · ${formatDE(e.createdAt.slice(0, 10))}` : ''}</span>
      ${e.cohorts.length > 0 && html`<div class="bchips">${e.cohorts.map(c => html`<span class="bchip">${cohortLabel(c)}</span>`)}</div>`}
      ${gone && html`<span class="entry-meta">Nicht mehr verfügbar</span>`}</div>
    ${actions && html`<div class="bacts">
      ${!e.mine && !gone && html`<button class="bstar" aria-label="Hilfreich" aria-pressed=${st.iVoted} onClick=${star}><${IconStar} />${st.helpful}</button>`}
      <button class="bsave" aria-label="Speichern" aria-pressed=${st.iSaved} onClick=${save}><${IconBookmark} fill=${st.iSaved ? 'currentColor' : 'none'} /></button>
    </div>`}
    ${children && html`<div class="bmine">${children}</div>`}
  </div>`;
}

const openEntry = (app, e, onChange) => app.openOverlay({ render: () => html`<${EntryViewer} entry=${e} key=${`ev-${e.id}`} onChange=${onChange} />` });

// Own entries: status (with the reason when rejected), edit, trash and restore. Old public entries are deleted for good.
function MyEntries({ tick }) {
  const app = useApp();
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [rev, setRev] = useState(0);
  const reload = () => setRev(r => r + 1);
  useEffect(() => {
    let alive = true;
    app.server.myEntries().then(l => alive && (setList(l), setErr(''))).catch(x => alive && (setErr(x?.code === 'offline' ? 'Keine Verbindung.' : 'Konnte nicht geladen werden.'), setList([])));
    return () => { alive = false; };
  }, [tick, rev]);
  const act = async fn => { try { await fn(); reload(); } catch { app.toast('Hat nicht geklappt. Bist du online?'); } };
  const remove = e => app.openSheet(() => (e.legacy
    ? html`<${Confirm} title="Endgültig löschen?" text=${`„${e.title}“ – für alte Einträge gibt es keinen Papierkorb. Das kann nicht rückgängig gemacht werden.`} yes="Ja, löschen" onYes=${() => { app.closeSheet(); act(() => app.server.deleteEntry(e.id)); }} onClose=${app.closeSheet} />`
    : html`<${Confirm} title="In den Papierkorb?" text=${`„${e.title}“ – nur du siehst ihn dort und kannst ihn wiederherstellen.`} yes="Ja, löschen" onYes=${() => { app.closeSheet(); act(() => app.server.deleteEntry(e.id)); }} onClose=${app.closeSheet} />`));
  const edit = e => app.openSheet(() => html`<${EntryEditSheet} entry=${e} onDone=${reload} />`);
  if (list === null) return html`<p class="entry-meta">Lädt …</p>`;
  return html`<div>
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    ${list.length === 0 && !err && html`<div class="empty"><${Mascot} mood="happy" /><h2>Noch nichts geteilt</h2><p>Teile deine Lernzettel oder Mitschriften – als PDF oder Fotos.</p></div>`}
    <div class="bgrid">${list.map(e => html`<${EntryCard} key=${e.id} e=${e} actions=${false} onOpen=${x => openEntry(app, x, reload)}>
      <span class=${`pill bstatus st-${e.status}`}>${STATUS_LABEL[e.status] || e.status}${e.status === 'rejected' && e.rejectReason ? `: ${e.rejectReason}` : ''}</span>
      ${e.status === 'deleted'
        ? (e.deletedByAdmin ? html`<span class="entry-meta">Vom Admin entfernt</span>` : html`<button class="btn small line" onClick=${() => act(() => app.server.restoreEntry(e.id))}>Wiederherstellen</button>`)
        : html`<button class="btn small ghost" onClick=${() => edit(e)}>Bearbeiten</button><button class="btn small ghost" onClick=${() => remove(e)}>Löschen</button>`}
    <//>`)}</div>
  </div>`;
}

// Saved Börse entries (Zettel → Gespeichert). Gone ones stay listed as "nicht mehr verfügbar" until removed.
export function SavedBoerse() {
  const app = useApp();
  const [list, setList] = useState([]);
  const [rev, setRev] = useState(0);
  useEffect(() => { let alive = true; app.server.savedEntries().then(l => alive && setList(l)).catch(() => {}); return () => { alive = false; }; }, [rev]);
  if (!list.length) return null;
  return html`<section class="saved-boerse"><h3 class="duel-sub">Aus der Börse</h3>
    <div class="bgrid">${list.map(e => html`<${EntryCard} key=${e.id} e=${e} onOpen=${x => openEntry(app, x, () => setRev(r => r + 1))} onChange=${() => setRev(r => r + 1)} />`)}</div>
  </section>`;
}

// Materialbörse (website with accounts): one central exchange for everybody signed in.
// Filters: class (own preselected; entries without a class fit every class), category, subject; sort new/helpful.
export function BoersePanel() {
  const app = useApp();
  const own = cohortOf(app.state.profile);
  const [part, setPart] = useState('find');
  const [cohort, setCohort] = useState(own || '');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('new');
  const [subj, setSubj] = useState('');
  const subjects = cohort ? cohortSubjects(cohort) : subjectsForProfile(app.state.profile).filter(s => s.topics.length);
  const [list, setList] = useState(null);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const filter = { subjectId: subj || null, category: category || null, cohort: cohort || null, sort };

  useEffect(() => {
    if (part !== 'find') return undefined;
    let alive = true;
    setList(null); setErr('');
    app.server.listBoerse({ ...filter, offset: 0 })
      .then(r => { if (alive) { setList(r.items); setMore(r.more); } })
      .catch(x => { if (alive) { setErr(x?.code === 'offline' ? 'Keine Verbindung – die Börse braucht Internet.' : 'Die Börse konnte nicht geladen werden.'); setList([]); } });
    return () => { alive = false; };
  }, [subj, cohort, category, sort, tick, part]);
  const loadMore = async () => {
    try { const r = await app.server.listBoerse({ ...filter, offset: list.length }); setList(l => [...l, ...r.items.filter(x => !l.some(y => y.id === x.id))]); setMore(r.more); }
    catch { app.toast('Mehr laden hat nicht geklappt.'); }
  };
  const share = () => app.openSheet(() => html`<${BoerseUpload} cohort=${cohort || own} onDone=${status => { if (status === 'pending') setPart('mine'); reload(); }} />`);
  const official = subj && category !== 'mitschrift' && getSubject(subj)?.topics.length > 0;

  return html`<div class="boerse">
    <button class="btn primary block boerse-share" onClick=${share}>Material teilen</button>
    <div class="seg small boerse-part" role="group" aria-label="Börse">${[['find', 'Entdecken'], ['mine', 'Meine']].map(([k, l]) => html`<button aria-pressed=${part === k} onClick=${() => setPart(k)}>${l}</button>`)}</div>
    ${part === 'mine' ? html`<${MyEntries} tick=${tick} />` : html`
      <p class="entry-meta boerse-hint">Lernzettel und Mitschriften von allen. Teile nur selbst Erstelltes – keine Arbeitsblätter oder Klausuren von Lehrkräften, keine Namen oder Gesichter.</p>
      <div class="boerse-filters">
        <div class="field boerse-cohort"><label for="b-cohort">Klasse</label><select id="b-cohort" value=${cohort} onChange=${e => { setCohort(e.target.value); setSubj(''); }}>
          <option value="">Alle Klassen</option>${COHORTS.map(c => html`<option value=${c}>${cohortLabel(c)}${c === own ? ' (deine)' : ''}</option>`)}</select></div>
        <div class="boerse-row">
          <div class="seg small" role="group" aria-label="Kategorie">${[['', 'Alle'], ['lernzettel', CATEGORY_PLURAL.lernzettel], ['mitschrift', CATEGORY_PLURAL.mitschrift]].map(([k, l]) => html`<button aria-pressed=${category === k} onClick=${() => setCategory(k)}>${l}</button>`)}</div>
          <div class="seg small" role="group" aria-label="Sortierung">${[['new', 'Neu'], ['helpful', 'Hilfreich']].map(([k, l]) => html`<button aria-pressed=${sort === k} onClick=${() => setSort(k)}>${l}</button>`)}</div>
        </div>
      </div>
      <div class="subject-bar">${[{ id: '', short: 'Alle Fächer', color: 'var(--primary)' }, ...subjects].map(s => html`<button class="subject-chip" aria-pressed=${subj === s.id} style=${`--c:${s.color}`} onClick=${() => setSubj(s.id)}>${s.id && html`<span class="dot"></span>`}${s.short}</button>`)}</div>
      ${official && html`<h3 class="duel-sub">Lernzettel von Paukbar</h3>
        <div class="bgrid">${getSubject(subj).topics.map(t => html`<div class="bcard official" style=${`--c:${getSubject(subj).color}`} key=${`o-${t.id}`}>
          <button class="bthumb otile" aria-label=${`Öffnen: ${t.title.replace(/\*\*/g, '')}`} onClick=${() => app.openZettel(t.id)}><span>${t.title.replace(/\*\*/g, '')}</span><span class="bpages">${SHEET_PAGES.length} Seiten</span></button>
          <div class="binfo"><b>${t.title.replace(/\*\*/g, '')}</b><span class="entry-meta">Paukbar-Lernzettel · ${getSubject(subj).short}</span></div>
        </div>`)}</div>
        <h3 class="duel-sub">Von euch geteilt</h3>`}
      ${!subj && html`<p class="entry-meta boerse-tip">Tipp: Wähl ein Fach – dann siehst du hier auch die Paukbar-Lernzettel als Bilder zum Wischen.</p>`}
      ${err && html`<p class="login-err" role="alert">${err}</p>`}
      ${list === null && html`<p class="entry-meta">Lädt …</p>`}
      ${list?.length === 0 && !err && html`<div class="empty"><${Mascot} mood="happy" /><h2>Hier ist noch nichts</h2><p>Teile deine eigenen Lernzettel oder Mitschriften, damit andere auch davon lernen können.</p></div>`}
      <div class="bgrid">${(list || []).map(e => html`<${EntryCard} key=${e.id} e=${e} onOpen=${x => openEntry(app, x, reload)} />`)}</div>
      ${more && html`<button class="btn line block" style="margin-top:12px" onClick=${loadMore}>Mehr laden</button>`}`}
  </div>`;
}
