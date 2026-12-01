import { useState, useEffect } from 'preact/hooks';
import { html } from './html.js';
import { Mascot, BrandMark } from './Mascot.js';
import { Privacy } from './Privacy.js';
import { createStore, chooseInitial } from '../state/store.js';

// Website with accounts: sign in first (e-mail + 6-digit code), then pick the right state.
const ACCOUNT_KEY = 'paukbar:account'; // which account last used this phone
const STATE_KEYS = ['paukbar:v1', 'paukbar:v1:at'];
const TIMEOUT = 8000;
const timeout = (p, ms = TIMEOUT) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'offline' }), ms))]);
const get = (local, k) => { try { return local?.getItem(k) ?? null; } catch { return null; } };
const readLocal = local => { try { return JSON.parse(get(local, STATE_KEYS[0])); } catch { return null; } };
// Sign-out / account deletion: nothing of this person stays on the phone.
export function forgetPhone(local) {
  try {
    const keys = [];
    for (let i = 0; i < local.length; i++) { const k = local.key(i); if (k?.startsWith('paukbar:')) keys.push(k); }
    keys.forEach(k => local.removeItem(k));
  } catch { /* storage blocked */ }
}
const summary = s => `${s?.xp || 0} XP · ${Object.keys(s?.progress || {}).length} Themen`;
const MESSAGES = {
  bad_email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  bad_code: 'Der Code stimmt nicht. Prüf die Mail oder lass dir einen neuen schicken.',
  rate_limited: 'Zu viele Versuche. Warte kurz und probier es dann nochmal.',
  offline: 'Keine Verbindung zum Server. Prüf dein Internet und versuch es gleich nochmal.',
  server: 'Der Server hat einen Fehler gemeldet (z. B. beim Mail-Versand). Versuch es später nochmal.',
};
const message = e => MESSAGES[e?.code] || MESSAGES.server;

export function Gate({ server, local, onReady }) {
  const [phase, setPhase] = useState('checking');
  const [ask, setAsk] = useState(null);
  const [retryUser, setRetryUser] = useState(null);
  const deadline = Date.now() + TIMEOUT; // one budget for the whole start, not 8 s per call
  const left = () => Math.max(1500, deadline - Date.now());

  const finish = async (user, prefer, remote) => {
    const store = createStore({ server, local });
    const state = await store.load({ prefer, remote, timeoutMs: left() }); // start budget only for the first load
    store.flush(); // uploads the phone state right away when the account was empty or the phone was chosen
    try { local?.setItem(ACCOUNT_KEY, user.userId); } catch { /* ignore */ }
    let profile = null;
    if (store.syncStatus !== 'offline') { try { profile = await timeout(server.getProfile(), left()); } catch { profile = null; } }
    onReady({ store, state, account: { ...user, isAdmin: !!profile?.isAdmin, newsletter: !!profile?.newsletter, banned: !!profile?.banned } });
  };
  const afterLogin = async user => {
    const before = get(local, ACCOUNT_KEY);
    if (before === user.userId) return finish(user);
    // First login with this account on this phone: we must see the account first, or we could
    // replace real progress with an empty phone state.
    let remote;
    try { remote = await timeout(server.getState(), left()); } catch { setRetryUser(user); setPhase('retry'); return; }
    if (before && before !== user.userId) { try { STATE_KEYS.forEach(k => local.removeItem(k)); } catch { /* ignore */ } }
    const phone = before ? null : readLocal(local);
    const pick = chooseInitial(phone, remote);
    if (pick === 'ask') { setAsk({ user, phone, remote }); setPhase('ask'); return; }
    return finish(user, pick, remote);
  };
  useEffect(() => {
    (async () => {
      let user = null;
      try { user = await timeout(server.currentUser(), left()); } catch { user = null; }
      if (user) afterLogin(user); else setPhase('login');
    })();
  }, []);

  if (phase === 'checking') return html`<div class="loading"><${Mascot} mood="happy" /></div>`;
  if (phase === 'retry') return html`<main class="onb" role="dialog" aria-label="Keine Verbindung">
    <div class="onb-body">
      <${Mascot} mood="encourage" class="onb-mascot" />
      <h1>Keine Verbindung</h1>
      <p class="lead">Beim ersten Anmelden auf diesem Gerät braucht Paukbar kurz Internet, um deinen Stand zu holen.</p>
      <button class="btn primary block" onClick=${() => { setPhase('checking'); afterLogin(retryUser); }}>Nochmal versuchen</button>
    </div>
  </main>`;
  if (phase === 'ask') return html`<main class="onb" role="dialog" aria-label="Welchen Stand behalten?">
    <div class="onb-body">
      <${Mascot} mood="neutral" class="onb-mascot" />
      <h1>Welchen Stand behalten?</h1>
      <p class="lead">Auf diesem Handy und in deinem Konto ist schon Fortschritt gespeichert. Welcher soll bleiben? Der andere wird ersetzt.</p>
      <div class="choice-grid">
        <button class="choice" onClick=${() => { setPhase('checking'); finish(ask.user, 'local', ask.remote); }}><span>Diesen Handy-Stand<small>${summary(ask.phone)}</small></span></button>
        <button class="choice" onClick=${() => { setPhase('checking'); finish(ask.user, 'remote', ask.remote); }}><span>Stand vom Konto<small>${summary(ask.remote.state)}</small></span></button>
      </div>
    </div>
  </main>`;
  return html`<${LoginForm} server=${server} onDone=${user => { setPhase('checking'); afterLogin(user); }} />`;
}

