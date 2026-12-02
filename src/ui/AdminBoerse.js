import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet, Confirm } from './Sheet.js';
import { EntryCard } from './Boerse.js';
import { EntryViewer } from './BoerseViewer.js';
import { CohortPick } from './BoerseUpload.js';
import { REJECT_REASONS, LIMITS, formatBytes } from '../logic/boerse.js';

const TABS = [['pending', 'Ausstehend'], ['recheck', 'Erneut prüfen'], ['rejected', 'Abgelehnt'], ['trash', 'Papierkorb']];
const MODES = [['aus', 'Alle sofort zeigen'], ['erste', 'Die ersten Uploads einer Person prüfen'], ['alle', 'Alles vorher prüfen']];

// Reject / remove: a reason is required (the owner sees it when rejected; it is logged).
function ReasonSheet({ title, yes, onYes }) {
  const app = useApp();
  const [pick, setPick] = useState('');
  const [own, setOwn] = useState('');
  const reason = pick === 'own' ? own.trim() : pick;
  return html`<${Sheet} onClose=${app.closeSheet} label=${title}>
    <h2>${title}</h2>
    <p class="sub">Grund (Pflicht). Er steht im Protokoll${title === 'Ablehnen' ? ' und die Person sieht ihn' : ''}.</p>
    <div class="report-list" role="radiogroup" aria-label="Grund">
      ${REJECT_REASONS.map(r => html`<label><input type="radio" name="why" checked=${pick === r} onChange=${() => setPick(r)} />${r}</label>`)}
      <label><input type="radio" name="why" checked=${pick === 'own'} onChange=${() => setPick('own')} />Eigener Grund</label>
    </div>
    ${pick === 'own' && html`<div class="field"><label for="why-own">Grund</label><input id="why-own" maxlength=${LIMITS.reason} value=${own} onInput=${e => setOwn(e.target.value)} /></div>`}
    <div class="sheet-actions"><button class="btn primary block" disabled=${!reason} onClick=${() => onYes(reason)}>${yes}</button></div>
  <//>`;
}

function CohortSheet({ entry, onSave }) {
  const app = useApp();
  const [value, setValue] = useState([...entry.cohorts]);
  return html`<${Sheet} onClose=${app.closeSheet} label="Klassen ändern">
    <h2>Klassen ändern</h2>
    <p class="sub">„${entry.title}“ – die Klassen ordnen nur ein, sie ändern nicht, wer es sehen kann.</p>
    <${CohortPick} value=${value} onChange=${setValue} />
    <div class="sheet-actions"><button class="btn primary block" onClick=${() => onSave(value)}>Speichern</button></div>
  <//>`;
}

