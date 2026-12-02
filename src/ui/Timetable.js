import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet, Confirm } from './Sheet.js';
import { plannerSubjects } from '../content/catalog.js';
import { weekOf, addDays } from '../logic/dates.js';
import { DAYS, cellKey, emptyTimetable, normalizeTimetable, weekType, schoolDay, MAX_PERIODS, DEFAULT_PERIODS } from '../logic/timetable.js';

// Stundenplan of the class (website): everyone in the class may change it, last save wins.
const SAVE_ERR = { no_class: 'Du bist in keiner Klasse mehr.', bad_timetable: 'Das ist zu viel für den Stundenplan.' };

export function TimetableView({ onGone }) {
  const app = useApp();
  const [tt, setTt] = useState(undefined); // undefined = loading, null = none yet
  const [meta, setMeta] = useState({});
  const [base, setBase] = useState(null); // updatedAt of the plan on this screen
  const ref = schoolDay(app.today); // weekend: the coming school week
  const weekend = ref !== app.today;
  const [status, setStatus] = useState('loading');
  const [edit, setEdit] = useState(false);
  const thisWeek = tt?.mode === 'ab' ? weekType(tt.anchor, ref) : 'A';
  const [week, setWeek] = useState(null);
  const shown = tt?.mode === 'ab' ? week || thisWeek : 'A';

  const load = async () => {
    try {
      const t = await app.server.getTimetable();
      setTt(t ? normalizeTimetable(t) : null); setMeta(t ? { by: t.updatedBy } : {}); setBase(t?.updatedAt ?? null); setStatus('ready');
    } catch (e) { setStatus(e?.code === 'offline' ? 'offline' : 'error'); }
  };
  useEffect(() => { load(); }, []);
  // Every change is a function of the plan, so it can be applied again to a newer plan that someone
  // else saved in the meantime (the server refuses an old base with timetable_changed).
  const save = async (change, { setup = false } = {}) => {
    const put = async (from, at) => {
      const next = normalizeTimetable(change(from));
      setTt(next);
      const r = await app.server.saveTimetable(next, at);
      setBase(r?.updatedAt ?? null); setMeta({ by: app.state.profile.name });
    };
    try { await put(tt, base); }
    catch (e) {
      if (e?.code === 'timetable_changed') {
        try {
          const fresh = await app.server.getTimetable();
          if (setup && fresh) { setTt(normalizeTimetable(fresh)); setBase(fresh.updatedAt); setMeta({ by: fresh.updatedBy }); app.toast('Der Stundenplan ist schon eingerichtet.'); return; }
          await put(fresh ? normalizeTimetable(fresh) : null, fresh?.updatedAt ?? null);
          app.toast('Jemand hat den Plan gerade geändert – deine Änderung ist mit drin.');
        } catch { app.toast('Nicht gespeichert. Versuch es gleich nochmal.'); load(); }
        return;
      }
      app.toast(SAVE_ERR[e?.code] || 'Nicht gespeichert. Bist du online?');
      if (e?.code === 'no_class') onGone?.(); else load();
    }
  };

  if (status === 'loading') return html`<p class="entry-meta">Lädt …</p>`;
  if (status !== 'ready') return html`<div class="empty"><h2>${status === 'offline' ? 'Keine Verbindung' : 'Stundenplan gerade nicht erreichbar'}</h2><p>${status === 'offline' ? 'Der Stundenplan braucht kurz Internet.' : 'Wer Paukbar betreut: supabase/klasse.sql nochmal ausführen.'}</p><button class="btn line" onClick=${load}>Nochmal versuchen</button></div>`;
  if (!tt) return html`<${TimetableSetup} onDone=${t => { setEdit(true); save(() => t, { setup: true }); }} today=${app.today} />`;

  const cells = tt.cells[shown] || {};
  const todayIdx = weekend ? -1 : (new Date(`${app.today}T12:00:00`).getDay() + 6) % 7;
  const openCell = (d, p) => app.openSheet(() => html`<${CellSheet} cell=${cells[cellKey(d, p)]} label=${`${DAYS[d]}, ${p + 1}. Stunde`}
    onSave=${c => { app.closeSheet(); const w = shown; save(t => { const next = structuredClone(t || emptyTimetable()); next.cells[w] = next.cells[w] || {}; if (c) next.cells[w][cellKey(d, p)] = c; else delete next.cells[w][cellKey(d, p)]; return next; }); }} />`);
  const setPeriods = n => save(t => ({ ...t, periods: Array.from({ length: n }, (_, i) => t.periods[i] || DEFAULT_PERIODS[i] || { ...t.periods.at(-1) }) }));
  const swapAB = () => { setWeek(null); save(t => (t.mode === 'ab' ? { ...t, anchor: addDays(t.anchor || weekOf(ref)[0], 7) } : t)); app.toast('A- und B-Woche getauscht'); };
  const switchMode = () => app.openSheet(() => html`<${Confirm} title=${tt.mode === 'ab' ? 'Auf „jede Woche gleich“ umstellen?' : 'Auf A- und B-Woche umstellen?'}
    text=${tt.mode === 'ab' ? 'Der Plan der A-Woche bleibt, die B-Woche wird gelöscht.' : 'Der jetzige Plan wird die A-Woche. Diese Woche zählt als A-Woche.'} yes="Umstellen"
    onYes=${() => { app.closeSheet(); setWeek(null); save(t => (t.mode === 'ab' ? { ...t, mode: 'normal', anchor: null, cells: { A: t.cells.A } } : { ...t, mode: 'ab', anchor: weekOf(ref)[0], cells: { A: t.cells.A, B: {} } })); }} onClose=${app.closeSheet} />`);

  return html`<div class="tt">
    <div class="tt-top">
      ${tt.mode === 'ab' ? html`<div class="seg small" role="group" aria-label="Woche">${['A', 'B'].map(w => html`<button aria-pressed=${shown === w} onClick=${() => setWeek(w)}>${w}-Woche${w === thisWeek ? html` <small>${weekend ? 'ab Mo' : 'jetzt'}</small>` : ''}</button>`)}</div>` : html`<span class="entry-meta">Jede Woche gleich</span>`}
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
      ${tt.mode === 'ab' && html`<button class="btn small ghost" onClick=${swapAB}>A und B tauschen</button>`}
      <button class="linkish" onClick=${switchMode}>${tt.mode === 'ab' ? 'Auf „jede Woche gleich“ umstellen' : 'Auf A- und B-Woche umstellen'}</button>
    </div>`}
    <p class="entry-meta" style="margin-top:10px">${edit ? 'Tippe auf eine Stunde zum Eintragen. ' : ''}${meta.by ? `Zuletzt geändert von ${meta.by}. ` : ''}Alle in der Klasse können den Plan ändern.</p>
  </div>`;
}

function TimetableSetup({ onDone, today }) {
  const [ab, setAb] = useState(false);
  const ref = schoolDay(today);
  const monday = weekOf(ref)[0];
  if (ab) return html`<div class="card tt-setup"><h2>${ref === today ? 'Welche Woche ist diese Woche?' : 'Welche Woche ist ab Montag?'}</h2><p class="entry-meta" style="margin-bottom:12px">Danach wechselt die App jeden Montag automatisch.</p>
    <div class="choice-grid"><button class="choice" onClick=${() => onDone(emptyTimetable('ab', monday))}><span>A-Woche</span></button>
      <button class="choice" onClick=${() => onDone(emptyTimetable('ab', addDays(monday, -7)))}><span>B-Woche</span></button></div>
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
