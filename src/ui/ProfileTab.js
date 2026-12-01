import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { Sheet, Confirm } from './Sheet.js';
import { ProfileFields, DegreeFields, SubjectPicker } from './Onboarding.js';
import { Countdown } from './LearnTab.js';
import { subjectsForProfile, TRACK_LABEL } from '../content/catalog.js';
import { currentStreak } from '../logic/streak.js';
import { exportBackup, importBackup } from '../state/backup.js';
import { saveBlob } from '../logic/sheetImage.js';
import * as A from '../state/actions.js';
import { PREMIUM_ENABLED } from '../config.js';
import { SupportCard } from './Feedback.js';
import { BadgesCard, WeekCard, GradesSheet } from './ProfileExtras.js';
import { LearnCalendar } from './Insights.js';
import { forgetPhone } from './Login.js';
import { AdminView } from './Admin.js';

function EditProfile() {
  const app = useApp();
  const [p, setP] = useState(app.state.profile);
  const set = patch => setP(prev => ({ ...prev, ...patch }));
  const toggle = id => set({ subjects: p.subjects.includes(id) ? p.subjects.filter(x => x !== id) : [...p.subjects, id] });
  const save = () => { app.dispatch(A.updateProfile, p); app.closeSheet(); app.toast('Gespeichert'); };
  return html`<${Sheet} onClose=${app.closeSheet} label="Profil bearbeiten">
    <h2>Profil bearbeiten</h2>
    <${ProfileFields} p=${p} set=${set} />
    <${DegreeFields} p=${p} set=${set} />
    <div class="field"><label for="f-exam2">Datum deiner Abschlussprüfung</label><input id="f-exam2" type="date" value=${p.examDate} onInput=${e => set({ examDate: e.target.value })} /></div>
    <p style="font-weight:700;margin-bottom:8px">Fächer</p>
    <${SubjectPicker} selected=${p.subjects} onToggle=${toggle} />
    <div class="sheet-actions"><button class="btn primary block" disabled=${!p.name.trim() || !p.degree || !p.track || !p.subjects.length} onClick=${save}>Speichern</button></div>
  <//>`;
}

const SYNC_TEXT = { ok: 'Gespeichert ✓', saving: 'Speichert …', offline: 'Offline – wird später gespeichert' };

// Website with accounts: who is signed in, newsletter consent, sign out, delete everything.
function AccountCard() {
  const app = useApp();
  const { server, account, store } = app;
  const local = (() => { try { return window.localStorage; } catch { return null; } })();
  const leave = () => { store.forget(); forgetPhone(local); location.reload(); };
  const reallySignOut = async () => { await server.signOut(); leave(); };
  const signOut = async () => {
    await store.flush();
    if (store.syncStatus === 'ok') return reallySignOut();
    app.openSheet(() => html`<${Confirm} title="Noch nicht gespeichert" text="Dein letzter Stand ist noch nicht in deinem Konto (keine Verbindung). Wenn du dich jetzt abmeldest, geht er verloren. Besser: kurz online gehen und warten, bis “Gespeichert ✓” dasteht." yes="Trotzdem abmelden" onYes=${reallySignOut} onClose=${app.closeSheet} />`);
  };
  const remove = async () => {
    // No closeSheet() here: it steps back in the browser history, which races the reload.
    try { await server.deleteAccount(); leave(); }
    catch { app.closeSheet(); app.toast('Löschen hat nicht geklappt. Bist du online?'); }
  };
  const toggleNews = async on => {
    try { await server.setNewsletter(on); app.setAccount({ ...account, newsletter: on }); app.toast(on ? 'News per Mail an' : 'News per Mail aus'); }
    catch { app.toast('Nicht gespeichert. Bist du online?'); }
  };
  return html`<div class="card account-card"><h2>Konto</h2>
    <p>Angemeldet als <b>${account.email}</b></p>
    <p class="entry-meta" style="margin:2px 0 12px">${SYNC_TEXT[app.syncStatus] || SYNC_TEXT.ok} · dein Stand ist auf allen Geräten gleich</p>
    <label class="share-check"><input type="checkbox" checked=${!!account.newsletter} onChange=${e => toggleNews(e.target.checked)} /><span>News per Mail (neue Funktionen, Unterstützung)</span></label>
    <div class="sheet-actions" style="margin-top:0">
      <button class="btn line block" onClick=${signOut}>Abmelden</button>
      <button class="btn ghost block" onClick=${() => app.openSheet(() => html`<${Confirm} title="Konto löschen?" text="Dein Konto, dein Lernstand und deine geteilten Zettel werden endgültig gelöscht. Das kann man nicht rückgängig machen." yes="Ja, endgültig löschen" onYes=${remove} onClose=${app.closeSheet} />`)}>Konto löschen</button>
    </div>
    <button class="linkish" style="margin-top:10px" onClick=${app.openPrivacy}>Datenschutz</button>
  </div>`;
}

function InstallTip() {
  const framed = typeof window !== 'undefined' && window.top !== window;
  const standalone = typeof matchMedia === 'function' && (matchMedia('(display-mode: standalone)').matches || navigator.standalone);
  if (framed || standalone) return null;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  return html`<div class="card install-tip"><h2>Paukbar als App</h2>
    <p>Leg Paukbar auf deinen Home-Bildschirm: Dann öffnet sie sich wie eine echte App im Vollbild – und dein Fortschritt bleibt sicher gespeichert.</p>
    ${ios
      ? html`<ol><li>Unten in Safari auf <b>Teilen</b> (Quadrat mit Pfeil) tippen</li><li><b>„Zum Home-Bildschirm“</b> wählen</li><li><b>Hinzufügen</b> tippen</li></ol>`
      : html`<ol><li>Oben rechts im Browser auf <b>⋮</b> tippen</li><li><b>„App installieren“</b> oder <b>„Zum Home-Bildschirm“</b> wählen</li></ol>`}
  </div>`;
}

