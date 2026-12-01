import { html } from './html.js';
import { useApp } from './context.js';
import { Sheet } from './Sheet.js';
import { IconX } from './icons.js';
import * as A from '../state/actions.js';
import { AVATARS, FRAMES, TITLES, avatarOf, isUnlocked, levelInfo, ownLook, peerLook, passTrack, titleOf, LEVELS_MAX } from '../logic/pass.js';
import { badges } from '../logic/badges.js';

const COLORS = { gelb: '#e4ff3a', pink: '#ff9ab8', mint: '#7cf0c5', blau: '#8fd0ff', orange: '#ffb35c', lila: '#c3b0ff', gold: '#ffd23f', neon: '#b9a4ff' };
const INK = '#1b1533';
const ACC = {
  sonnenbrille: html`<path d="M35 42h14v6a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6zM54 41h14v6a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z" fill=${INK}/><path d="M49 44h5" stroke=${INK} stroke-width="2.6"/><path d="M38 44l4 0M57 43l4 0" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`,
  brille: html`<circle cx="44" cy="47" r="7" fill="#fff" fill-opacity=".35" stroke=${INK} stroke-width="2.6"/><circle cx="62" cy="46" r="7" fill="#fff" fill-opacity=".35" stroke=${INK} stroke-width="2.6"/><path d="M51 46h4" stroke=${INK} stroke-width="2.6"/>`,
  kopfhoerer: html`<path d="M29 49C27 20 74 12 77 42" stroke=${INK} stroke-width="4" fill="none" stroke-linecap="round"/><rect x="23" y="42" width="10" height="15" rx="4" fill="#5527d8" stroke=${INK} stroke-width="2"/><rect x="72" y="36" width="10" height="15" rx="4" fill="#5527d8" stroke=${INK} stroke-width="2"/>`,
  partyhut: html`<path d="M48 7L64 3L58-15z" fill="#ff7aa2" stroke=${INK} stroke-width="1.6" stroke-linejoin="round"/><path d="M53-4l7-2M51 2l10-3" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="58" cy="-15" r="3.4" fill="#e4ff3a" stroke=${INK} stroke-width="1.4"/>`,
  stirnband: html`<path d="M31 41L76 36" stroke="#ff4f7b" stroke-width="5.5" stroke-linecap="round"/><path d="M76 36l7-5M76 36l8 2" stroke="#ff4f7b" stroke-width="3.5" stroke-linecap="round"/>`,
  muetze: html`<path d="M46 9Q55-16 67 5Z" fill="#5527d8" stroke=${INK} stroke-width="1.6" stroke-linejoin="round"/><rect x="44" y="4" width="25" height="6" rx="3" fill="#e4ff3a" stroke=${INK} stroke-width="1.4" transform="rotate(-8 56 7)"/><circle cx="56" cy="-9" r="3.6" fill="#e4ff3a" stroke=${INK} stroke-width="1.4"/>`,
  zauberhut: html`<path d="M44 9L68 3L61-14Q58-20 54-15Z" fill="#5527d8" stroke=${INK} stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="56" cy="6" rx="15" ry="3.5" fill="#3a1ea0" transform="rotate(-12 56 6)"/><path d="M56-4l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="#e4ff3a"/>`,
  doktorhut: html`<path d="M50 4v7h17V3" fill=${INK}/><path d="M39 1L58-7L77 1L58 9Z" fill=${INK} stroke="#3a3355" stroke-width="1"/><path d="M58 1L72 6v8" stroke="#e4ff3a" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="72" cy="15" r="2.2" fill="#e4ff3a"/>`,
  krone: html`<path d="M45 8L46-6L53 1L58-11L63 1L70-6L71 8Z" fill="#ffd23f" stroke="#a06d00" stroke-width="1.6" stroke-linejoin="round"/><circle cx="58" cy="2" r="2" fill="#ff4f7b"/><circle cx="50" cy="4" r="1.5" fill="#5527d8"/><circle cx="66" cy="4" r="1.5" fill="#5527d8"/>`,
};
const STAR = (x, y) => `M${x} ${y - 5}l1.5 3.4 3.6.4-2.7 2.4.8 3.6-3.2-1.9-3.2 1.9.8-3.6-2.7-2.4 3.6-.4z`;

