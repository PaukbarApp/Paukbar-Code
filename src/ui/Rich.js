import { html } from './html.js';
import { renderMarkdown } from '../logic/markdown.js';

// Content/KI text → safe HTML (renderMarkdown escapes before formatting).
export const Rich = ({ text, inline = false, class: cls }) => inline
  ? html`<span class=${cls} dangerouslySetInnerHTML=${{ __html: renderMarkdown(text).replace(/^<p>|<\/p>$/g, '') }} />`
  : html`<div class=${cls} dangerouslySetInnerHTML=${{ __html: renderMarkdown(text) }} />`;
export const plain = s => String(s ?? '').replace(/\*\*/g, '');
