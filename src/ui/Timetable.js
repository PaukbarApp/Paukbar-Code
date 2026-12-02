import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet, Confirm } from './Sheet.js';
import { plannerSubjects } from '../content/catalog.js';
import { weekOf, addDays } from '../logic/dates.js';
import { DAYS, cellKey, emptyTimetable, normalizeTimetable, weekType, MAX_PERIODS, DEFAULT_PERIODS } from '../logic/timetable.js';

// Stundenplan of the class (website): everyone in the class may change it, last save wins.
export function TimetableView() {
  const app = useApp();
  const [tt, setTt] = useState(undefined); // undefined = loading, null = none yet
  const [meta, setMeta] = useState({});
  const [status, setStatus] = useState('loading');
  const [edit, setEdit] = useState(false);
  const thisWeek = tt?.mode === 'ab' ? weekType(tt.anchor, app.today) : 'A';
  const [week, setWeek] = useState(null);
  const shown = tt?.mode === 'ab' ? week || thisWeek : 'A';

  const load = async () => {
    try {
      const t = await app.server.getTimetable();
      setTt(t ? normalizeTimetable(t) : null); setMeta(t ? { by: t.updatedBy } : {}); setStatus('ready');
    } catch (e) { setStatus(e?.code === 'offline' ? 'offline' : 'error'); }
  };
  useEffect(() => { load(); }, []);
  const save = async next => {
    const clean = normalizeTimetable(next);
    setTt(clean);
    try { await app.server.saveTimetable(clean); setMeta({ by: app.state.profile.name }); }
    catch { app.toast('Nicht gespeichert. Bist du online?'); load(); }
  };

  if (status === 'loading') return html`<p class="entry-meta">Lädt …</p>`;
  if (status !== 'ready') return html`<div class="empty"><h2>${status === 'offline' ? 'Keine Verbindung' : 'Stundenplan gerade nicht erreichbar'}</h2><p>${status === 'offline' ? 'Der Stundenplan braucht kurz Internet.' : 'Wer Paukbar betreut: supabase/klasse.sql nochmal ausführen.'}</p><button class="btn line" onClick=${load}>Nochmal versuchen</button></div>`;
  if (!tt) return html`<${TimetableSetup} onDone=${t => { setEdit(true); save(t); }} today=${app.today} />`;

  const cells = tt.cells[shown] || {};
  const todayIdx = (new Date(`${app.today}T12:00:00`).getDay() + 6) % 7;
  const openCell = (d, p) => app.openSheet(() => html`<${CellSheet} cell=${cells[cellKey(d, p)]} label=${`${DAYS[d]}, ${p + 1}. Stunde`}
    onSave=${c => { app.closeSheet(); const next = structuredClone(tt); if (c) next.cells[shown][cellKey(d, p)] = c; else delete next.cells[shown][cellKey(d, p)]; save(next); }} />`);
  const setPeriods = n => { const next = structuredClone(tt); next.periods = Array.from({ length: n }, (_, i) => tt.periods[i] || DEFAULT_PERIODS[i] || { ...tt.periods.at(-1) }); save(next); };
  const switchMode = () => app.openSheet(() => html`<${Confirm} title=${tt.mode === 'ab' ? 'Auf „jede Woche gleich“ umstellen?' : 'Auf A- und B-Woche umstellen?'}
    text=${tt.mode === 'ab' ? 'Der Plan der A-Woche bleibt, die B-Woche wird gelöscht.' : 'Der jetzige Plan wird die A-Woche. Diese Woche zählt als A-Woche.'} yes="Umstellen"
    onYes=${() => { app.closeSheet(); setWeek(null); save(tt.mode === 'ab' ? { ...tt, mode: 'normal', anchor: null, cells: { A: tt.cells.A } } : { ...tt, mode: 'ab', anchor: weekOf(app.today)[0], cells: { A: tt.cells.A, B: {} } }); }} onClose=${app.closeSheet} />`);

  return html`<div class="tt">
    <div class="tt-top">
      ${tt.mode === 'ab' ? html`<div class="seg small" role="group" aria-label="Woche">${['A', 'B'].map(w => html`<button aria-pressed=${shown === w} onClick=${() => setWeek(w)}>${w}-Woche${w === thisWeek ? html` <small>jetzt</small>` : ''}</button>`)}</div>` : html`<span class="entry-meta">Jede Woche gleich</span>`}
      <button class=${`btn small ${edit ? 'primary' : 'line'}`} onClick=${() => setEdit(!edit)}>${edit ? 'Fertig' : 'Bearbeiten'}</button>
    </div>
    <div class="tt-grid" style=${`--rows:${tt.periods.length}`}>
      <span class="tt-corner"></span>
      ${DAYS.map((d, i) => html`<span class=${`tt-day ${i === todayIdx && shown === thisWeek ? 'today' : ''}`}>${d}</span>`)}
      ${tt.periods.map((p, pi) => html`
        <span class="tt-time"><b>${pi + 1}</b><small>${p.from}</small></span>
        ${DAYS.map((d, di) => { const c = cells[cellKey(di, pi)]; return html`<button class=${`tt-cell ${c ? 'full' : ''} ${di === todayIdx && shown === thisWeek ? 'today' : ''}`} style=${c?.c ? `--c:${c.c}` : ''}
          aria-label=${`${d}, ${pi + 1}. Stunde: ${c ? `${c.s}${c.r ? `, Raum ${c.r}` : ''}` : 'frei'}`} disabled=${!edit && !c} onClick=${() => (edit ? openCell(di, pi) : app.toast(`${d}, ${pi + 1}. Stunde (${p.from}–${p.to}): ${c.s}${c.r ? `, Raum ${c.r}` : ''}`))}>
          ${c && html`<b>${c.s}</b>${c.r && html`<small>${c.r}</small>`}`}</button>`; })}`)}
    </div>
    ${edit && html`<div class="tt-edit">
      <span class="entry-meta">Stunden pro Tag: ${tt.periods.length}</span>
      <div><button class="btn small ghost" disabled=${tt.periods.length <= 1} onClick=${() => setPeriods(tt.periods.length - 1)}>− Stunde</button>
      <button class="btn small ghost" disabled=${tt.periods.length >= MAX_PERIODS} onClick=${() => setPeriods(tt.periods.length + 1)}>+ Stunde</button></div>
      <button class="linkish" onClick=${switchMode}>${tt.mode === 'ab' ? 'Auf „jede Woche gleich“ umstellen' : 'Auf A- und B-Woche umstellen'}</button>
    </div>`}
    <p class="entry-meta" style="margin-top:10px">${edit ? 'Tippe auf eine Stunde zum Eintragen. ' : ''}${meta.by ? `Zuletzt geändert von ${meta.by}. ` : ''}Alle in der Klasse können den Plan ändern.</p>
  </div>`;
}

