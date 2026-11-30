import { html } from './html.js';

// "Blitzi": a lightning bolt with a face. mood: neutral | happy | encourage
export function Mascot({ mood = 'neutral', class: cls = '' }) {
  const eyes = mood === 'happy'
    ? html`<path d="M41 47q4-5 8 0M58 47q4-5 8 0" stroke="#1b1533" stroke-width="3.2" fill="none" stroke-linecap="round"/>`
    : html`<ellipse cx="45" cy="47" rx="3.6" ry="4.6" fill="#1b1533"/><ellipse cx="62" cy="47" rx="3.6" ry="4.6" fill="#1b1533"/><circle cx="46.3" cy="45.4" r="1.3" fill="#fff"/><circle cx="63.3" cy="45.4" r="1.3" fill="#fff"/>`;
  const mouth = mood === 'happy'
    ? html`<path d="M44 56q9.5 10 19 0z" fill="#1b1533"/><path d="M48 59.5q5.5 3.4 11 0" stroke="#ff7aa2" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : mood === 'encourage'
      ? html`<path d="M46 59q7.5-4 15 0" stroke="#1b1533" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M40 39l9 2M57 41l9-2" stroke="#1b1533" stroke-width="2.6" stroke-linecap="round"/>`
      : html`<path d="M46 57q7.5 5 15 0" stroke="#1b1533" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  return html`<svg class=${`mascot ${cls}`} viewBox="0 0 100 100" role="img" aria-label="Paukbar-Maskottchen Blitzi">
    <ellipse cx="50" cy="94" rx="22" ry="4" fill="currentColor" opacity=".12"/>
    <path d="M58 4L20 54h24l-8 40 44-56H55z" fill="#5527d8"/>
    <path d="M58 4L20 54h24l-8 40 44-56H55z" fill="#e4ff3a" transform="translate(-3 -2)"/>
    <path d="M58 4L20 54h24l-8 40" fill="none" stroke="#fffde0" stroke-width="2.5" stroke-linejoin="round" transform="translate(-3 -2)" opacity=".8"/>
    <circle cx="38" cy="55" r="3.6" fill="#ff9ab8" opacity=".75"/><circle cx="68" cy="53" r="3.6" fill="#ff9ab8" opacity=".75"/>
    ${eyes}${mouth}
  </svg>`;
}

export const BrandMark = () => html`<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M58 4L20 54h24l-8 40 44-56H55z" fill="#5527d8"/><path d="M58 4L20 54h24l-8 40 44-56H55z" fill="#e4ff3a" transform="translate(-4 -3)"/></svg>`;