// A Blitzi variant (colour, accessory, eyes). Decorative unless a label is given.
export function BlitziFace({ id, label = '' }) {
  const a = avatarOf(id);
  const front = COLORS[a.color] || COLORS.gelb;
  const back = a.color === 'neon' ? '#e4ff3a' : '#5527d8';
  const eyes = a.eyes === 'sterne'
    ? html`<path d=${`${STAR(45, 47)}${STAR(62, 46)}`} fill=${INK}/>`
    : a.acc === 'sonnenbrille' ? null
    : html`<path d="M41 47q4-5 8 0M58 47q4-5 8 0" stroke=${INK} stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  return html`<svg viewBox="-4 -18 108 108" role=${label ? 'img' : null} aria-label=${label || null} aria-hidden=${label ? null : 'true'}>
    <path d="M58 4L20 54h24l-8 40 44-56H55z" fill=${back}/>
    <path d="M58 4L20 54h24l-8 40 44-56H55z" fill=${front} transform="translate(-3 -2)"/>
    <circle cx="38" cy="55" r="3.6" fill="#ff9ab8" opacity=".75"/><circle cx="68" cy="53" r="3.6" fill="#ff9ab8" opacity=".75"/>
    ${eyes}
    <path d="M44 56q9.5 10 19 0z" fill=${INK}/>
    ${ACC[a.acc] || null}
  </svg>`;
}

// Avatar in its frame. `look` may come from a classmate: only known ids are used.
export function Avatar({ look, size = 48, label = '' }) {
  const l = peerLook(look);
  return html`<span class=${`pb-avatar f-${l.frame}`} style=${`--s:${size}px`}><span class="av-in"><${BlitziFace} id=${l.avatar} label=${label} /></span></span>`;
}

const lockText = (item, state) => (isUnlocked(item, state) ? '' : item.badge ? `Abzeichen „${badges(state).find(b => b.id === item.badge)?.title || ''}“` : `Stufe ${item.level}`);

export function LookSheet() {
  const app = useApp();
  const s = app.state;
  const cur = ownLook(s);
  const pick = (k, id) => app.dispatch(A.setLook, { [k]: id });
  return html`<${Sheet} onClose=${app.closeSheet} label="Aussehen">
    <h2>Dein Aussehen</h2>
    <p class="sub">Neue Avatare, Ränder und Titel schaltest du im Pauk-Pass mit XP frei. Deine Klasse sieht sie.</p>
    <div class="look-preview"><${Avatar} look=${cur} size=${84} /><div><b>${s.profile.name}</b>${cur.title && html`<span class="look-title">${titleOf(cur.title)}</span>`}</div></div>
    <p class="up-label">Avatar</p>
    <div class="look-grid" role="group" aria-label="Avatar">${AVATARS.map(a => { const lock = lockText(a, s); return html`<button class="look-opt" aria-pressed=${cur.avatar === a.id} disabled=${!!lock} aria-label=${`${a.name}${lock ? ` – gesperrt, ${lock}` : ''}`} onClick=${() => pick('avatar', a.id)}><${Avatar} look=${{ avatar: a.id }} size=${52} /><span>${lock ? `🔒 ${lock}` : a.name}</span></button>`; })}</div>
    <p class="up-label">Rand</p>
    <div class="look-grid" role="group" aria-label="Rand">${FRAMES.map(f => { const lock = lockText(f, s); return html`<button class="look-opt" aria-pressed=${cur.frame === f.id} disabled=${!!lock} aria-label=${`${f.name}${lock ? ` – gesperrt, ${lock}` : ''}`} onClick=${() => pick('frame', f.id)}><${Avatar} look=${{ avatar: cur.avatar, frame: f.id }} size=${52} /><span>${lock ? `🔒 ${lock}` : f.name}</span></button>`; })}</div>
    <p class="up-label">Titel</p>
    <div class="chips-wrap" role="group" aria-label="Titel" style="margin-bottom:16px">
      <button class="checkchip" aria-pressed=${!cur.title} onClick=${() => pick('title', '')}>Kein Titel</button>
      ${TITLES.map(t => { const lock = lockText(t, s); return html`<button class="checkchip" aria-pressed=${cur.title === t.id} disabled=${!!lock} onClick=${() => pick('title', t.id)}>${lock ? `🔒 ${t.name} · ${lock}` : t.name}</button>`; })}
    </div>
    <div class="sheet-actions"><button class="btn primary block" onClick=${app.closeSheet}>Fertig</button></div>
  <//>`;
}

