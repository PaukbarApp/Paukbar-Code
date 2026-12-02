import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { AdminBoerse } from './AdminBoerse.js';
import { getSubject } from '../content/catalog.js';

// Admin area (owner only, Profil → Admin): aggregate numbers, moderation of the Börse, newsletter list.
export function AdminPanel() {
  const app = useApp();
  const { server } = app;
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');
  const [rev, setRev] = useState(0);
  const load = async () => {
    try { setStats(await server.adminStats()); setErr(''); }
    catch (e) { setErr(e?.code === 'forbidden' ? 'Nur für Admins.' : 'Konnte nicht geladen werden. Bist du online?'); }
  };
  useEffect(() => { load(); }, []);
  const reload = () => { load(); setRev(r => r + 1); };
  const copyNewsletter = async () => {
    try {
      const list = await server.adminNewsletterList();
      await navigator.clipboard.writeText(list.join(', '));
      app.toast(`${list.length} ${list.length === 1 ? 'Adresse' : 'Adressen'} kopiert`);
    } catch { app.toast('Kopieren hat nicht geklappt.'); }
  };
  const top = stats?.topSubjects || [];
  const max = Math.max(1, ...top.map(t => t.n));
  const tile = (n, label, hot) => html`<div class=${`admin-tile ${hot ? 'hot' : ''}`}><b>${n ?? '–'}</b><span>${label}</span></div>`;
  return html`<section class="admin" aria-label="Admin">
    <div class="admin-hero"><div><h2>Admin-Zentrale</h2><p>Nur Gesamtzahlen – Lernstände und Noten einzelner Personen bleiben privat.</p></div>
      <button class="btn small line" onClick=${reload}>Neu laden</button></div>
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <div class="admin-tiles">
      ${tile(stats?.users, 'Nutzer')}
      ${tile(stats?.active7, 'Aktiv (7 Tage)')}
      ${tile(app.adminOpen, 'Offene Prüfungen', app.adminOpen > 0)}
      ${tile(stats?.xpTotal, 'XP gesamt')}
      ${tile(stats?.quizTotal, 'Quizze gesamt')}
    </div>
    ${top.length > 0 && html`<div class="card"><h2>Beliebteste Fächer</h2><p class="entry-meta" style="margin-bottom:10px">Geschaffte Stationen pro Fach</p>
      ${top.map(t => html`<div class="admin-bar"><span>${getSubject(t.subjectId)?.short || t.subjectId}</span><div class="track"><i style=${`width:${(t.n / max) * 100}%`}></i></div><b>${t.n}</b></div>`)}
    </div>`}
    <${AdminBoerse} rev=${rev} />
    <div class="card" style="margin-top:16px"><h2>Newsletter</h2>
      <p class="entry-meta">Nur Leute, die den Haken gesetzt haben. In jede Mail gehört der Hinweis, wie man sich abmeldet (Profil → „News per Mail").</p>
      <button class="btn line block" style="margin-top:10px" onClick=${copyNewsletter}>Newsletter-Liste kopieren</button>
    </div>
  </section>`;
}
