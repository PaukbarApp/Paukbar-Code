import { html } from './html.js';
import { IconPath, IconCalendar, IconSheets, IconSpark, IconUser, IconUsers } from './icons.js';

export const TABS = [
  { id: 'learn', label: 'Lernen', Icon: IconPath },
  { id: 'planner', label: 'Planer', Icon: IconCalendar },
  { id: 'klasse', label: 'Klasse', Icon: IconUsers },
  { id: 'market', label: 'Zettel', Icon: IconSheets },
  { id: 'ki', label: 'KI', Icon: IconSpark },
  { id: 'profile', label: 'Profil', Icon: IconUser },
];

// dots: { tabId: true } shows a small dot (e.g. open admin tasks at Profil).
export function TabBar({ tab, onTab, hasKi, dots = {} }) {
  return html`<nav class="tabbar" aria-label="Hauptnavigation">
    <div class="tabbar-inner" role="tablist">
      ${TABS.filter(t => hasKi || t.id !== 'ki').map(({ id, label, Icon }) => html`<button class="tab" role="tab" aria-selected=${tab === id ? 'true' : 'false'} onClick=${() => onTab(id)}>
        <span class="tab-ico"><${Icon} />${dots[id] && html`<span class="tab-dot" aria-hidden="true"></span>`}</span>${label}
      </button>`)}
    </div>
  </nav>`;
}
