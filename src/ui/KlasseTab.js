import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Confirm } from './Sheet.js';
import { Mascot } from './Mascot.js';
import { plannerSubjects, plannerSubject, getTopic } from '../content/catalog.js';
import { formatDE, monthGrid, addDays, toDate, MONTHS_LONG } from '../logic/dates.js';
import * as A from '../state/actions.js';
import { Avatar } from './Avatar.js';
import { TimetableView } from './Timetable.js';
import { IconBack } from './icons.js';
import { titleOf } from '../logic/pass.js';

const KIND = { exam: 'Klausur', homework: 'Hausaufgabe', event: 'Termin' };
const HEX = /^#[0-9a-f]{6}$/i;
const sameDate = (copy, e) => copy.date === e.date && copy.title === e.title && (copy.time || '') === (e.time || '');

// My ticked planner dates are the truth for "my" class dates: share what is missing or changed,
// remove what I deleted or unticked (e.g. while offline). Returns true when something changed.
async function reconcile(app, entries) {
  const s = app.getState();
  const local = s.planner.entries.filter(e => e.shared && !e.fromClass);
  const mine = entries.filter(e => e.mine);
  const jobs = [];
  for (const l of local) {
    const r = mine.find(m => m.ref === l.id);
    if (!r || !sameDate(l, r) || r.kind !== l.kind || (r.topicIds || []).join() !== (l.topicIds || []).join()) jobs.push(app.server.shareEntry(l, plannerSubject(s, l.subjectId)));
  }
  for (const r of mine) if (!local.some(l => l.id === r.ref)) jobs.push(app.server.unshareEntry(r.ref));
  await Promise.allSettled(jobs);
  return jobs.length > 0;
}

// The "Klasse" tab. Website: the class lives on the server (join once with a short code).
// Claude version (no server): the code-based class as before.
const JOIN_ERRORS = {
  bad_code: 'Diesen Code gibt es nicht. Prüf die Schreibweise, z. B. FOW12-7KQ.',
  already_in_class: 'Du bist schon in einer Klasse. Verlass sie zuerst.',
  too_many_attempts: 'Zu viele falsche Codes. Warte 10 Minuten und versuch es dann nochmal.',
  offline: 'Keine Verbindung. Versuch es gleich nochmal.',
};

export function KlasseTab() {
  const app = useApp();
  if (!app.server) return html`<${KlasseLocal} />`;
  return html`<${KlasseServer} />`;
}

function KlasseLocal() {
  const app = useApp();
  return html`<div class="page">
    <div class="subject-head" style="margin-top:14px"><h2 style="font:700 24px/1.15 var(--display)">Klasse</h2></div>
    <div class="card"><h2>Klasse per Code</h2>
      <p style="margin-bottom:12px">Teile Termine und die Wochen-Rangliste mit einem Code, den ihr euch gegenseitig schickt.</p>
      <button class="btn primary block" onClick=${app.openKlasse}>Klasse per Code öffnen</button>
    </div>
  </div>`;
}