// Moderation of the Börse (Profil → Admin): queues, decisions with reasons, classes, settings, storage.
export function AdminBoerse({ rev = 0 }) {
  const app = useApp();
  const { server } = app;
  const [tab, setTab] = useState('pending');
  const [queues, setQueues] = useState(null);
  const [mod, setMod] = useState(null);
  const [storage, setStorage] = useState(null);
  const [err, setErr] = useState('');
  const load = async () => {
    try {
      const [pending, recheck, rejected, trash, m, st] = await Promise.all([...TABS.map(([k]) => server.adminQueue(k)), server.adminModeration(), server.adminStorage()]);
      setQueues({ pending, recheck, rejected, trash }); setMod(m); setStorage(st); setErr('');
      app.setAdminOpen?.(pending.length + recheck.length);
    } catch (e) { setErr(e?.code === 'forbidden' ? 'Nur für Admins.' : 'Die Moderation konnte nicht geladen werden. Bist du online?'); }
  };
  useEffect(() => { load(); }, [rev]);
  const act = async (fn, done) => {
    try { await fn(); if (done) app.toast(done); } catch (e) { app.toast(e?.code === 'reason_required' ? 'Bitte einen Grund angeben.' : 'Hat nicht geklappt. Bist du online?'); }
    await load();
  };
  const reason = (title, yes, fn, done) => app.openSheet(() => html`<${ReasonSheet} title=${title} yes=${yes} onYes=${why => { app.closeSheet(); act(() => fn(why), done); }} />`);
  const confirm = (title, text, yes, fn, done) => app.openSheet(() => html`<${Confirm} title=${title} text=${text} yes=${yes} onYes=${() => { app.closeSheet(); act(fn, done); }} onClose=${app.closeSheet} />`);
  const moderate = (e, action, why = '') => server.adminModerate(e.id, action, why);
  const buttons = e => {
    const approve = label => html`<button class="btn small primary" onClick=${() => act(() => moderate(e, 'approve'), label === 'Freigeben' ? 'Freigegeben' : 'Wieder sichtbar')}>${label}</button>`;
    const reject = html`<button class="btn small line" onClick=${() => reason('Ablehnen', 'Ablehnen', why => moderate(e, 'reject', why), 'Abgelehnt')}>Ablehnen</button>`;
    const remove = html`<button class="btn small ghost" onClick=${() => reason('Entfernen', 'Entfernen', why => moderate(e, 'remove', why), e.legacy ? 'Endgültig gelöscht' : 'In den Papierkorb')}>Entfernen</button>`;
    const classes = html`<button class="btn small ghost" onClick=${() => app.openSheet(() => html`<${CohortSheet} entry=${e} onSave=${v => { app.closeSheet(); act(() => server.adminSetCohorts(e.id, v), 'Klassen geändert'); }} />`)}>Klassen</button>`;
    const ban = html`<button class="btn small ghost" onClick=${() => confirm('Person sperren?', 'Wer gesperrt ist, kann nichts mehr teilen. Lernen geht weiter.', 'Sperren', () => server.adminBan(e.ownerId, true), 'Gesperrt')}>Sperren</button>`;
    if (tab === 'pending') return [approve('Freigeben'), reject, classes, ban];
    if (tab === 'recheck') return [approve('Wieder zeigen'), reject, remove, ban];
    if (tab === 'rejected') return [approve('Freigeben'), remove];
    return [
      html`<button class="btn small primary" onClick=${() => act(() => moderate(e, 'restore'), 'Wiederhergestellt')}>Wiederherstellen</button>`,
      html`<button class="btn small ghost" onClick=${() => confirm('Endgültig löschen?', `„${e.title}“ und die Dateien werden gelöscht. Das kann nicht rückgängig gemacht werden.`, 'Ja, löschen', () => moderate(e, 'purge'), 'Endgültig gelöscht')}>Endgültig löschen</button>`,
    ];
  };
  const open = e => app.openOverlay({ render: () => html`<${EntryViewer} entry=${e} moderation key=${`aev-${e.id}`} />` });
  const [modePick, setModePick] = useState(null);
  const [firstN, setFirstN] = useState(null);
  const mode = modePick ?? mod?.mode ?? 'erste';
  const n = firstN ?? mod?.firstN ?? 2;
  const saveMod = () => act(() => server.adminSetModeration(mode, Math.max(1, Math.min(20, Number(n) || 2))), 'Moderation gespeichert');
  const emptyTrash = () => app.openSheet(() => html`<${Confirm} title="Papierkorb leeren?" text="Alle Einträge im Papierkorb werden mit ihren Dateien endgültig gelöscht." yes="Ja, leeren" onYes=${async () => {
    app.closeSheet();
    try { const k = await server.adminEmptyTrash(); app.toast(`${k} ${k === 1 ? 'Eintrag' : 'Einträge'} endgültig gelöscht`); } catch { app.toast('Hat nicht geklappt. Bist du online?'); }
    load();
  }} onClose=${app.closeSheet} />`);
  const cleanup = async () => {
    try { const r = await server.adminCleanup(); app.toast(`Aufgeräumt: ${r.deleted} ${r.deleted === 1 ? 'Datei' : 'Dateien'} gelöscht`); }
    catch { app.toast('Aufräumen geht erst, wenn die Function „materials“ eingerichtet ist.'); }
  };

  const list = queues?.[tab] || [];
  return html`<div class="admin-boerse">
    <h2 class="admin-h">Börse prüfen</h2>
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <div class="seg small admin-tabs" role="group" aria-label="Moderation">${TABS.map(([k, l]) => html`<button aria-pressed=${tab === k} onClick=${() => setTab(k)}>${l}${queues?.[k]?.length ? html` <span class="pill">${queues[k].length}</span>` : ''}</button>`)}</div>
    ${queues && list.length === 0 && html`<p class="entry-meta">Nichts zu tun. 🎉</p>`}
    <div class="bgrid">${list.map(e => html`<${EntryCard} key=${e.id} e=${e} cls="acard" actions=${false} onOpen=${open}>
      <span class="entry-meta">von ${e.ownerName || 'Ohne Namen'}${e.reports ? ` · ${e.reports} ${e.reports === 1 ? 'Meldung' : 'Meldungen'}${e.reportReasons?.length ? `: ${[...new Set(e.reportReasons)].join(', ')}` : ''}` : ''}${e.rejectReason && tab === 'rejected' ? ` · Grund: ${e.rejectReason}` : ''}</span>
      <div class="acts">${buttons(e)}</div>
    <//>`)}</div>
    <div class="card admin-mod"><fieldset class="mod-pick"><legend>Neue Uploads</legend>
      ${MODES.map(([k, l]) => html`<label><input type="radio" name="mod" checked=${mode === k} onChange=${() => setModePick(k)} />${l}</label>`)}
      ${mode === 'erste' && html`<div class="field mod-n"><label for="mod-n">Wie viele?</label><input id="mod-n" type="number" min="1" max="20" value=${n} onInput=${e => setFirstN(e.target.value)} /></div>`}
    </fieldset>
    <button class="btn line block" onClick=${saveMod}>Einstellung speichern</button></div>
    <div class="card admin-store"><h2>Speicher</h2>
      <p class="entry-meta">${storage ? `Belegt: ${formatBytes(storage.totalBytes) || '0 KB'} · davon Papierkorb: ${formatBytes(storage.trashBytes) || '0 KB'}` : '–'}</p>
      <div class="acts"><button class="btn small line" onClick=${emptyTrash}>Papierkorb leeren</button><button class="btn small ghost" onClick=${cleanup}>Aufräumen jetzt</button></div>
      <p class="entry-meta">Aufräumen löscht Dateien von gelöschten Einträgen und abgebrochenen Uploads.</p>
    </div>
  </div>`;
}
