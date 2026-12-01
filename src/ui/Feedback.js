import { useState } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { SUPPORT_URL, CONTACT_EMAIL } from '../config.js';

const KINDS = ['Fehler', 'Idee', 'Sonstiges'];

// The message form (Support sub-tab and the feedback sheet).
export function FeedbackForm({ onClose = null }) {
  const app = useApp();
  const [kind, setKind] = useState('Fehler');
  const [text, setText] = useState('');
  const [done, setDone] = useState(null);
  const finish = () => {
    const msg = `Paukbar – ${kind}\n\n${text.trim()}\n\n(App-Version 1, ${new Date().toLocaleDateString('de-DE')})`;
    setDone(msg);
    try { navigator.clipboard?.writeText(msg).then(() => app.toast('Text kopiert'), () => {}); } catch { /* clipboard blocked */ }
  };
  const mail = done && CONTACT_EMAIL ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Paukbar – ${kind}`)}&body=${encodeURIComponent(done)}` : null;
  if (!done) return html`
    <p class="sub">Etwas kaputt, falsch erklärt oder du hast eine Idee? Sag Bescheid, das hilft wirklich.</p>
    <div class="chips-wrap" style="margin-bottom:14px" role="group" aria-label="Art">${KINDS.map(k => html`<button class="checkchip" aria-pressed=${kind === k} onClick=${() => setKind(k)}>${k}</button>`)}</div>
    <div class="field"><label for="fb-text">Deine Nachricht</label><textarea id="fb-text" rows="5" value=${text} onInput=${e => setText(e.target.value)} placeholder=${kind === 'Idee' ? 'Was wäre cool?' : kind === 'Fehler' ? 'Wo ist der Fehler? Welches Thema, welche Frage?' : 'Schreib einfach los …'}></textarea></div>
    <button class="btn primary block" disabled=${!text.trim()} onClick=${finish}>Nachricht fertig</button>`;
  return html`
    <p class="sub">Danke! ${CONTACT_EMAIL ? 'Schick die Nachricht per E-Mail ab:' : 'Die Nachricht ist kopiert. Schick sie dem Paukbar-Team, zum Beispiel per WhatsApp oder Instagram.'}</p>
    <div class="field"><label for="fb-out">Zum Weiterschicken</label><textarea id="fb-out" rows="6" readonly value=${done}></textarea></div>
    ${CONTACT_EMAIL && html`<p style="font-weight:700">${CONTACT_EMAIL}</p>`}
    <div class="sheet-actions">
      ${mail && html`<a class="btn primary block" href=${mail}>Per E-Mail senden</a>`}
      ${onClose ? html`<button class="btn ghost block" onClick=${onClose}>Schließen</button>` : html`<button class="btn ghost block" onClick=${() => { setDone(null); setText(''); }}>Neue Nachricht</button>`}
    </div>`;
}

export function SupportCard() {
  return html`<div class="card support">
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:8px"><${Mascot} mood="happy" /><h2 style="margin:0">Paukbar unterstützen</h2></div>
    <p>Paukbar ist gratis. In der App stecken viele Stunden Arbeit und auch eigenes Geld. Wenn sie dir hilft, freue ich mich über 1–2 € als Dankeschön. Freiwillig, ohne Gegenleistung.</p>
    ${SUPPORT_URL && html`<a class="btn marker block" href=${SUPPORT_URL} target="_blank" rel="noopener">Paukbar mit 1–2 € unterstützen</a>`}
  </div>`;
}