export function ProfileTab() {
  const app = useApp();
  const { state, today, store, caps } = app;
  const p = state.profile;
  const streak = currentStreak(state.activeDays, today);
  const subjects = subjectsForProfile(p).filter(s => s.topics.length);
  const backup = async () => {
    try {
      const name = 'paukbar-sicherung.json';
      const blob = new Blob([exportBackup(app.getState())], { type: 'application/json' });
      const file = typeof File === 'function' ? new File([blob], name, { type: 'application/json' }) : null;
      // Home-screen app on iPhone: the share sheet ("In Dateien sichern") is the reliable way.
      if (!caps.downloads && navigator.standalone && file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Paukbar-Sicherung' });
      else await saveBlob(blob, name, caps.downloads);
      app.toast('Sicherung gespeichert');
    } catch { app.toast('Sicherung wurde nicht gespeichert'); }
  };
  const restore = async e => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { app.dispatch(A.replaceState, importBackup(await f.text())); app.toast('Wiederhergestellt'); }
    catch { app.toast('Das ist keine Paukbar-Sicherung'); }
  };
  return html`<div class="page">
    <div class="profile-top">
      <div class="avatar"><${Mascot} mood="happy" /></div>
      <div><h1>${p.name}</h1><p>${[p.school, p.grade ? `Klasse ${p.grade}` : '', p.degree ? `${p.degree === 'abi' ? 'Abi' : 'Fachabi'} ${TRACK_LABEL[p.track] || ''}` : ''].filter(Boolean).join(' · ')}</p>
        ${PREMIUM_ENABLED && state.premium && html`<span class="pill" style="background:var(--marker);color:var(--marker-ink);margin-top:6px">Premium aktiv</span>`}</div>
    </div>
    <div class="stat-grid">
      <div class="stat-box"><b>${streak}</b><span>Tage Serie</span></div>
      <div class="stat-box"><b>${state.xp}</b><span>XP</span></div>
      <div class="stat-box"><b>${Object.values(state.progress).filter(x => x.passed).length}</b><span>Stationen</span></div>
    </div>
    <div class="card"><h2>Countdown</h2><${Countdown} /></div>
    ${app.server && app.account && html`<${AccountCard} />`}
    <${InstallTip} />
    <${WeekCard} />
    <${LearnCalendar} />
    <${BadgesCard} />
    ${subjects.length > 0 && html`<div class="card"><h2>Fortschritt</h2>
      ${subjects.map(s => { const d = s.topics.filter(t => state.progress[t.id]?.passed).length; return html`<div class="prog-row" style=${`--c:${s.color}`}><span>${s.short}</span><div class="bar"><i style=${`width:${(d / s.topics.length) * 100}%`}></i></div><span>${d}/${s.topics.length}</span></div>`; })}
    </div>`}
    ${store.mode !== 'db' && store.mode !== 'cloud' && html`<div class="card"><h2>Speichern</h2>
      <p style="margin-bottom:12px">Dein Fortschritt wird nur auf diesem Gerät gespeichert. Sichere ihn ab und zu (z. B. in „Dateien“), damit nichts verloren geht – vor allem, bevor du die App löschst.</p>
      <div class="sheet-actions" style="margin-top:0">
        <button class="btn line block" onClick=${backup}>Fortschritt sichern</button>
        <label class="btn ghost block">Wiederherstellen<input type="file" accept="application/json,.json" data-restore hidden onChange=${restore} /></label>
      </div></div>`}
    <div class="card">
      <button class="list-btn" onClick=${() => app.openSheet(() => html`<${EditProfile} />`)}>Profil bearbeiten<span>Name, Schule, Fächer, Datum</span></button>
      <button class="list-btn" onClick=${app.openKlasse}>Meine Klasse<span>${state.klasse?.name || 'Code teilen'}</span></button>
      <button class="list-btn" onClick=${() => app.openSheet(() => html`<${GradesSheet} />`)}>Notenrechner<span>Schnitt & Verlauf</span></button>
      <button class="list-btn" onClick=${() => { app.dispatch(A.restartTour); app.goTab('learn'); }}>App-Tour ansehen<span>30 Sekunden</span></button>
      ${app.server && app.account?.isAdmin && html`<button class="list-btn" onClick=${() => app.openOverlay({ render: () => html`<${AdminView} key="admin" />` })}>Admin<span>Zahlen, Freigaben, Newsletter</span></button>`}
      ${PREMIUM_ENABLED && (state.premium
        ? html`<button class="list-btn" onClick=${() => { app.dispatch(A.setPremium, false); app.toast('Premium beendet (Test)'); }}>Premium beenden (Test)<span>4,99 € / Monat</span></button>`
        : html`<button class="list-btn" onClick=${() => app.openPaywall('profile')}>Premium holen<span>4,99 € / Monat</span></button>`)}
      <button class="list-btn" onClick=${() => app.openSheet(() => html`<${Confirm} title="Fortschritt zurücksetzen?" text="XP, Lernserie und geschaffte Stationen werden gelöscht. Profil und Käufe bleiben." yes="Ja, zurücksetzen" onYes=${() => { app.dispatch(A.resetProgress); app.closeSheet(); app.toast('Zurückgesetzt'); }} onClose=${app.closeSheet} />`)}>Fortschritt zurücksetzen<span></span></button>
    </div>
    <${SupportCard} />
    <p class="disclaimer">Paukbar ist ein Prototyp und gratis. Lerninhalte ohne Gewähr.</p>
  </div>`;
}
