// More variety: questions generated from the bold key points of a Lernzettel ("**Begriff:** Erklärung"),
// shuffled answers, and a practice round that mixes them with the handwritten quiz.
import { getTopic, SUBJECTS } from '../content/catalog.js';
import { mulberry32 } from './klausur.js';

const plain = s => String(s ?? '').replace(/\*\*/g, '');
const low = s => String(s).toLowerCase();
export function shuffle(arr, rnd = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const uniqueBy = (arr, key) => { const seen = new Set(); return arr.filter(x => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }); };

export function termsOf(topic) {
  const out = [];
  for (const m of topic?.sheet?.mustKnow || []) {
    const hit = m.match(/^\*\*([^*]{1,60})\*\*\s*(.+)$/s);
    if (!hit) continue;
    const term = hit[1].replace(/[:\s]+$/, '').trim();
    const def = hit[2].replace(/^[:=–-]\s*/, '').trim();
    if (term && def) out.push({ term, def });
  }
  return uniqueBy(out, x => low(x.term));
}

// Headings in the key points ("Definition", "Vorteile", "Schritt 2 – …") are no terms to ask about.
const HEADING = /^(definition|vorteile?|nachteile?|grenzen|eckdaten|inhalt in kürze|concept-map|formulierungshilfen|aufbau|merke|beispiele?|tipps?|ablauf|ziele?)$/i;
export const isHeading = term => HEADING.test(term) || /[–?]/.test(term) || /\b(schritt|fall)\s*\d/i.test(term);
const questionTerms = topic => termsOf(topic).filter(x => !isHeading(x.term));
const MAX_DEF = 160; // longer explanations are too long as answer options on a phone

// A fixed shuffle of n answer options for one attempt (seed).
export const optionOrder = (n, seed) => shuffle(Array.from({ length: n }, (_, i) => i), mulberry32(Math.abs(seed | 0) + 1));

export function generatedQuestions(topicId, rnd = Math.random) {
  const g = getTopic(topicId);
  if (!g) return [];
  const { topic, subject } = g;
  const own = questionTerms(topic);
  if (own.length < 2) return [];
  const others = subject.topics.filter(t => t.id !== topic.id).flatMap(questionTerms);
  const out = [];
  const mc = (kind, q, right, wrongs, explain, extra = {}) => {
    if (!wrongs.length) return;
    const options = shuffle([right, ...wrongs], rnd);
    out.push({ type: 'mc', kind, q, options, answer: options.indexOf(right), explain, ...extra });
  };
  // Each term is asked at most once per round (asking it both ways would give the answer away).
  let nTerm = 0, nDef = 0;
  for (const it of shuffle(own, rnd)) {
    if (nTerm < 3 && !low(it.def).includes(low(it.term))) { // explanation → which term? (not if the explanation names it)
      const pool = uniqueBy([...shuffle(own, rnd), ...shuffle(others, rnd)], x => low(x.term)).filter(x => low(x.term) !== low(it.term) && x.def !== it.def);
      const n = out.length;
      mc('term', `Welcher Begriff ist gemeint? „${it.def}“`, it.term, pool.slice(0, 3).map(x => x.term), `**${it.term}:** ${it.def}`, { def: it.def });
      if (out.length > n) { nTerm++; continue; }
    }
    if (nDef < 3 && it.def.length <= MAX_DEF) { // term → which explanation? (short explanations only)
      const pool = uniqueBy([...shuffle(own, rnd), ...shuffle(others, rnd)], x => x.def).filter(x => x.def !== it.def && low(x.term) !== low(it.term) && x.def.length <= MAX_DEF);
      const n = out.length;
      mc('def', `Was bedeutet „${it.term}“?`, it.def, pool.slice(0, 3).map(x => x.def), `**${it.term}:** ${it.def}`, { term: it.term });
      if (out.length > n) nDef++;
    }
  }
  // several right answers: terms of this topic vs. terms from OTHER subjects (topics of one subject overlap too much)
  const foreign = uniqueBy(shuffle(SUBJECTS.filter(s => s.id !== subject.id).flatMap(s => s.topics.flatMap(questionTerms)), rnd), x => low(x.term)).filter(x => !own.some(o => low(o.term) === low(x.term)));
  if (foreign.length >= 2) {
    const right = shuffle(own, rnd).slice(0, 2).map(x => x.term);
    const options = shuffle([...right, ...foreign.slice(0, 2).map(x => x.term)], rnd);
    out.push({ type: 'multi', kind: 'multi', q: `Welche Begriffe gehören zum Thema „${plain(topic.title)}“? Wähle alle richtigen.`, options, answers: right.map(r => options.indexOf(r)).sort((a, b) => a - b), explain: `Zum Thema gehören hier: **${right.join('** und **')}**.` });
  }
  return out;
}

// "Mehr üben": half handwritten (random), half generated, mixed.
export function practiceSet(topicId, n = 8, rnd = Math.random) {
  const quiz = getTopic(topicId)?.topic.quiz || [];
  const hand = shuffle(quiz.map((_, qi) => ({ topicId, qi })), rnd);
  const gen = shuffle(generatedQuestions(topicId, rnd), rnd).map(q => ({ topicId, q }));
  const take = hand.splice(0, Math.ceil(n / 2));
  const more = gen.slice(0, n - take.length);
  return shuffle([...take, ...more, ...hand].slice(0, n), rnd);
}

// Zufallsprüfung: about a third of the questions become generated ones of the same topic.
export function mixGenerated(items, rnd = Math.random, share = 1 / 3, level = 'mittel') {
  const pools = {};
  const fits = q => level !== 'leicht' || q.type === 'mc'; // Leicht: no several-right-answers questions
  const pick = topicId => { pools[topicId] = pools[topicId] || shuffle(generatedQuestions(topicId, rnd).filter(fits), rnd); return pools[topicId].shift(); };
  const chosen = new Set(shuffle(items.map((_, i) => i), rnd).slice(0, Math.round(items.length * share)));
  return items.map((it, i) => { if (!chosen.has(i)) return it; const q = pick(it.topicId); return q ? { topicId: it.topicId, q } : it; });
}