export function PassBar({ xp }) {
  const L = levelInfo(xp);
  const max = L.level >= LEVELS_MAX;
  return html`<div class="pass-bar">
    <div class="pass-lvl"><span>Stufe</span><b>${L.level}</b></div>
    <div class="pass-prog"><div class="bar" aria-hidden="true"><i style=${`width:${max ? 100 : (L.into / L.need) * 100}%`}></i></div>
      <span class="entry-meta">${max ? 'Höchste Stufe erreicht!' : `${L.into} / ${L.need} XP bis Stufe ${L.level + 1}`}</span></div>
  </div>`;
}

const Preview = ({ r, look }) => (r.kind === 'avatar' ? html`<${Avatar} look=${{ avatar: r.id }} size=${40} />`
  : r.kind === 'frame' ? html`<${Avatar} look=${{ avatar: look.avatar, frame: r.id }} size=${40} />`
  : html`<span class="pass-titlechip">Titel</span>`);
const KIND_NAME = { avatar: 'Avatar', frame: 'Rand', title: 'Titel' };

export function PassView() {
  const app = useApp();
  const s = app.state;
  const L = levelInfo(s.xp);
  const look = ownLook(s);
  const t = passTrack();
  const row = r => { const ok = isUnlocked(r, s); return html`<div class=${`pass-row ${ok ? 'on' : ''}`}>
    ${r.level ? html`<span class="pass-n">${r.level}</span>` : html`<span class="pass-n badge">★</span>`}
    <${Preview} r=${r} look=${look} />
    <div class="pass-txt"><b>${r.name}</b><span class="entry-meta">${KIND_NAME[r.kind]}${r.badge ? ` · Abzeichen „${badges(s).find(b => b.id === r.badge)?.title || ''}“` : ''}</span></div>
    <span class="pass-state">${ok ? '✓' : '🔒'}</span>
  </div>`; };
  return html`<div class="overlay" role="dialog" aria-label="Pauk-Pass"><div class="overlay-inner">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${app.closeOverlay}><${IconX} /></button><h1>Pauk-Pass</h1></div>
    <div class="card pass-hero"><${PassBar} xp=${s.xp} /><p class="entry-meta">XP gibt’s für Quizze, Karteikarten, Klausur-Training und Duelle. Alles gratis, nichts zu kaufen.</p>
      <button class="btn line block" onClick=${() => app.openSheet(() => html`<${LookSheet} />`)}>Aussehen ändern</button></div>
    <h2 class="admin-h">Belohnungen</h2>
    <div class="card pass-list">${t.levels.map(row)}</div>
    <h2 class="admin-h">Mit Abzeichen</h2>
    <div class="card pass-list">${t.badges.map(row)}</div>
    <p class="entry-meta" style="text-align:center;margin-top:8px">Du bist auf Stufe ${L.level} von ${LEVELS_MAX}.</p>
  </div></div>`;
}