function LoginForm({ server, onDone }) {
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [news, setNews] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [privacy, setPrivacy] = useState(false);

  const send = async again => {
    setBusy(true); setErr(''); setInfo('');
    try { await timeout(server.sendCode(email.trim())); setStep('code'); if (again) setInfo('Neuer Code ist unterwegs.'); }
    catch (e) { setErr(message(e)); }
    setBusy(false);
  };
  const verify = async () => {
    setBusy(true); setErr(''); setInfo('');
    try {
      const user = await timeout(server.verifyCode(email.trim(), code.replace(/\s/g, '')));
      if (news) { try { await timeout(server.setNewsletter(true)); } catch { /* can be switched on later in the profile */ } }
      onDone(user);
    } catch (e) { setErr(message(e)); setBusy(false); }
  };

  return html`<main class="onb" role="dialog" aria-label="Anmelden">
    <div class="onb-body login">
      <div class="login-brand"><${BrandMark} /><b>Paukbar</b></div>
      <h1>Anmelden</h1>
      ${step === 'email' && html`
        <p class="lead">Mit deiner E-Mail hast du auf Handy und Laptop denselben Stand. Du bekommst einen 6-stelligen Code, kein Passwort nötig.</p>
        <div class="field"><label for="l-mail">E-Mail</label><input id="l-mail" type="email" autocomplete="email" inputmode="email" value=${email} onInput=${e => setEmail(e.target.value)} onKeyDown=${e => e.key === 'Enter' && email && send()} /></div>
        <label class="share-check"><input type="checkbox" checked=${news} onChange=${e => setNews(e.target.checked)} /><span>News und Infos zu Paukbar per Mail (z. B. neue Funktionen oder die Bitte um Unterstützung). Freiwillig, jederzeit abwählbar.</span></label>
        ${err && html`<p class="login-err" role="alert">${err}</p>`}
        <button class="btn primary block" disabled=${busy || !email.trim()} onClick=${() => send(false)}>Code senden</button>`}
      ${step === 'code' && html`
        <p class="lead">Wir haben dir einen Code an <b>${email.trim()}</b> geschickt. Schau auch im Spam-Ordner.</p>
        <div class="field"><label for="l-code">6-stelliger Code</label><input id="l-code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="10" value=${code} onInput=${e => setCode(e.target.value)} onKeyDown=${e => e.key === 'Enter' && code && verify()} /></div>
        ${err && html`<p class="login-err" role="alert">${err}</p>`}
        ${info && html`<p class="entry-meta" role="status">${info}</p>`}
        <button class="btn primary block" disabled=${busy || code.replace(/\s/g, '').length < 6} onClick=${verify}>Anmelden</button>
        <div class="login-links"><button class="linkish" disabled=${busy} onClick=${() => send(true)}>Code neu senden</button><button class="linkish" onClick=${() => { setStep('email'); setCode(''); setErr(''); }}>Andere E-Mail</button></div>`}
      <p class="login-foot">Mit der Anmeldung speichern wir deine E-Mail und deinen Lernstand. <button class="linkish" onClick=${() => setPrivacy(true)}>Datenschutz</button></p>
    </div>
    ${privacy && html`<${Privacy} onClose=${() => setPrivacy(false)} />`}
  </main>`;
}
