import { render } from 'preact';
import { html } from './ui/html.js';
import { App } from './app.js';
import { Mascot } from './ui/Mascot.js';
import { createStore } from './state/store.js';
import { getCap } from './ai/capabilities.js';
import { getTopic, getSubject } from './content/catalog.js';
import { getServer } from './server/index.js';
import { SERVER_URL, SERVER_KEY } from './config.js';
import { Gate } from './ui/Login.js';

function safeLocalStorage() {
  try { const ls = window.localStorage; ls.getItem('paukbar:probe'); return ls; } catch { return null; }
}

async function boot() {
  const root = document.getElementById('app');
  render(html`<div class="loading"><${Mascot} mood="happy" /></div>`, root);
  if (location.search.includes('test=1')) window.__PAUKBAR_TEST__ = { getTopic, getSubject, lastTask: null };
  // Website: accounts on the Paukbar server. Inside Claude (framed) everything stays as before.
  const params = new URLSearchParams(location.search);
  const test = params.has('test');
  const fake = test && params.has('fakeServer') ? { offline: params.has('fakeOffline'), signedIn: params.get('fakeUser'), seedXp: Number(params.get('fakeRemoteXp')) || 0 } : null;
  const server = getServer({ url: SERVER_URL, key: SERVER_KEY }, { framed: window.top !== window, test, fake });
  if (test) window.__PAUKBAR_TEST__.server = server;
  // Short duel timing for tests (20 s per question is too slow for them).
  if (test && params.has('duelFast')) window.__PAUKBAR_TEST__.duelTiming = { answerMs: 4000, revealMs: 500, graceMs: 400, goneMs: 2500, watchMs: 1500 };
  if (server) {
    const local = safeLocalStorage();
    render(html`<${Gate} server=${server} local=${local} onReady=${({ store, state, account }) => {
      render(null, root);
      render(html`<${App} store=${store} initialState=${state} caps=${{}} server=${server} account=${account} />`, root);
    }} />`, root);
    return;
  }
  const [db, user, sample, downloads] = await Promise.all(['db', 'user', 'sample', 'downloads'].map(getCap));
  let userId = null;
  try { userId = (await user?.id()) ?? null; } catch { userId = null; }
  const store = createStore({ db, userId, local: safeLocalStorage() });
  const initialState = await store.load();
  render(html`<${App} store=${store} initialState=${initialState} caps=${{ sample, user, downloads }} />`, root);
}
boot();
