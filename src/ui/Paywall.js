import { html } from './html.js';
import { Sheet } from './Sheet.js';
import { Mascot } from './Mascot.js';
import { useApp } from './context.js';
import { IconCheck } from './icons.js';
import * as A from '../state/actions.js';

const WHY = {
  sheet: 'Der komplette Lernzettel ist Teil von Premium.',
  sell: 'Eigene Lernzettel verkaufen kannst du mit Premium.',
  ki: 'Du hast deine 5 kostenlosen KI-Fragen für heute verbraucht.',
  profile: 'Hol dir alles, was Paukbar kann.',
};
export const PREMIUM_PRICE = '4,99 €';

export function Paywall({ reason = 'profile', onDone }) {
  const app = useApp();
  const buy = () => {
    app.dispatch(A.setPremium, true);
    app.closeSheet();
    app.toast('Premium ist aktiv. Viel Spaß!');
    onDone?.();
  };
  return html`<${Sheet} onClose=${app.closeSheet} label="Paukbar Premium">
    <div class="paywall-hero"><${Mascot} mood="happy" /><div><h2>Paukbar Premium</h2><div class="price">${PREMIUM_PRICE} <small>pro Monat</small></div></div></div>
    <p class="sub">${WHY[reason] || WHY.profile}</p>
    <ul class="benefits">
      <li><${IconCheck} />Alle Paukbar-Lernzettel komplett, mit Beispielen und Prüfungsfallen</li>
      <li><${IconCheck} />Unbegrenzte KI-Hilfe statt 5 Fragen am Tag</li>
      <li><${IconCheck} />Eigene Lernzettel hochladen und verkaufen (du bekommst 70 %)</li>
    </ul>
    <div class="sheet-actions">
      <button class="btn primary block" onClick=${buy}>Premium holen (Test)</button>
      <button class="btn ghost block" onClick=${app.closeSheet}>Später</button>
    </div>
    <p class="proto-note" style="margin-top:12px">Prototyp – es wird kein echtes Geld abgebucht</p>
  <//>`;
}
