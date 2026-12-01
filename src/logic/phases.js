// Lernphasen eines Themas: 1 Lernzettel lesen → 2 Karteikarten → 3 Quiz (bestanden); Fehler wiederholen als Extra.
export function topicPhases(state, topicId) {
  const zettel = !!state.phases?.[topicId]?.zettel;
  const cards = !!state.phases?.[topicId]?.cards;
  const quiz = !!state.progress?.[topicId]?.passed;
  const mistakes = Object.values(state.mistakes || {}).filter(m => m.topicId === topicId).length;
  const count = [zettel, cards, quiz].filter(Boolean).length;
  const next = !zettel ? 'zettel' : !cards ? 'cards' : !quiz ? 'quiz' : mistakes ? 'mistakes' : null;
  return { zettel, cards, quiz, mistakes, count, done: quiz, next };
}
