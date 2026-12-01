import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { IconX } from './icons.js';
import { buildPayload, encodeClassCode, decodeClassCode, mergeClassCode, ranking, shareText } from '../logic/klasse.js';
import * as A from '../state/actions.js';

export function KlasseView() {
  const app = useApp();
  const { state, today } = app;
  const [name, setName] = useState(state.klasse?.name || '');
  const [code, setCode] = useState('');
  const [paste, setPaste] = useState('');
  const shared = state.planner.entries.filter(e => e.shared && !e.fromClass).length;
  const rank = ranking(state, today);
  const saveName = () => { app.dispatch(s => ({ ...s, klasse: { ...s.klasse, name: name.trim() } })); app.toast('Klasse gespeichert'); };
  const create = async () => {
    const p = buildPayload(app.getState(), today);
    const c = await encodeClassCode(p);
    const msg = shareText(p, c);
    setCode({ c, msg });
    copy(msg);
  };
  const copy = async msg => { try { await navigator.clipboard.writeText(msg); app.toast('Nachricht kopiert ✓'); } catch { app.toast('Kopieren ging nicht – unten markieren und kopieren'); } };
  const take = async () => {
    try {
      const p = await decodeClassCode(paste);
      const r = mergeClassCode(app.getState(), p);
      app.dispatch(A.replaceState, r.state);
      if (!name && r.state.klasse.name) setName(r.state.klasse.name);
      app.toast(r.added || r.updated ? `${r.added} neu, ${r.updated} aktualisiert` : 'Schon aktuell');
      setPaste('');
    } catch { app.toast('Das ist kein Klassen-Code'); }
  };
  return html`<div class="overlay" role="dialog" aria-label="Meine Klasse"><div class="overlay-inner">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>Meine Klasse</h1></div>
    <div class="card">
      <h2>${state.klasse?.name || 'Klasse anlegen'}</h2>
      <div class="field"><label for="k-name">Name der Klasse</label><input id="k-name" value=${name} placeholder="z. B. FOW12-2" onInput=${e => setName(e.target.value)} /></div>
      <button class="btn line block" disabled=${!name.trim() || name.trim() === state.klasse?.name} onClick=${saveName}>Klasse speichern</button>
    </div>
    <div class="card">
      <h2>Termine teilen</h2>
      <p>${shared === 0 ? 'Setze im Planer bei Klausuren, Hausaufgaben oder Terminen das Häkchen „Mit der Klasse teilen“.' : `${shared} ${shared === 1 ? 'Eintrag wird' : 'Einträge werden'} geteilt.`} Der Code enthält außerdem deine XP dieser Woche für die Rangliste.</p>
      <button class="btn primary block" onClick=${create}>Klassen-Code erstellen</button>
      ${code && html`<div class="code-msg">
        <p><b>${code.msg.split('\n')[0]}</b></p>
        <p class="entry-meta">Code: ${code.c.slice(0, 18)}…${code.c.slice(-6)} · ${code.c.length} Zeichen</p>
        <button class="btn small marker" onClick=${() => copy(code.msg)}>Nachricht nochmal kopieren</button>
        <details><summary>Ganzen Code anzeigen</summary>
          <label class="sr" for="k-code">Dein Klassen-Code</label><textarea id="k-code" rows="5" readonly value=${code.msg} onFocus=${e => e.target.select()}></textarea>
        </details>
        <p class="entry-meta">Füg die Nachricht in eure Klassengruppe ein. Wer sie in Paukbar einfügt, hat alle Termine im Planer.</p>
      </div>`}
    </div>
    <div class="card">
      <h2>Code von anderen</h2>
      <div class="field"><label for="k-paste">Klassen-Code einfügen</label><textarea id="k-paste" rows="3" value=${paste} placeholder="PAUKBAR-1…" onInput=${e => setPaste(e.target.value)}></textarea></div>
      <button class="btn primary block" disabled=${!paste.trim()} onClick=${take}>Übernehmen</button>
    </div>
    <div class="card">
      <h2>Rangliste dieser Woche</h2>
      ${rank.map((r, i) => html`<div class=${`rank ${r.me ? 'me' : ''}`}><span class="rank-nr">${i + 1}</span><b>${r.name}${r.me ? ' (du)' : ''}</b><span class="pill">${r.xp} XP</span></div>`)}
      <p class="entry-meta" style="margin-top:8px">Die Rangliste füllt sich, wenn ihr euch gegenseitig Codes schickt. Sie zeigt den Stand vom Zeitpunkt des Codes.</p>
    </div>
  </div></div>`;
}
