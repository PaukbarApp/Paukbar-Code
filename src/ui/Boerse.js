import { useState, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Confirm } from './Sheet.js';
import { Mascot } from './Mascot.js';
import { IconX } from './icons.js';
import { subjectsForProfile, plannerSubject, getSubject } from '../content/catalog.js';
import { formatDE } from '../logic/dates.js';
import { SHEET_PAGES } from '../logic/sheetImage.js';
import { COHORTS, cohortOf, cohortLabel, cohortSubjects } from '../logic/cohort.js';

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

// Materialbörse: notes shared by everyone (website with accounts). onShare opens the upload sheet.
export function BoersePanel({ onShare, rev = 0 }) {
  const app = useApp();
  const own = cohortOf(app.state.profile);
  const [cohort, setCohort] = useState(own || '');
  const subjects = cohort ? cohortSubjects(cohort) : subjectsForProfile(app.state.profile).filter(s => s.topics.length);
  const [subj, setSubj] = useState('');
  const pickCohort = c => { setCohort(c); setSubj(''); };
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [reported, setReported] = useState(() => new Set());
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);

  useEffect(() => {
    let alive = true;
    setList(null); setErr('');
    app.server.listZettel({ ...(subj ? { subjectId: subj } : {}), ...(cohort ? { cohort } : {}) })
      .then(l => { if (alive) setList(l); })
      .catch(e => { if (alive) { setErr(e?.code === 'offline' ? 'Keine Verbindung – die Börse braucht Internet.' : 'Die Börse konnte nicht geladen werden.'); setList([]); } });
    return () => { alive = false; };
  }, [subj, cohort, rev, tick]);

  const open = z => app.openOverlay({ render: () => html`<${ZettelViewer} z=${z} key=${`zv-${z.id}`} />` });
  const report = z => app.openSheet(() => html`<${Confirm} title="Zettel melden?" text="Melde Zettel mit Arbeitsblättern oder Klausuren von Lehrkräften, mit Namen oder Gesichtern, oder mit Unsinn. Nach 3 Meldungen wird ein Zettel versteckt." yes="Melden" onYes=${async () => {
    app.closeSheet();
    try { await app.server.reportZettel(z.id); setReported(r => new Set([...r, z.id])); app.toast('Danke! Wir schauen ihn uns an.'); }
    catch { app.toast('Melden hat nicht geklappt. Bist du online?'); }
  }} onClose=${app.closeSheet} />`);
  const remove = z => app.openSheet(() => html`<${Confirm} title="Zettel aus der Börse löschen?" text=${z.title} yes="Ja, löschen" onYes=${async () => {
    app.closeSheet();
    try { await app.server.deleteZettel(z.id); reload(); } catch { app.toast('Löschen hat nicht geklappt. Bist du online?'); }
  }} onClose=${app.closeSheet} />`);

  return html`<div class="boerse">
    <p class="entry-meta boerse-hint">Lernzettel von allen. Teile nur selbst erstellte Zettel – keine Arbeitsblätter oder Klausuren von Lehrkräften, keine Namen oder Gesichter.</p>
    <button class="btn primary block" style="margin-bottom:12px" onClick=${() => onShare(reload, cohort || own)}>Zettel teilen</button>
    <div class="field boerse-cohort"><label for="b-cohort">Klasse</label><select id="b-cohort" value=${cohort} onChange=${e => pickCohort(e.target.value)}>
      <option value="">Alle Klassen</option>${COHORTS.map(c => html`<option value=${c}>${cohortLabel(c)}${c === own ? ' (deine)' : ''}</option>`)}</select></div>
    <div class="subject-bar">${[{ id: '', short: 'Alle Fächer', color: 'var(--primary)' }, ...subjects].map(s => html`<button class="subject-chip" aria-pressed=${subj === s.id} style=${`--c:${s.color}`} onClick=${() => setSubj(s.id)}>${s.id && html`<span class="dot"></span>`}${s.short}</button>`)}</div>
    ${!subj ? html`<p class="entry-meta boerse-tip">Tipp: Wähl ein Fach – dann siehst du hier auch die Paukbar-Lernzettel als Bilder zum Wischen.</p>`
      : getSubject(subj)?.topics.length > 0 && html`<h3 class="duel-sub">Lernzettel von Paukbar</h3>
      <div class="bgrid">${getSubject(subj).topics.map(t => html`<div class="bcard official" style=${`--c:${getSubject(subj).color}`} key=${`o-${t.id}`}>
        <button class="bthumb otile" aria-label=${`Öffnen: ${t.title.replace(/\*\*/g, '')}`} onClick=${() => app.openZettel(t.id)}><span>${t.title.replace(/\*\*/g, '')}</span><span class="bpages">${SHEET_PAGES.length} Seiten</span></button>
        <div class="binfo"><b>${t.title.replace(/\*\*/g, '')}</b><span class="entry-meta">Paukbar-Lernzettel · ${getSubject(subj).short}</span></div>
      </div>`)}</div>
      <h3 class="duel-sub">Von euch geteilt</h3>`}
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    ${list === null && html`<p class="entry-meta">Lädt …</p>`}
    ${list?.length === 0 && !err && html`<div class="empty"><${Mascot} mood="happy" /><h2>Noch keine geteilten Zettel</h2><p>Teile deine eigenen Lernzettel, damit andere auch davon lernen können.</p></div>`}
    <div class="bgrid">${(list || []).map(z => {
      const s = plannerSubject(app.state, z.subjectId);
      return html`<div class="bcard" style=${`--c:${s.color}`} key=${z.id}>
        <button class="bthumb" onClick=${() => open(z)} aria-label=${`Öffnen: ${z.title}`}><img src=${z.imageUrl} alt="" loading="lazy" />${z.pages?.length > 1 && html`<span class="bpages">${z.pages.length} Seiten</span>`}</button>
        <div class="binfo"><b>${z.title}</b><span class="entry-meta">${s.name}${!cohort && z.cohort ? ` · ${cohortLabel(z.cohort)}` : ''}${z.createdAt ? ` · ${formatDE(z.createdAt.slice(0, 10))}` : ''}</span>
          ${z.mine && z.status === 'pending' && html`<span class="pill bpending">Wartet auf Freigabe</span>`}
          ${z.mine && z.status === 'hidden' && html`<span class="pill bpending">Versteckt (gemeldet)</span>`}</div>
        ${z.mine
          ? html`<button class="btn small ghost" onClick=${() => remove(z)}>Löschen</button>`
          : reported.has(z.id)
            ? html`<button class="btn small ghost" disabled>Gemeldet</button>`
            : html`<button class="btn small ghost" onClick=${() => report(z)}>Melden</button>`}
      </div>`;
    })}</div>
  </div>`;
}
