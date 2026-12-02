// Karteikarten: the bold key terms of a topic (the quiz questions stay in the quiz).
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
  return cards;
}

// Turning a card round only makes sense if the explanation does not contain the term itself.
export const canReverse = card => !String(card.back).toLowerCase().includes(String(card.front).toLowerCase());

// A card shown forwards (term → explanation) or backwards (explanation → which term?).
export const cardFaces = (card, reverse) => (reverse
  ? { label: 'Was ist gemeint?', front: card.back, back: `**${card.front}**` }
  : { label: card.kind === 'term' ? 'Begriff' : 'Frage', front: card.front, back: card.back });

export const dueCards = (cards, progress, today) => cards.filter(c => !progress[c.id] || progress[c.id].due <= today);
