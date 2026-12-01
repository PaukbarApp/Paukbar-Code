import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet, Confirm } from './Sheet.js';
import { Mascot } from './Mascot.js';
import { IconBack } from './icons.js';
import { plain } from './Rich.js';
import { plannerSubjects, plannerSubject, getSubject } from '../content/catalog.js';
import { entriesOn, upNext, markedDays, withProfileExam } from '../logic/planner.js';
import { weekOf, monthGrid, addDays, formatDE, daysUntil, weekdayShort, toDate, MONTHS_LONG } from '../logic/dates.js';
import * as A from '../state/actions.js';

const KINDS = [['homework', 'Hausaufgabe'], ['exam', 'Klausur'], ['event', 'Termin']];
const COLORS = ['#e8590c', '#d6336c', '#7048e8', '#1c7ed6', '#0ca678', '#74b816', '#f59f00', '#5c677d'];

const UNSHARE_FAILED = 'Aus der Klasse entfernen hat nicht geklappt – das passiert beim nächsten Öffnen von „Klasse“.';

// Website with a class on the server: a ticked "Mit der Klasse teilen" entry is mirrored to the
// class; changes follow, and unticking removes it there.
function syncClass(app, s, id, before) {
  if (!app.server) return;
  const saved = s.planner.entries.find(x => x.id === id);
  if (saved?.shared && !saved.fromClass) {
    app.server.shareEntry(saved, plannerSubject(s, saved.subjectId))
      .catch(err => app.toast(err?.code === 'no_class' ? 'Du bist noch in keiner Klasse – tritt unter „Klasse“ bei.' : 'Teilen mit der Klasse hat nicht geklappt.'));
  } else if (before?.shared) {
    app.server.unshareEntry(id).catch(() => app.toast(UNSHARE_FAILED));
  }
}

function EntryEditor({ entry, date }) {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  const [e, setE] = useState(entry || { kind: 'homework', subjectId: subjects[0]?.id, title: '', date, time: '', note: '', topicIds: [] });
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(COLORS[0]);
  const set = patch => setE(p => ({ ...p, ...patch }));
  const learn = e.subjectId !== '__new' ? getSubject(e.subjectId) : null;
  const canSave = e.title.trim() && e.date && (e.subjectId !== '__new' || newName.trim());
  const save = () => {
    let s = app.getState();
    let subjectId = e.subjectId;
    if (subjectId === '__new') { s = A.addCustomSubject(s, newName.trim(), newColor); subjectId = s.planner.customSubjects.at(-1).id; }
    const data = { ...e, subjectId, title: e.title.trim(), topicIds: e.kind === 'exam' ? e.topicIds : [] };
    s = entry ? A.updateEntry(s, entry.id, data) : A.addEntry(s, data);
    app.dispatch(A.replaceState, s);
    syncClass(app, s, entry ? entry.id : s.planner.entries.at(-1).id, entry);
    app.closeSheet();
    app.toast(entry ? 'Gespeichert' : 'Eingetragen');
  };
  const del = () => app.openSheet(() => html`<${Confirm} title="Eintrag löschen?" text=${e.title} yes="Löschen" onYes=${() => { app.dispatch(A.deleteEntry, entry.id); if (app.server && entry.shared) app.server.unshareEntry(entry.id).catch(() => app.toast(UNSHARE_FAILED)); app.closeSheet(); }} onClose=${app.closeSheet} />`);
  return html`<${Sheet} onClose=${app.closeSheet} label="Eintrag">
    <h2>${entry ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</h2>
    <div class="seg" role="group" aria-label="Art">${KINDS.map(([k, l]) => html`<button aria-pressed=${e.kind === k} onClick=${() => set({ kind: k })}>${l}</button>`)}</div>
    <div class="field"><label for="pe-subject">Fach</label>
      <select id="pe-subject" value=${e.subjectId} onChange=${ev => set({ subjectId: ev.target.value, topicIds: [] })}>
        ${subjects.map(s => html`<option value=${s.id}>${s.name}</option>`)}<option value="__new">Eigenes Fach …</option>
      </select></div>
    ${e.subjectId === '__new' && html`<div class="field"><label for="pe-new">Name des Fachs</label><input id="pe-new" value=${newName} onInput=${ev => setNewName(ev.target.value)} />
      <div class="swatches" role="group" aria-label="Farbe">${COLORS.map(c => html`<button aria-label=${`Farbe ${c}`} aria-pressed=${newColor === c} style=${`--c:${c}`} onClick=${() => setNewColor(c)}></button>`)}</div></div>`}
    <div class="field"><label for="pe-title">Titel</label><input id="pe-title" value=${e.title} placeholder=${e.kind === 'homework' ? 'z. B. S. 184 Nr. 6a' : e.kind === 'exam' ? 'z. B. Mathe-Klausur' : 'z. B. Elternsprechtag'} onInput=${ev => set({ title: ev.target.value })} /></div>
    <div class="answer-grid two">
      <div class="field"><label for="pe-date">Datum</label><input id="pe-date" type="date" value=${e.date} onInput=${ev => set({ date: ev.target.value })} /></div>
      <div class="field"><label for="pe-time">Uhrzeit (optional)</label><input id="pe-time" type="time" value=${e.time} onInput=${ev => set({ time: ev.target.value })} /></div>
    </div>
    ${e.kind === 'exam' && learn?.topics.length > 0 && html`<div class="field"><span style="font-weight:700;font-size:14px">Welche Themen kommen dran?</span>
      <div class="topic-checks">${learn.topics.map(t => html`<label><input type="checkbox" checked=${e.topicIds.includes(t.id)} onChange=${() => set({ topicIds: e.topicIds.includes(t.id) ? e.topicIds.filter(x => x !== t.id) : [...e.topicIds, t.id] })} />${plain(t.title)}</label>`)}</div></div>`}
    <label class="share-check"><input type="checkbox" id="pe-share" checked=${!!e.shared} onChange=${ev => set({ shared: ev.target.checked })} disabled=${!!e.fromClass} /><span>Mit der Klasse teilen</span></label>
    ${e.fromClass && html`<p class="entry-meta" style="margin-top:-8px">Kommt aus deiner Klasse.</p>`}
    <div class="field"><label for="pe-note">Notiz (optional)</label><textarea id="pe-note" rows="2" value=${e.note} onInput=${ev => set({ note: ev.target.value })}></textarea></div>
    <div class="sheet-actions">
      <button class="btn primary block" disabled=${!canSave} onClick=${save}>Speichern</button>
      ${entry && html`<button class="btn ghost block" onClick=${del}>Löschen</button>`}
    </div>
  <//>`;
}

