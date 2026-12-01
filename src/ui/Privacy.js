import { html } from './html.js';
import { IconX } from './icons.js';
import { CONTACT_EMAIL } from '../config.js';

// Short, honest privacy notice for the website with accounts (spec: Datenschutz-Hinweis).
export function Privacy({ onClose }) {
  return html`<div class="overlay" role="dialog" aria-label="Datenschutz"><div class="overlay-inner privacy">
    <div class="ov-head"><button class="icon-btn" aria-label="Schließen" onClick=${onClose}><${IconX} /></button><h1>Datenschutz</h1></div>
    <p>Paukbar ist ein privates, kostenloses Schülerprojekt. Hier steht, was mit deinen Daten passiert.</p>
    <h2>Was gespeichert wird</h2>
    <ul>
      <li><b>Deine E-Mail-Adresse</b> – für die Anmeldung mit Code.</li>
      <li><b>Dein App-Stand</b> – Profil, Lernfortschritt, Noten, Planer und eigene Zettel, damit du auf jedem Gerät weitermachen kannst.</li>
      <li><b>Zettel, die du in der Materialbörse teilst</b>, und Meldungen von Zetteln.</li>
      <li><b>Deine Klasse</b> (wenn du beitrittst): geteilte Termine und Quiz-Duelle mit Antworten (richtig/falsch, Zeit, Punkte).</li>
    </ul>
    <h2>Wo</h2>
    <p>Bei Supabase auf Servern in <b>Frankfurt (EU)</b>. Die Anmelde-Codes werden über ein Gmail-Konto (Google) verschickt.</p>
    <h2>Wer was sieht</h2>
    <ul>
      <li>Deinen Stand und deine Noten siehst <b>nur du</b>.</li>
      <li>Der Betreiber sieht nur <b>Gesamtzahlen</b> (z. B. wie viele Leute die App nutzen) und greift auf einzelne Daten nur zu, wenn ein technischer Fehler behoben werden muss.</li>
      <li>Zettel in der Materialbörse sehen <b>alle</b>.</li>
      <li>Deine <b>Klasse</b> sieht deinen Namen, deinen Avatar mit Rand und Titel, deine XP und Duell-Siege der Woche, wer gerade online ist, eure Duell-Ergebnisse und Termine, die du teilst – keine Noten, keine Fehler.</li>
    </ul>
    <h2>E-Mails</h2>
    <p>Du bekommst nur Anmelde-Codes. News und Infos (z. B. neue Funktionen oder die Bitte um Unterstützung) nur, wenn du den Haken gesetzt hast. Abwählen geht jederzeit im Profil.</p>
    <h2>Löschen und Fragen</h2>
    <p>Im Profil unter „Konto löschen" werden dein Konto und alle deine Daten gelöscht. Für Auskunft, Berichtigung oder Löschung schreib an <b>${CONTACT_EMAIL}</b>.</p>
  </div></div>`;
}
