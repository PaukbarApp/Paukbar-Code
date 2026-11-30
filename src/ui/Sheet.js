import { useEffect } from 'preact/hooks';
import { html } from './html.js';
import { IconX } from './icons.js';

export function Sheet({ onClose, label, children }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  return html`<div class="backdrop" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="sheet" role="dialog" aria-modal="true" aria-label=${label}>
      <div class="sheet-top"><div class="sheet-grip"></div><button class="sheet-close" aria-label="Schließen" onClick=${onClose}><${IconX} /></button></div>
      ${children}
    </div>
  </div>`;
}

export function Confirm({ title, text, yes, no = 'Abbrechen', onYes, onClose }) {
  return html`<${Sheet} onClose=${onClose} label=${title}>
    <h2>${title}</h2>
    ${text && html`<p class="sub">${text}</p>`}
    <div class="sheet-actions">
      <button class="btn primary block" onClick=${onYes}>${yes}</button>
      <button class="btn ghost block" onClick=${onClose}>${no}</button>
    </div>
  <//>`;
}
