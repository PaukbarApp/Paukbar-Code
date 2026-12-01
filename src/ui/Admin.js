import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Confirm } from './Sheet.js';
import { IconX } from './icons.js';
import { getSubject, plannerSubject } from '../content/catalog.js';

// Admin area (owner only): aggregate numbers, moderation of the Materialbörse, newsletter list.
export function AdminView() {
  const app = useApp();
  const { server } = app;
  const [stats, setStats] = useState(null);
  const [notes, setNotes] = useState(null);
  const [err, setErr] = useState('');
  const load = async () => {
    try {
      const [s, n] = await Promise.all([server.adminStats(), server.adminPending()]);
      setStats(s); setNotes(n); setErr('');
    } catch (e) { setErr(e?.code === 'forbidden' ? 'Nur für Admins.' : 'Konnte nicht geladen werden. Bist du online?'); }
  };
  useEffect(() => { load(); }, []);
  const act = async (fn, done) => { try { await fn(); if (done) app.toast(done); await load(); } catch { app.toast('Hat nicht geklappt. Bist du online?'); } };
  const confirm = (title, text, yes, fn, done) => app.openSheet(() => html`<${Confirm} title=${title} text=${text} yes=${yes} onYes=${() => { app.closeSheet(); act(fn, done); }} onClose=${app.closeSheet} />`);
  const copyNewsletter = async () => {
    try {
      const list = await server.adminNewsletterList();
      await navigator.clipboard.writeText(list.join(', '));
      app.toast(`${list.length} ${list.length === 1 ? 'Adresse' : 'Adressen'} kopiert`);
    } catch { app.toast('Kopieren hat nicht geklappt.'); }
  };
  const group = status => (notes || []).filter(z => z.status === status);
  const card = z => html`<div class="acard bcard" style=${`--c:${plannerSubject(app.state, z.subjectId).color}`} key=${z.id}>
    <a class="bthumb" href=${z.imageUrl} target="_blank" rel="noopener" aria-label=${`Bild öffnen: ${z.title}`}><img src=${z.imageUrl} alt="" loading="lazy" /></a>
    <div class="binfo"><b>${z.title}</b><span class="entry-meta">${plannerSubject(app.state, z.subjectId).name}${z.reports ? ` · ${z.reports} ${z.reports === 1 ? 'Meldung' : 'Meldungen'}` : ''}</span>
      <div class="acts">
        ${z.status === 'pending'
          ? html`<button class="btn small primary" onClick=${() => act(() => server.adminSetStatus(z.id, 'visible'), 'Freigegeben')}>Freigeben</button>`
          : html`<button class="btn small line" onClick=${() => act(() => server.adminSetStatus(z.id, 'visible'), 'Wieder sichtbar')}>Wieder zeigen</button>`}
        <button class="btn small ghost" onClick=${() => confirm('Zettel löschen?', z.title, 'Ja, löschen', () => server.adminDelete(z.id), 'Gelöscht')}>Löschen</button>
        <button class="btn small ghost" onClick=${() => confirm('Person sperren?', 'Wer gesperrt ist, kann keine Zettel mehr teilen. Lernen geht weiter.', 'Sperren', () => server.adminBan(z.ownerId, true), 'Gesperrt')}>Sperren</button>
      </div></div>
  </div>`;

  return html`<div class="overlay" role="dialog" aria-label="Admin"><div class="overlay-inner admin">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>Admin</h1></div>
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <p class="entry-meta">Du siehst nur Gesamtzahlen. Lernstände und Noten einzelner Personen sind privat.</p>
    ${stats && html`<div class="card admin-stats"><h2>Zahlen</h2>
      <div class="stat-grid">
        <div class="stat-box"><b>${stats.users}</b><span>Nutzer</span></div>
        <div class="stat-box"><b>${stats.active7}</b><span>Aktiv (7 Tage)</span></div>
        <div class="stat-box"><b>${stats.xpTotal}</b><span>XP gesamt</span></div>
        <div class="stat-box"><b>${stats.quizTotal}</b><span>Quizze gesamt</span></div>
      </div>
      ${stats.topSubjects.length > 0 && html`<p class="entry-meta" style="margin-top:10px">Top-Fächer: ${stats.topSubjects.map(t => `${getSubject(t.subjectId)?.short || t.subjectId} (${t.n})`).join(', ')}</p>`}
    </div>`}
    <h2 class="admin-h">Warten auf Freigabe</h2>
    ${notes && group('pending').length === 0 && html`<p class="entry-meta">Nichts zu tun.</p>`}
    <div class="bgrid">${group('pending').map(card)}</div>
    <h2 class="admin-h">Versteckt (gemeldet)</h2>
    ${notes && group('hidden').length === 0 && html`<p class="entry-meta">Keine versteckten Zettel.</p>`}
    <div class="bgrid">${group('hidden').map(card)}</div>
    <h2 class="admin-h">Newsletter</h2>
    <p class="entry-meta">Nur Leute, die den Haken gesetzt haben. In jede Mail gehört der Hinweis, wie man sich abmeldet (Profil → „News per Mail").</p>
    <button class="btn line block" style="margin-top:8px" onClick=${copyNewsletter}>Newsletter-Liste kopieren</button>
  </div></div>`;
}
