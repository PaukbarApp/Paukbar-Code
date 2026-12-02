import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Confirm } from './Sheet.js';
import { ZettelViewer } from './Boerse.js';
import { getSubject, plannerSubject } from '../content/catalog.js';

// Admin area (owner only, Profil → Admin): aggregate numbers, moderation of the Materialbörse, newsletter list.
export function AdminPanel() {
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
    <button class="bthumb" aria-label=${`Öffnen: ${z.title}`} onClick=${() => app.openOverlay({ render: () => html`<${ZettelViewer} z=${z} key=${`azv-${z.id}`} />` })}><img src=${z.imageUrl} alt="" loading="lazy" />${z.pages?.length > 1 && html`<span class="bpages">${z.pages.length} Seiten</span>`}</button>
    <div class="binfo"><b>${z.title}</b><span class="entry-meta">${plannerSubject(app.state, z.subjectId).name}${z.reports ? ` · ${z.reports} ${z.reports === 1 ? 'Meldung' : 'Meldungen'}` : ''}</span>
      <div class="acts">
        ${z.status === 'pending'
          ? html`<button class="btn small primary" onClick=${() => act(() => server.adminSetStatus(z.id, 'visible'), 'Freigegeben')}>Freigeben</button>`
          : html`<button class="btn small line" onClick=${() => act(() => server.adminSetStatus(z.id, 'visible'), 'Wieder sichtbar')}>Wieder zeigen</button>`}
        <button class="btn small ghost" onClick=${() => confirm('Zettel löschen?', z.title, 'Ja, löschen', () => server.adminDelete(z.id), 'Gelöscht')}>Löschen</button>
        <button class="btn small ghost" onClick=${() => confirm('Person sperren?', 'Wer gesperrt ist, kann keine Zettel mehr teilen. Lernen geht weiter.', 'Sperren', () => server.adminBan(z.ownerId, true), 'Gesperrt')}>Sperren</button>
      </div></div>
  </div>`;

  const pending = group('pending'), hidden = group('hidden');
  const top = stats?.topSubjects || [];
  const max = Math.max(1, ...top.map(t => t.n));
  const tile = (n, label, hot) => html`<div class=${`admin-tile ${hot ? 'hot' : ''}`}><b>${n ?? '–'}</b><span>${label}</span></div>`;
  return html`<section class="admin" aria-label="Admin">
    <div class="admin-hero"><div><h2>Admin-Zentrale</h2><p>Nur Gesamtzahlen – Lernstände und Noten einzelner Personen bleiben privat.</p></div>
      <button class="btn small line" onClick=${load}>Neu laden</button></div>
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <div class="admin-tiles">
      ${tile(stats?.users, 'Nutzer')}
      ${tile(stats?.active7, 'Aktiv (7 Tage)')}
      ${tile(notes ? pending.length : null, 'Warten auf Freigabe', pending.length > 0)}
      ${tile(notes ? hidden.length : null, 'Gemeldet', hidden.length > 0)}
      ${tile(stats?.xpTotal, 'XP gesamt')}
      ${tile(stats?.quizTotal, 'Quizze gesamt')}
    </div>
    ${top.length > 0 && html`<div class="card"><h2>Beliebteste Fächer</h2><p class="entry-meta" style="margin-bottom:10px">Geschaffte Stationen pro Fach</p>
      ${top.map(t => html`<div class="admin-bar"><span>${getSubject(t.subjectId)?.short || t.subjectId}</span><div class="track"><i style=${`width:${(t.n / max) * 100}%`}></i></div><b>${t.n}</b></div>`)}
    </div>`}
    <h2 class="admin-h">Warten auf Freigabe ${pending.length ? html`<span class="pill">${pending.length}</span>` : ''}</h2>
    ${notes && pending.length === 0 && html`<p class="entry-meta">Nichts zu tun. 🎉</p>`}
    <div class="bgrid">${pending.map(card)}</div>
    <h2 class="admin-h">Versteckt (gemeldet) ${hidden.length ? html`<span class="pill">${hidden.length}</span>` : ''}</h2>
    ${notes && hidden.length === 0 && html`<p class="entry-meta">Keine versteckten Zettel.</p>`}
    <div class="bgrid">${hidden.map(card)}</div>
    <div class="card" style="margin-top:16px"><h2>Newsletter</h2>
      <p class="entry-meta">Nur Leute, die den Haken gesetzt haben. In jede Mail gehört der Hinweis, wie man sich abmeldet (Profil → „News per Mail").</p>
      <button class="btn line block" style="margin-top:10px" onClick=${copyNewsletter}>Newsletter-Liste kopieren</button>
    </div>
  </section>`;
}
