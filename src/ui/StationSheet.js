import { html } from './html.js';
import { Sheet } from './Sheet.js';
import { useApp } from './context.js';
import { IconPlay, IconBook, IconSpark, IconCards } from './icons.js';
import { getTopic } from '../content/catalog.js';
import { plain } from './Rich.js';
import { PREMIUM_ENABLED } from '../config.js';

export function StationSheet({ topicId }) {
  const app = useApp();
  const { subject, topic } = getTopic(topicId);
  const prog = app.state.progress[topicId];
  return html`<${Sheet} onClose=${app.closeSheet} label=${plain(topic.title)}>
    <div class="zettel-head"><span class="badge" style=${`--c:${subject.color}`}>${subject.abbr}</span><span class="pill">${prog?.passed ? `Geschafft · bestes Ergebnis ${prog.best}/6` : prog ? `Bestes Ergebnis ${prog.best}/6` : 'Noch offen'}</span></div>
    <h2>${plain(topic.title)}</h2>
    <p class="sub">${plain(topic.short)}</p>
    <div class="sheet-actions">
      <button class="btn primary block" onClick=${() => app.openZettel(topicId)}><${IconBook} />Lernzettel ansehen${PREMIUM_ENABLED && !app.state.premium ? ' (Vorschau)' : ''}</button>
      <button class="btn line block" onClick=${() => app.startQuiz(topicId)}><${IconPlay} />Quiz starten</button>
      <button class="btn line block" onClick=${() => app.openCards(topicId)}><${IconCards} />Karteikarten</button>
      ${app.caps.sample && html`<button class="btn ghost block" onClick=${() => app.openKi({ topicId })}><${IconSpark} />KI zu diesem Thema fragen</button>`}
    </div>
  <//>`;
}
