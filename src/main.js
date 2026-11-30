import { render } from 'preact';
import { html } from './ui/html.js';
import { App } from './app.js';
import { Mascot } from './ui/Mascot.js';
import { createStore } from './state/store.js';
import { getCap } from './ai/capabilities.js';
import { getTopic, getSubject } from './content/catalog.js';

function safeLocalStorage() {
  try { const ls = window.localStorage; ls.getItem('paukbar:probe'); return ls; } catch { return null; }
}

async function boot() {
  const root = document.getElementById('app');
  render(html`<div class="loading"><${Mascot} mood="happy" /></div>`, root);
  if (location.search.includes('test=1')) window.__PAUKBAR_TEST__ = { getTopic, getSubject, lastTask: null };
  const [db, user, sample, downloads] = await Promise.all(['db', 'user', 'sample', 'downloads'].map(getCap));
  let userId = null;
  try { userId = (await user?.id()) ?? null; } catch { userId = null; }
  const store = createStore({ db, userId, local: safeLocalStorage() });
  const initialState = await store.load();
  render(html`<${App} store=${store} initialState=${initialState} caps=${{ sample, user, downloads }} />`, root);
}
boot();