const RESULT = { win: 'Gewonnen gegen', loss: 'Verloren gegen', tie: 'Unentschieden gegen' };
function DuelsCard({ duels }) {
  const app = useApp();
  const online = app.classLive?.online || [];
  const open = duels?.open || [];
  const recent = duels?.recent || [];
  return html`<div class="card duel-card"><h2>Quiz-Duelle</h2>
    <p class="entry-meta" style="margin-bottom:12px">Live gegen deine Klasse: gleiche Fragen, gleiche Zeit – wer ist schneller richtig?</p>
    <button class="btn primary block" onClick=${() => app.openDuel({})}>Neues Duell</button>
    <h3 class="duel-sub">Online jetzt</h3>
    ${online.length ? online.map(p => html`<div class="online-row"><span class="av-online"><${Avatar} look=${p.look} size=${34} /><i class="dot" aria-hidden="true"></i></span><b>${p.name}</b><button class="btn small line" onClick=${() => app.openDuel({ opponent: p })}>Duell</button></div>`)
      : html`<p class="entry-meta">Gerade ist niemand sonst online. Starte ein Duell und teile den Link.</p>`}
    ${open.length > 0 && html`<h3 class="duel-sub">Offene Duelle</h3>
      ${open.map(d => html`<div class="online-row"><span class="duel-ico" aria-hidden="true">⚔️</span><span class="ce-body"><b>${d.hostName}</b><span class="entry-meta">${[d.settings?.label, d.settings?.count && `${d.settings.count} Fragen`].filter(Boolean).join(' · ')}</span></span><button class="btn small marker" onClick=${() => app.openDuel({ join: d.id })}>Mitmachen</button></div>`)}`}
    ${recent.length > 0 && html`<h3 class="duel-sub">Letzte Ergebnisse</h3>
      ${recent.map(r => html`<div class=${`duel-recent ${r.result}`}><span>${RESULT[r.result] || 'Gegen'} ${r.opponent}</span><b>${r.mine} : ${r.theirs}</b></div>`)}`}
  </div>`;
}

// Month view with dots on days that have shared dates, then all upcoming shared dates.
function ClassCalendar({ entries, row }) {
  const app = useApp();
  const [sel, setSel] = useState(app.today);
  const grid = monthGrid(sel);
  const d = toDate(sel);
  const inMonth = k => toDate(k).getMonth() === d.getMonth();
  const has = new Set(entries.map(e => e.date));
  const list = entries.filter(e => e.date >= app.today).sort((a, b) => a.date.localeCompare(b.date));
  return html`<div class="card"><h2>Kalender der Klasse</h2>
    <div class="cal-nav"><button class="icon-btn" aria-label="Vorheriger Monat" onClick=${() => setSel(addDays(grid[0][0], -1))}><${IconBack} /></button>
      <b>${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}</b>
      <button class="icon-btn flip" aria-label="Nächster Monat" onClick=${() => setSel(addDays(grid.at(-1)[6], 1))}><${IconBack} /></button></div>
    <div class="cal-grid">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(w => html`<span class="cal-wd">${w}</span>`)}
      ${grid.flat().map(k => html`<span class=${`cal-day ${inMonth(k) ? '' : 'out'} ${k === app.today ? 'today' : ''} ${has.has(k) ? 'has' : ''}`} data-date=${k}>${toDate(k).getDate()}</span>`)}</div>
    <h3 class="duel-sub">Nächste Termine</h3>
    ${list.length ? list.map(row) : html`<p class="entry-meta">Noch keine geteilten Termine. Setz im Planer bei einer Klausur oder Hausaufgabe den Haken „Mit der Klasse teilen“.</p>`}
  </div>`;
}

