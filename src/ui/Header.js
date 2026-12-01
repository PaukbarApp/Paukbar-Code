import { html } from './html.js';
import { BrandMark } from './Mascot.js';
import { IconFlame, IconStar } from './icons.js';
import { useApp } from './context.js';
import { currentStreak } from '../logic/streak.js';
import { TimerMini } from './Tools.js';

export function Header() {
  const { state, today } = useApp();
  const streak = currentStreak(state.activeDays, today);
  return html`<header class="topbar">
    <div class="brand"><${BrandMark} />Paukbar</div>
    <${TimerMini} />
    <div class="stats" aria-label="Fortschritt">
      <span class="stat fire" title="Lernserie in Tagen"><${IconFlame} /><span class="sr">Lernserie </span>${streak}</span>
      <span class="stat xp" title="Erfahrungspunkte"><${IconStar} /><span class="sr">XP </span>${state.xp}</span>
    </div>
  </header>`;
}
