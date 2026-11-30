import { consumeKi } from '../state/actions.js';

export const KI_FREE_PER_DAY = 5;
export const kiRemaining = (state, today) => (state.premium ? Infinity : KI_FREE_PER_DAY - (state.ki.day === today ? state.ki.count : 0));
export const kiAllowance = (state, today, premiumEnabled) => (premiumEnabled ? Math.max(0, kiRemaining(state, today)) : Infinity);

const DEGREE = { fachabi: 'Fachabi (Fachhochschulreife)', abi: 'Abitur' };
const TRACK = { wirtschaft: 'Wirtschaft', technik: 'Technik', soziales: 'Soziales', allgemein: 'allgemeines Gymnasium' };

export function tutorInstructions({ degree, track, topicTitle } = {}) {
  return [
    'Du bist die Lernhilfe der App „Paukbar“ für Schülerinnen und Schüler der Klassen 9–13 in Niedersachsen.',
    `Niveau: ${DEGREE[degree] || 'Fachabi/Abitur'}${track ? `, Fachrichtung ${TRACK[track] || track}` : ''}.`,
    topicTitle ? `Aktuelles Thema: ${topicTitle}.` : '',
    'Antworte auf Deutsch, duze, kurz und klar (höchstens etwa 150 Wörter, außer bei vollständigen Rechenwegen).',
    'Erkläre Schritt für Schritt im Schema „Schritt 1: … / Schritt 2: …“ und nenne bei Rechnungen den Ansatz (z. B. „Ansatz: f′(x) = 0“).',
    'Schreibe Formeln mit Unicode (x², x³, √, ·, −), Dezimalkomma und Punkte wie H(2|5). Kein LaTeX, keine Dollarzeichen, kein HTML.',
    'Formatierung: nur **fett** und einfache Listen.',
    'Wenn nach einer Übungsaufgabe gefragt wird: gib zuerst nur die Aufgabe; die Lösung erst, wenn danach gefragt wird.',
    'Wenn ein Rechenweg geprüft werden soll: nenne den ersten Fehler, erkläre ihn und zeige den richtigen Schritt.',
    'Wenn ein Foto dabei ist: beschreibe zuerst in einem Satz, was du erkennst.',
    'Wenn eine Frage nichts mit Schule oder Lernen zu tun hat, lenke freundlich zum Lernen zurück.',
  ].filter(Boolean).join('\n');
}

export function buildTurns(history, ctx) {
  let h = history.slice(-12);
  while (h.length && h[0].role !== 'user') h = h.slice(1);
  if (h.length && h.at(-1).role !== 'user') h = h.slice(0, -1);
  return h.map((m, i) => ({ role: m.role, content: i === 0 ? `${tutorInstructions(ctx)}\n\n---\n\n${m.text}` : m.text }));
}

export function buildCheckTurns(task, studentText) {
  const solution = task.steps.map(s => `${s.title}\n${s.lines.join('\n')}`).join('\n\n');
  return [{
    role: 'user',
    content: `${tutorInstructions({ degree: 'fachabi', track: 'wirtschaft', topicTitle: task.title })}\n\n---\n\nAufgabe: ${task.prompt}\n\nMusterlösung (nur für dich, nicht komplett verraten):\n${solution}\n\nRechenweg des Schülers (Text und/oder Foto):\n${studentText || '(siehe Foto)'}\n\nPrüfe den Rechenweg Schritt für Schritt gegen die Musterlösung. Sage, was richtig ist, nenne den ersten Fehler und wie es richtig geht. Ende mit einem kurzen Tipp.`,
  }];
}

const REASON = { not_granted: 'declined', rate_limited: 'limit', cancelled: 'cancelled' };
export async function ask(sample, turns, { images, onText, signal } = {}) {
  if (!sample) return { ok: false, reason: 'unavailable' };
  try {
    const opts = { cache: false };
    if (onText) opts.onText = onText;
    if (signal) opts.signal = signal;
    if (images?.length) opts.images = images;
    const { text } = await sample(turns, opts);
    return { ok: true, text };
  } catch (e) {
    return { ok: false, reason: REASON[e?.code] || 'error', ...(e?.text ? { text: e.text } : {}) };
  }
}

export async function askAndCount(state, today, sample, turns, opts) {
  const result = await ask(sample, turns, opts);
  return { state: result.ok ? consumeKi(state, today) : state, result };
}