function TimetableSetup({ onDone, today }) {
  const [ab, setAb] = useState(false);
  const monday = weekOf(today)[0];
  if (ab) return html`<div class="card tt-setup"><h2>Welche Woche ist diese Woche?</h2><p class="entry-meta" style="margin-bottom:12px">Danach wechselt die App jeden Montag automatisch.</p>
    <div class="choice-grid"><button class="choice" onClick=${() => onDone(emptyTimetable('ab', monday))}><span>Diese Woche ist A</span></button>
      <button class="choice" onClick=${() => onDone(emptyTimetable('ab', addDays(monday, -7)))}><span>Diese Woche ist B</span></button></div>
    <button class="linkish" style="margin-top:10px" onClick=${() => setAb(false)}>Zurück</button></div>`;
  return html`<div class="card tt-setup"><h2>Stundenplan einrichten</h2><p class="entry-meta" style="margin-bottom:12px">Einmal eintragen – die ganze Klasse sieht ihn. Wie ist euer Plan?</p>
    <div class="choice-grid"><button class="choice" onClick=${() => onDone(emptyTimetable('normal'))}><span>Jede Woche gleich<small>ein Plan</small></span></button>
      <button class="choice" onClick=${() => setAb(true)}><span>A- und B-Woche<small>zwei Pläne im Wechsel</small></span></button></div></div>`;
}

function CellSheet({ cell, label, onSave }) {
  const app = useApp();
  const subjects = plannerSubjects(app.state);
  const [s, setS] = useState(cell?.s || '');
  const [r, setR] = useState(cell?.r || '');
  const color = () => subjects.find(x => x.name.toLowerCase() === s.trim().toLowerCase())?.color || cell?.c || '#5527d8';
  return html`<${Sheet} onClose=${app.closeSheet} label="Stunde">
    <h2>${label}</h2>
    <div class="field"><label for="tt-s">Fach</label><input id="tt-s" list="tt-subjects" maxlength="30" autocomplete="off" value=${s} onInput=${e => setS(e.target.value)} placeholder="z. B. Mathe" />
      <datalist id="tt-subjects">${subjects.map(x => html`<option value=${x.name} />`)}</datalist></div>
    <div class="field"><label for="tt-r">Raum</label><input id="tt-r" maxlength="12" autocomplete="off" value=${r} onInput=${e => setR(e.target.value)} placeholder="optional" /></div>
    <div class="sheet-actions">
      <button class="btn primary block" disabled=${!s.trim()} onClick=${() => onSave({ s: s.trim(), r: r.trim(), c: color() })}>Speichern</button>
      ${cell && html`<button class="btn ghost block" onClick=${() => onSave(null)}>Stunde leeren</button>`}
    </div>
  <//>`;
}
