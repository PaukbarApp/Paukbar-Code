import { useState, useLayoutEffect } from 'preact/hooks';
import { html } from './html.js';
import { Mascot } from './Mascot.js';

const tab = label => () => [...document.querySelectorAll('.tab')].find(t => t.textContent.trim() === label);
const STEPS = [
  { title: 'Kurze Tour', text: 'Hi, ich bin Blitzi! In 30 Sekunden zeig ich dir, wo in Paukbar was ist.' },
  { el: () => document.querySelector('.subject-bar'), title: 'Deine Fächer', text: 'Oben wählst du dein Fach. In Mathe gibt es außerdem das Klausur-Training mit den Aufgabentypen eurer Klausur.' },
  { el: () => document.querySelector('.station.current') || document.querySelector('.station'), title: 'Der Lernpfad', text: 'Jede Station ist ein Thema. Tipp drauf: erst den Lernzettel ansehen, dann das Quiz. Ab 4 von 6 richtigen ist die Station geschafft. Mit Karteikarten wiederholst du alles.' },
  { el: () => document.querySelector('.stats'), title: 'Serie und XP', text: 'Die Flamme zählt deine Lerntage am Stück, der Stern deine XP. Ein Quiz am Tag hält die Serie am Leben.' },
  { el: tab('Planer'), title: 'Planer', text: 'Dein Hausaufgabenheft: Hausaufgaben, Klausuren und Termine eintragen und abhaken. Klausuren verknüpfst du mit Themen und übst direkt. Über „Klasse“ teilst du Termine per Code mit deiner Klasse.' },
  { el: tab('Zettel'), title: 'Zettel', text: 'Alle Lernzettel zum Durchsuchen, deine gespeicherten und Fotos deiner eigenen Mitschriften.' },
  { el: tab('KI'), ki: true, title: 'KI-Hilfe', text: 'Die KI erklärt dir Themen, gibt dir Übungsaufgaben und prüft deine Rechenwege, auch per Foto.' },
  { el: tab('Profil'), title: 'Profil', text: 'Im Profil sicherst du deinen Fortschritt, meldest Fehler, schlägst Ideen vor und kannst diese Tour nochmal starten.' },
  { title: 'Fertig!', text: 'Das war schon alles. Viel Erfolg beim Lernen!', last: true },
];

export function Tour({ onDone, hasKi }) {
  const steps = STEPS.filter(s => !s.ki || hasKi);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const step = steps[i];

  useLayoutEffect(() => {
    let raf;
    const measure = () => {
      const el = step.el?.();
      if (!el) return setRect(null);
      const r = el.getBoundingClientRect();
      setRect({ x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 });
    };
    const el = step.el?.();
    if (el && el.closest('.tabbar') === null) el.scrollIntoView({ block: 'center' });
    raf = requestAnimationFrame(() => requestAnimationFrame(measure));
    addEventListener('resize', measure);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', measure); };
  }, [i]);

  const vh = typeof innerHeight === 'number' ? innerHeight : 800;
  const below = rect && rect.y + rect.h / 2 < vh / 2;
  const bubbleStyle = !rect ? ''
    : below ? `top:${Math.min(rect.y + rect.h + 14, vh - 260)}px` : `bottom:${Math.max(vh - rect.y + 14, 16)}px`;
  return html`<div class="tour" role="dialog" aria-modal="true" aria-label="App-Tour">
    ${rect ? html`<div class="tour-hole" style=${`left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px`}></div>` : html`<div class="tour-dim"></div>`}
    <div class=${`tour-bubble ${rect ? '' : 'center'}`} style=${bubbleStyle}>
      <div class="tour-top"><${Mascot} mood=${step.last ? 'happy' : 'neutral'} /><div class="tour-text"><h2>${step.title}</h2><p>${step.text}</p></div></div>
      <div class="tour-dots" aria-hidden="true">${steps.map((_, k) => html`<i class=${k === i ? 'on' : ''}></i>`)}</div>
      <div class="tour-actions">
        ${!step.last && html`<button class="btn small ghost" onClick=${onDone}>Überspringen</button>`}
        <span style="flex:1"></span>
        ${i > 0 && html`<button class="btn small line" onClick=${() => setI(i - 1)}>Zurück</button>`}
        <button class="btn small primary" onClick=${() => (step.last ? onDone() : setI(i + 1))}>${step.last ? "Los geht's" : 'Weiter'}</button>
      </div>
    </div>
  </div>`;
}
