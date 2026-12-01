import { useState } from 'preact/hooks';
import { html } from './html.js';
import { Sheet } from './Sheet.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { SUPPORT_URL, CONTACT_EMAIL } from '../config.js';

const KINDS = ['Fehler', 'Idee', 'Sonstiges'];

export function FeedbackSheet() {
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
  return html`<${Sheet} onClose=${app.closeSheet} label="Feedback">
    <h2>Fehler melden oder Idee vorschlagen</h2>
    ${!done ? html`
      <p class="sub">Etwas kaputt, falsch erklärt oder du hast eine Idee? Sag Bescheid, das hilft wirklich.</p>
      <div class="chips-wrap" style="margin-bottom:14px">${KINDS.map(k => html`<button class="checkchip" aria-pressed=${kind === k} onClick=${() => setKind(k)}>${k}</button>`)}</div>
      <div class="field"><label for="fb-text">Was möchtest du uns sagen?</label><textarea id="fb-text" rows="5" value=${text} onInput=${e => setText(e.target.value)} placeholder=${kind === 'Idee' ? 'z. B. Karteikarten für Vokabeln' : 'Wo ist es passiert und was ist schiefgelaufen?'}></textarea></div>
      <div class="sheet-actions"><button class="btn primary block" disabled=${!text.trim()} onClick=${finish}>Fertig</button></div>`
    : html`
      <p class="sub">Danke! ${CONTACT_EMAIL ? 'Schick die Nachricht per E-Mail ab:' : 'Die Nachricht ist kopiert. Schick sie dem Paukbar-Team, zum Beispiel per WhatsApp oder Instagram.'}</p>
      <div class="field"><label for="fb-out">Deine Nachricht zum Weiterschicken</label><textarea id="fb-out" rows="6" readonly value=${done}></textarea></div>
      ${CONTACT_EMAIL && html`<p style="font-weight:700">${CONTACT_EMAIL}</p>`}
      <div class="sheet-actions">
        ${mail && html`<a class="btn primary block" href=${mail}>Per E-Mail senden</a>`}
        <button class="btn ghost block" onClick=${app.closeSheet}>Schließen</button>
      </div>`}
  <//>`;
}

export function SupportCard() {
  const app = useApp();
  return html`<div class="card support">
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:8px"><${Mascot} mood="happy" /><h2 style="margin:0">Paukbar unterstützen</h2></div>
    <p>Paukbar ist gratis. In der App stecken viele Stunden Arbeit und auch eigenes Geld. Wenn sie dir hilft, freue ich mich über 1–2 € als Dankeschön. Freiwillig, ohne Gegenleistung.</p>
    ${SUPPORT_URL && html`<a class="btn marker block" href=${SUPPORT_URL} target="_blank" rel="noopener">Paukbar mit 1–2 € unterstützen</a>`}
    <button class="list-btn" onClick=${() => app.openSheet(() => html`<${FeedbackSheet} />`)}>Fehler melden oder Idee vorschlagen<span>›</span></button>
  </div>`;
}
