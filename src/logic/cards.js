// Karteikarten: derived from a topic's bold key terms and its quiz questions.
export const INTERVALS = [0, 1, 2, 4, 7, 14]; // days until a card in box n comes back

export function cardsForTopic(topic) {
  const cards = [];
  topic.sheet.mustKnow.forEach((m, i) => {
    const hit = m.match(/^\*\*([^*]{1,60})\*\*\s*(.+)$/s);
    if (!hit) return;
    const front = hit[1].replace(/[:\s]+$/, '');
    const back = hit[2].replace(/^[:=–-]\s*/, '').trim();
    if (back) cards.push({ id: `${topic.id}#k${i}`, kind: 'term', front, back });
  });
  topic.quiz.forEach((q, i) => {
    const back = q.type === 'mc' ? `**${q.options[q.answer]}**\n\n${q.explain}`
      : q.type === 'tf' ? `**${q.answer ? 'Richtig' : 'Falsch'}.** ${q.explain}`
      : `${q.items.map((it, k) => `${k + 1}. ${it}`).join('\n')}\n\n${q.explain}`;
    cards.push({ id: `${topic.id}#q${i}`, kind: q.type, front: q.type === 'tf' ? `Richtig oder falsch? ${q.q}` : q.q, back });
  });
  return cards;
}

export const dueCards = (cards, progress, today) => cards.filter(c => !progress[c.id] || progress[c.id].due <= today);
