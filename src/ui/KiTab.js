import { useState, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { IconSend, IconCamera, IconStop, IconX } from './icons.js';
import { Rich, plain } from './Rich.js';
import { getTopic } from '../content/catalog.js';
import { buildTurns, ask, kiAllowance, KI_FREE_PER_DAY } from '../ai/tutor.js';
import { PREMIUM_ENABLED } from '../config.js';
import { downscaleImage, dataUrlToBlob } from '../logic/image.js';
import * as A from '../state/actions.js';

const FAIL = {
  declined: 'Du hast der KI die Erlaubnis nicht gegeben. Ohne Erlaubnis kann sie nicht antworten.',
  limit: 'Gerade geht nichts mehr: zu viele Anfragen oder dein Claude-Limit ist erreicht. Versuch es etwas später nochmal.',
  error: 'Das hat nicht geklappt. Versuch es bitte nochmal.',
  unavailable: 'Die KI ist gerade nicht erreichbar.',
};

export function KiTab() {
  const app = useApp();
  const { caps, state, today, kiCtx, setKiCtx, chat, setChat } = app;
  const sample = caps.sample;
  const [input, setInput] = useState('');
  const [photo, setPhoto] = useState(null);
  const [canPhoto, setCanPhoto] = useState(false);
  const [busy, setBusy] = useState(null);
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const topic = kiCtx?.topicId ? getTopic(kiCtx.topicId)?.topic : null;
  const remaining = kiAllowance(state, today, PREMIUM_ENABLED);

  useEffect(() => { sample?.limits?.().then(l => setCanPhoto(!!l?.images)).catch(() => setCanPhoto(false)); }, [sample]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [chat.length, busy]);

  if (!sample) return html`<div class="page"><div class="empty">
    <${Mascot} mood="encourage" />
    <h2>KI ist in dieser Ansicht nicht verfügbar</h2>
    <p>Die KI-Hilfe läuft über dein eigenes Claude-Konto. Öffne Paukbar in der Claude-App oder auf claude.ai und melde dich an. Alles andere in der App funktioniert auch so.</p>
  </div></div>`;

  const send = async text => {
    const q = (text ?? input).trim();
    if ((!q && !photo) || busy) return;
    if (remaining <= 0) return PREMIUM_ENABLED ? app.openPaywall('ki') : undefined;
    const userMsg = { role: 'user', text: q || 'Schau dir bitte mein Foto an.', img: photo };
    const history = [...chat.filter(m => !m.err), userMsg];
    setChat([...chat, userMsg, { role: 'assistant', text: '', pending: true }]);
    setInput(''); setPhoto(null);
    const ctrl = new AbortController();
    setBusy(ctrl);
    const update = (patch) => setChat(c => { const n = [...c]; n[n.length - 1] = { ...n[n.length - 1], ...patch }; return n; });
    const turns = buildTurns(history.map(m => ({ role: m.role, text: m.text })), { degree: state.profile.degree, track: state.profile.track, topicTitle: topic ? plain(topic.title) : undefined });
    const res = await ask(sample, turns, { signal: ctrl.signal, images: userMsg.img ? [dataUrlToBlob(userMsg.img)] : undefined, onText: ({ text: t }) => update({ text: t, pending: false }) });
    setBusy(null);
    if (res.ok) { update({ text: res.text, pending: false }); app.dispatch(A.consumeKi, today); return; }
    if (res.reason === 'cancelled') return update({ text: res.text || '(abgebrochen)', pending: false });
    update({ text: FAIL[res.reason] || FAIL.error, pending: false, err: true });
  };

  const topicName = topic ? `„${plain(topic.title)}“` : null;
  const quick = [
    ['Erklär mir das einfach', () => (topic ? send(`Erklär mir das Thema ${topicName} einfach und kurz.`) : (setInput('Erklär mir einfach: '), inputRef.current?.focus()))],
    ['Gib mir eine Übungsaufgabe', () => send(topic ? `Gib mir eine Übungsaufgabe zum Thema ${topicName}.` : 'Gib mir eine typische Übungsaufgabe für meine Prüfung.')],
    ['Prüf meinen Rechenweg', () => { setInput('Prüf meinen Rechenweg: '); inputRef.current?.focus(); }],
  ];
  const pickPhoto = async e => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { setPhoto(await downscaleImage(f)); } catch { app.toast('Das Bild konnte nicht gelesen werden.'); }
  };

  return html`<div class="page ki">
    <div class="ki-head"><${Mascot} mood="happy" /><div><h1>Paukbar-KI</h1><p>Erklärt, übt mit dir und prüft deine Rechenwege.</p></div></div>
    <div class="msgs" aria-live="polite">
      ${chat.length === 0 && html`<div class="quick">${quick.map(([label, fn]) => html`<button onClick=${fn}>${label}</button>`)}</div>`}
      ${chat.map(m => html`<div class=${`msg ${m.role === 'user' ? 'user' : 'ai'} ${m.err ? 'err' : ''}`}>
        ${m.img && html`<img src=${m.img} alt="Dein Foto" />`}
        ${m.pending ? html`<span class="typing" aria-label="KI schreibt"><i></i><i></i><i></i></span>` : m.role === 'user' ? m.text : html`<${Rich} text=${m.text} />`}
      </div>`)}
      <div ref=${endRef}></div>
    </div>
    <div class="composer">
      ${topic && html`<div class="context-chip">Thema: ${plain(topic.title)}<button aria-label="Thema entfernen" onClick=${() => setKiCtx(null)}><${IconX} width="16" height="16" /></button></div>`}
      ${photo && html`<div class="photo-preview"><img src=${photo} alt="Ausgewähltes Foto" /><button aria-label="Foto entfernen" onClick=${() => setPhoto(null)}><${IconX} width="14" height="14" /></button></div>`}
      <div class="composer-row">
        ${canPhoto && html`<button class="icon-btn" aria-label="Foto hinzufügen" onClick=${() => fileRef.current?.click()}><${IconCamera} /></button>
          <input ref=${fileRef} type="file" accept="image/*" hidden onChange=${pickPhoto} />`}
        <label class="sr" for="ki-input">Deine Frage</label>
        <textarea id="ki-input" ref=${inputRef} rows="1" placeholder="Frag mich etwas …" value=${input} onInput=${e => setInput(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); send(); } }}></textarea>
        ${busy
          ? html`<button class="send" aria-label="Stopp" onClick=${() => busy.abort()}><${IconStop} /></button>`
          : html`<button class="send" aria-label="Senden" disabled=${!input.trim() && !photo} onClick=${() => send()}><${IconSend} /></button>`}
      </div>
      ${PREMIUM_ENABLED && html`<div class="quota">${state.premium ? 'Premium: unbegrenzt viele Fragen' : `${remaining} von ${KI_FREE_PER_DAY} Fragen heute übrig`}</div>`}
    </div>
  </div>`;
}