function EntryRow({ e }) {
  const app = useApp();
  let subj = e.subjectId ? plannerSubject(app.state, e.subjectId) : { name: 'Abschluss', color: 'var(--primary)' };
  if (subj.name === 'Fach' && e.subjectName) subj = { name: e.subjectName, color: e.subjectColor || subj.color };
  const edit = () => !e.synthetic && app.openSheet(() => html`<${EntryEditor} entry=${e} />`);
  return html`<div class=${`entry ${e.done ? 'done' : ''}`} style=${`--c:${subj.color}`}>
    ${e.kind === 'homework' && html`<input type="checkbox" aria-label=${`Erledigt: ${e.title}`} checked=${e.done} onChange=${() => app.dispatch(A.toggleDone, e.id)} />`}
    <button class="entry-body" onClick=${edit} aria-label=${`Bearbeiten: ${e.title}`}>
      <span class="entry-title">${e.title}${(e.shared || e.fromClass) && html`<span class="class-tag">Klasse</span>`}</span>
      <span class="entry-meta">${subj.name}${e.time ? ` · ${e.time} Uhr` : ''}${e.note ? ` · ${e.note}` : ''}</span>
    </button>
  </div>`;
}

function UpNext({ entries }) {
  const app = useApp();
  const { overdue, tomorrow, nextExam } = upNext(entries, app.today);
  if (!overdue.length && !tomorrow.length && !nextExam) return null;
  const n = nextExam ? daysUntil(app.today, nextExam.date) : 0;
  return html`<div class="card upnext">
    <h2>Als Nächstes</h2>
    ${overdue.length > 0 && html`<p class="up-label bad">Überfällig</p>${overdue.map(e => html`<${EntryRow} e=${e} key=${e.id} />`)}`}
    ${tomorrow.length > 0 && html`<p class="up-label">Morgen</p>${tomorrow.map(e => html`<${EntryRow} e=${e} key=${e.id} />`)}`}
    ${nextExam && html`<div class="next-exam">
      <div><span class="up-label">Nächste Klausur</span><b>${nextExam.title}</b><span class="entry-meta">${formatDE(nextExam.date)} · ${n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`}</span></div>
      ${nextExam.topicIds?.length > 0 && html`<button class="btn small marker" onClick=${() => app.openStation(nextExam.topicIds[0])}>Jetzt üben</button>`}
    </div>`}
  </div>`;
}

export function PlannerTab() {
  const app = useApp();
  const { state, today } = app;
  const [sel, setSel] = useState(today);
  const [view, setView] = useState('week');
  const entries = withProfileExam(state.planner.entries, state.profile);
  const marked = markedDays(entries);
  const count = k => entries.filter(e => e.date === k).length;
  const day = entriesOn(entries, sel);
  const empty = state.planner.entries.length === 0;
  const dayBtn = (k, cls = 'day-btn') => html`<button class=${`${cls} ${k === sel ? 'sel' : ''} ${k === today ? 'today' : ''} ${marked.has(k) ? 'has' : ''}`} aria-label=${`Tag ${formatDE(k, 'long')}, ${count(k)} ${count(k) === 1 ? 'Eintrag' : 'Einträge'}`} onClick=${() => setSel(k)}>
    ${cls === 'day-btn' && html`<span class="wd">${weekdayShort(k)}</span>`}<span class="dn">${toDate(k).getDate()}</span>
  </button>`;
  const d = toDate(sel);
  return html`<div class="page planner">
    <div class="subject-head" style="margin-top:14px"><h2 style="font:700 24px/1.15 var(--display)">Planer</h2>
      <button class="btn small line" onClick=${() => (app.server ? app.goTab('klasse') : app.openKlasse())}>Klasse</button>
      <div class="seg small" role="group" aria-label="Ansicht"><button aria-pressed=${view === 'week'} onClick=${() => setView('week')}>Woche</button><button aria-pressed=${view === 'month'} onClick=${() => setView('month')}>Monat</button></div></div>
    <div class="cal-nav">
      <button class="icon-btn" aria-label=${view === 'week' ? 'Vorherige Woche' : 'Vorheriger Monat'} onClick=${() => setSel(view === 'week' ? addDays(sel, -7) : addDays(monthGrid(sel)[0][0], -1))}><${IconBack} /></button>
      <b>${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}</b>
      <button class="icon-btn flip" aria-label=${view === 'week' ? 'Nächste Woche' : 'Nächster Monat'} onClick=${() => setSel(view === 'week' ? addDays(sel, 7) : addDays(monthGrid(sel).at(-1)[6], 1))}><${IconBack} /></button>
    </div>
    ${view === 'week'
      ? html`<div class="week">${weekOf(sel).map(k => dayBtn(k))}</div>`
      : html`<div class="month"><div class="mhead">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(w => html`<span>${w}</span>`)}</div>${monthGrid(sel).map(w => w.map(k => html`<span class=${toDate(k).getMonth() !== d.getMonth() ? 'out' : ''}>${dayBtn(k, 'mday')}</span>`))}</div>`}
    ${empty
      ? html`<div class="empty"><${Mascot} mood="happy" /><h2>Dein Hausaufgabenheft</h2><p>Tippe auf +, um deine erste Hausaufgabe einzutragen. Klausuren kannst du mit Themen verknüpfen und direkt üben.</p></div>`
      : html`<${UpNext} entries=${entries} />`}
    <div class="day-list">
      <h3>${sel === today ? 'Heute' : formatDE(sel, 'long')}</h3>
      ${day.homework.length + day.exam.length + day.event.length === 0 && html`<p class="entry-meta">Nichts eingetragen.</p>`}
      ${[['exam', 'Klausuren & Tests'], ['homework', 'Hausaufgaben'], ['event', 'Termine']].map(([k, l]) => day[k].length > 0 && html`<p class="up-label">${l}</p>${day[k].map(e => html`<${EntryRow} e=${e} key=${e.id} />`)}`)}
    </div>
    <button class="fab" aria-label="Eintrag hinzufügen" onClick=${() => app.openSheet(() => html`<${EntryEditor} date=${sel} />`)}>+</button>
  </div>`;
}