function KlasseServer() {
  const app = useApp();
  const { server, state } = app;
  const [data, setData] = useState({ status: 'loading' });
  const [name, setName] = useState(state.klasse?.name || '');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [part, setPart] = useState('duelle');

  const load = async () => {
    setData(d => ({ ...d, status: d.status === 'ready' ? 'ready' : 'loading' }));
    try {
      const overview = await server.classOverview();
      let entries = overview ? await server.listClassEntries() : [];
      if (overview && await reconcile(app, entries)) entries = await server.listClassEntries();
      const duels = overview ? await server.classDuels().catch(() => null) : null;
      setData({ status: 'ready', overview, entries, duels });
    } catch (e) { setData({ status: e?.code === 'offline' ? 'offline' : 'error' }); }
  };
  // Load on open and again whenever a duel (or another window) was closed.
  // …and when switching to a part that shows class data (fresh dates, ranking, duels).
  useEffect(() => { if (!app.overlay && part !== 'stundenplan') load(); }, [!!app.overlay, part]);

  const act = async fn => {
    setBusy(true); setErr('');
    try { await fn(); await load(); app.classLive?.refresh(); }
    catch (e) { setErr(JOIN_ERRORS[e?.code] || 'Das hat nicht geklappt. Versuch es gleich nochmal.'); }
    setBusy(false);
  };
  const invite = async c => {
    const text = `Komm in unsere Paukbar-Klasse „${c.name}“! Öffne paukbarapp.github.io, tipp unten auf „Klasse“ und gib den Code ${c.code} ein.`;
    try { await navigator.clipboard.writeText(text); app.toast('Einladung kopiert – füg sie in eure WhatsApp-Gruppe ein'); }
    catch { app.toast(`Code: ${c.code}`); }
  };
  // Someone else's date into my own planner (custom subjects come along with name and colour).
  const take = e => {
    let s = app.getState();
    let subjectId = e.subjectId;
    if (!plannerSubjects(s).some(x => x.id === subjectId)) {
      const same = e.subjectName && s.planner.customSubjects.find(c => c.name.toLowerCase() === e.subjectName.toLowerCase());
      if (same) subjectId = same.id;
      else if (e.subjectName) { s = A.addCustomSubject(s, e.subjectName, HEX.test(e.subjectColor || '') ? e.subjectColor : '#868e96'); subjectId = s.planner.customSubjects.at(-1).id; }
      else subjectId = plannerSubjects(s)[0]?.id;
    }
    s = A.addEntry(s, { kind: e.kind, subjectId, title: e.title, date: e.date, time: e.time || '', topicIds: e.kind === 'exam' ? (e.topicIds || []).filter(id => getTopic(id)) : [], fromClass: true, classRef: e.id });
    app.dispatch(A.replaceState, s);
    app.toast('In deinem Planer');
  };
  const refresh = (copy, e) => {
    app.dispatch(A.updateEntry, copy.id, { date: e.date, title: e.title, time: e.time || '' });
    app.toast('Termin aktualisiert');
  };
  const leave = () => app.openSheet(() => html`<${Confirm} title="Klasse verlassen?" text="Deine geteilten Termine verschwinden aus der Klasse. Mit dem Code kannst du jederzeit wieder beitreten." yes="Ja, verlassen" onYes=${() => { app.closeSheet(); act(() => server.leaveClass()); }} onClose=${app.closeSheet} />`);

  const head = html`<div class="subject-head" style="margin-top:14px"><h2 style="font:700 24px/1.15 var(--display)">Klasse</h2></div>`;
  if (data.status === 'loading') return html`<div class="page">${head}<p class="entry-meta">Lädt …</p></div>`;
  if (data.status === 'error') return html`<div class="page">${head}
    <div class="empty"><${Mascot} mood="encourage" /><h2>Die Klasse ist auf dem Server noch nicht eingerichtet</h2><p>Oder der Server hatte gerade einen Fehler. Wer Paukbar betreut: supabase/klasse.sql im SQL-Editor ausführen.</p>
    <button class="btn line" onClick=${load}>Nochmal versuchen</button></div></div>`;
  if (data.status === 'offline') return html`<div class="page">${head}
    <div class="empty"><${Mascot} mood="encourage" /><h2>Keine Verbindung – Klasse gerade nicht erreichbar</h2><p>Lernen und Planer gehen trotzdem. Die Klasse braucht kurz Internet.</p>
    <button class="btn line" onClick=${load}>Nochmal versuchen</button></div></div>`;

  const o = data.overview;
  if (!o) return html`<div class="page">${head}
    <p class="lead-muted">Mit einer Klasse seht ihr eure Wochen-Rangliste und teilt Klausuren und Hausaufgaben. Noten und Fehler bleiben privat.</p>
    <div class="card"><h2>Mit Code beitreten</h2>
      <div class="field"><label for="k-code">Klassen-Code</label><input id="k-code" autocomplete="off" autocapitalize="characters" placeholder="z. B. FOW12-7KQ" value=${code} onInput=${e => setCode(e.target.value)} /></div>
      <button class="btn primary block" disabled=${busy || !code.trim()} onClick=${() => act(() => server.joinClass(code))}>Beitreten</button>
    </div>
    <div class="card"><h2>Klasse gründen</h2>
      <p class="entry-meta" style="margin-bottom:10px">Noch niemand aus deiner Klasse dabei? Gründe sie und schick den Code weiter.</p>
      <div class="field"><label for="k-name">Name der Klasse</label><input id="k-name" maxlength="40" placeholder="z. B. FOW12" value=${name} onInput=${e => setName(e.target.value)} /></div>
      <button class="btn line block" disabled=${busy || !name.trim()} onClick=${() => act(() => server.createClass(name.trim()))}>Klasse gründen</button>
    </div>
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
  </div>`;

  const entryRow = e => html`<div class="class-entry">
    <span class="pill">${KIND[e.kind] || 'Termin'}</span>
    <div class="ce-body"><b>${e.title}</b><span class="entry-meta">${formatDE(e.date)}${e.time ? ` · ${e.time} Uhr` : ''}${e.subjectName ? ` · ${e.subjectName}` : ''}</span></div>
    ${(() => {
      if (e.mine) return html`<span class="entry-meta">von dir</span>`;
      const copy = state.planner.entries.find(x => x.classRef === e.id);
      if (!copy) return html`<button class="btn small line" onClick=${() => take(e)}>In meinen Planer</button>`;
      if (!sameDate(copy, e)) return html`<button class="btn small marker" onClick=${() => refresh(copy, e)}>Aktualisieren</button>`;
      return html`<span class="entry-meta ok-text">Im Planer ✓</span>`;
    })()}
  </div>`;
  const parts = [['duelle', 'Duelle'], ['rangliste', 'Rangliste'], ['stundenplan', 'Stundenplan'], ['kalender', 'Kalender']];
  return html`<div class="page">
    <div class="card class-head compact">
      <div><h2>${o.class.name}</h2><p class="entry-meta">${o.members.length} ${o.members.length === 1 ? 'Mitglied' : 'Mitglieder'} · Code <span class="class-code">${o.class.code}</span></p></div>
      <button class="btn small primary" onClick=${() => invite(o.class)}>Einladen</button>
    </div>
    <div class="seg klasse-seg" role="group" aria-label="Klassen-Bereiche">${parts.map(([k, l]) => html`<button aria-pressed=${part === k} onClick=${() => setPart(k)}>${l}</button>`)}</div>
    ${part === 'duelle' && html`<${DuelsCard} duels=${data.duels} />`}
    ${part === 'rangliste' && html`<div class="card"><h2>Rangliste dieser Woche</h2>
      ${o.members.map((m, i) => html`<div class=${`rank-row ${m.me ? 'me' : ''}`}><span class="rank-n">${i + 1}</span><span class="rank-who"><${Avatar} look=${m.look} size=${30} /><span class="rank-name"><b>${m.name}${m.me ? ' (du)' : ''}</b>${m.look?.title && titleOf(m.look.title) ? html`<small class="look-title">${titleOf(m.look.title)}</small>` : ''}</span></span><span>${m.weekXp} XP${m.weekWins ? html`<small> · ${m.weekWins} ${m.weekWins === 1 ? 'Sieg' : 'Siege'}</small>` : ''}</span></div>`)}
      <p class="entry-meta" style="margin-top:8px">XP und Duell-Siege von Montag bis heute. Mehr sieht niemand – Noten und Fehler bleiben privat.</p>
    </div>
    <button class="btn ghost block" style="margin-top:6px" onClick=${leave}>Klasse verlassen</button>`}
    ${part === 'stundenplan' && html`<${TimetableView} onGone=${load} />`}
    ${part === 'kalender' && html`<${ClassCalendar} entries=${data.entries || []} row=${entryRow} />`}
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
  </div>`;
}
