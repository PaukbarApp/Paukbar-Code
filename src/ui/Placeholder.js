import { html } from './html.js';
import { Mascot } from './Mascot.js';

export const Placeholder = ({ title, text }) => html`<div class="page"><div class="empty">
  <${Mascot} mood="neutral" />
  <h2>${title}</h2>
  <p>${text}</p>
</div></div>`;
